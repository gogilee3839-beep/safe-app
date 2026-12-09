import { randomUUID } from "node:crypto";
import { MongoClient, MongoServerError, type Collection, type Db } from "mongodb";
import { defaultAggregate, normalizeAggregate, type AggregateState } from "@/domain/aggregate";
import type { OrgDirectory } from "@/domain/org";
import { defaultReport, normalizeReport, type PromptReportData, type PromptReportRecord } from "@/domain/report";
import { defaultSignals, emptyEntry, normalizeSignals, type SignalsData, type SignalsRecord } from "@/domain/signal";
import { emptyMeta, type ChapterRecord, type OrgMeta, type Profile, type Workspace } from "@/domain/workspace";
import { NotFoundError, VersionConflictError, type Repository, type WorkspaceReplacePayload } from "./types";

/* ── 문서 모양 (컬렉션 이름은 MONGO_COLLECTIONS) ── */

export interface ProfileDoc {
  _id: string;
  name: string;
  createdAt: Date;
}
export interface WorkspaceDoc {
  _id: string; // profileId
  meta: OrgMeta;
  learned: Record<string, boolean>;
  cfg: Record<string, number>;
  aggregate: AggregateState;
  version: number;
  updatedAt: Date;
}
export interface ChapterDoc {
  _id: string; // `${profileId}:${no}`
  profileId: string;
  no: number;
  data: unknown;
  version: number;
  updatedAt: Date;
}
/** 신호등·보고서처럼 담당자당 하나인 버전 문서 */
export interface VersionedDoc {
  _id: string; // profileId
  data: unknown;
  version: number;
  updatedAt: Date;
}
export interface OrgDoc {
  _id: string;
  data: OrgDirectory;
}

export const MONGO_COLLECTIONS = {
  profiles: "profiles",
  workspaces: "workspaces",
  chapters: "chapters",
  signals: "signals",
  reports: "reports",
  org: "orgDirectory",
  users: "users",
  sessions: "sessions",
  submissions: "submissions",
  audit: "auditLogs",
} as const;

const DEFAULT_PROFILE_ID = "pdefault";
const ORG_ID = "custom";
const iso = (d: Date | undefined | null) => (d ? d.toISOString() : "");
export const isDuplicateKey = (e: unknown) => e instanceof MongoServerError && e.code === 11000;

/* ── 연결 ── */

/**
 * MONGODB_URI로 연결한다. DB 이름은 MONGODB_DB(기본 psp).
 * 연결은 프로세스에 하나만 두고(개발 서버 핫 리로드에도 재사용), 색인은 처음 한 번 만든다.
 */
export function createMongoClient(uri = process.env.MONGODB_URI ?? "mongodb://127.0.0.1:27017"): MongoClient {
  return new MongoClient(uri, { serverSelectionTimeoutMS: 10_000, appName: "police-safety-platform" });
}

const indexed = new WeakMap<Db, Promise<void>>();

/** 필요한 색인 (여러 번 불러도 한 번만) */
export function ensureMongoIndexes(db: Db): Promise<void> {
  let p = indexed.get(db);
  if (!p) {
    const C = MONGO_COLLECTIONS;
    p = Promise.all([
      db.collection(C.profiles).createIndex({ createdAt: 1, _id: 1 }),
      db.collection(C.chapters).createIndex({ profileId: 1, no: 1 }, { unique: true }),
      db.collection(C.users).createIndex({ loginId: 1 }, { unique: true }),
      // 계정 하나에 작업 공간 하나 (연결 안 된 계정은 제외)
      db.collection(C.users).createIndex({ profileId: 1 }, { unique: true, partialFilterExpression: { profileId: { $type: "string" } } }),
      db.collection(C.sessions).createIndex({ userId: 1 }),
      // 만료된 세션은 MongoDB가 알아서 지운다
      db.collection(C.sessions).createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
      db.collection(C.submissions).createIndex({ sido: 1, ps: 1, sub: 1, submittedAt: -1 }),
      db.collection(C.submissions).createIndex({ userId: 1, submittedAt: -1 }),
      db.collection(C.audit).createIndex({ at: -1 }),
    ]).then(() => undefined);
    p.catch(() => indexed.delete(db)); // 실패하면 다음 요청에서 다시 시도
    indexed.set(db, p);
  }
  return p;
}

/**
 * MongoDB 저장소. 문서 하나 단위 쓰기는 원자적이므로
 * 장·신호등·보고서는 `version = 기대값` 조건 갱신으로 동시 저장 충돌을 막는다(트랜잭션 불필요).
 */
export class MongoRepository implements Repository {
  private ready: Promise<void>;

  /**
   * @param seedFrom DB가 비어 있을 때 데이터를 옮겨 올 기존 저장소(예: SQLite·JSON). 담당자 id·버전을 그대로 옮긴다.
   */
  constructor(
    private db: Db,
    private seedFrom?: Repository,
  ) {
    this.ready = ensureMongoIndexes(db);
  }

  private get c() {
    const C = MONGO_COLLECTIONS;
    return {
      profiles: this.db.collection<ProfileDoc>(C.profiles),
      workspaces: this.db.collection<WorkspaceDoc>(C.workspaces),
      chapters: this.db.collection<ChapterDoc>(C.chapters),
      signals: this.db.collection<VersionedDoc>(C.signals),
      reports: this.db.collection<VersionedDoc>(C.reports),
      org: this.db.collection<OrgDoc>(C.org),
    };
  }

  /** 담당자가 없으면 NotFound (MongoDB에는 외래 키가 없어 직접 확인한다) */
  private async requireProfile(profileId: string) {
    await this.ready;
    if (!(await this.c.profiles.countDocuments({ _id: profileId }, { limit: 1 }))) throw new NotFoundError("담당자를 찾을 수 없습니다.");
  }

  /* ── 담당자 ── */

  async listProfiles(): Promise<Profile[]> {
    await this.ready;
    const rows = await this.c.profiles.find().sort({ createdAt: 1, _id: 1 }).toArray();
    return rows.map((p) => ({ id: p._id, name: p.name, createdAt: iso(p.createdAt) }));
  }

  async ensureDefaultProfile(name: string): Promise<Profile[]> {
    await this.ready;
    if (!(await this.c.profiles.estimatedDocumentCount()) && !(await this.c.profiles.countDocuments())) {
      if (this.seedFrom) await this.importFrom(this.seedFrom);
      if (!(await this.c.profiles.countDocuments())) {
        // 고정 id upsert → 동시에 여러 요청이 와도 기본 담당자는 하나
        await this.c.profiles.updateOne({ _id: DEFAULT_PROFILE_ID }, { $setOnInsert: { name, createdAt: new Date() } }, { upsert: true }).catch((e) => {
          if (!isDuplicateKey(e)) throw e;
        });
      }
    }
    return this.listProfiles();
  }

  /** 다른 저장소의 담당자·작업 공간·관서 목록을 그대로 옮긴다. 동시에 두 번 불려도 한 번만 반영된다 */
  async importFrom(src: Repository): Promise<number> {
    await this.ready;
    const profiles = await src.listProfiles();
    if (!profiles.length) return 0;
    const wss = await Promise.all(profiles.map((p) => src.getWorkspace(p.id)));
    const org = await src.getCustomOrgDirectory();
    try {
      // 담당자 문서를 먼저 넣어 '자리'를 잡는다. 다른 요청이 먼저 넣었으면 중복 키로 끝난다
      await this.c.profiles.insertMany(profiles.map((p) => ({ _id: p.id, name: p.name, createdAt: new Date(p.createdAt || Date.now()) })));
    } catch (e) {
      if (isDuplicateKey(e)) return 0;
      throw e;
    }
    const now = new Date();
    for (const [i, p] of profiles.entries()) {
      const ws = wss[i];
      await this.c.workspaces.insertOne({ _id: p.id, meta: ws.meta, learned: ws.learned, cfg: ws.cfg, aggregate: normalizeAggregate(ws.aggregate), version: ws.version, updatedAt: now });
      const chs = Object.entries(ws.chapters).map(([no, c]) => ({ _id: `${p.id}:${no}`, profileId: p.id, no: Number(no), data: c.data, version: c.version, updatedAt: now }));
      if (chs.length) await this.c.chapters.insertMany(chs);
      if (ws.signals && ws.signals.version > 0) {
        const { version, updatedAt: _u, ...data } = ws.signals;
        void _u;
        await this.c.signals.insertOne({ _id: p.id, data, version, updatedAt: now });
      }
      if (ws.report && ws.report.version > 0) {
        const { version, updatedAt: _u, ...data } = ws.report;
        void _u;
        await this.c.reports.insertOne({ _id: p.id, data, version, updatedAt: now });
      }
    }
    if (org) await this.c.org.updateOne({ _id: ORG_ID }, { $set: { data: org } }, { upsert: true });
    return profiles.length;
  }

  async createProfile(name: string): Promise<Profile> {
    await this.ready;
    const p = { _id: "p" + randomUUID().replace(/-/g, "").slice(0, 12), name, createdAt: new Date() };
    await this.c.profiles.insertOne(p);
    return { id: p._id, name, createdAt: iso(p.createdAt) };
  }

  async renameProfile(id: string, name: string): Promise<Profile> {
    await this.ready;
    const p = await this.c.profiles.findOneAndUpdate({ _id: id }, { $set: { name } }, { returnDocument: "after" });
    if (!p) throw new NotFoundError("profile");
    return { id: p._id, name: p.name, createdAt: iso(p.createdAt) };
  }

  async deleteProfile(id: string): Promise<void> {
    await this.ready;
    const r = await this.c.profiles.deleteOne({ _id: id });
    if (!r.deletedCount) throw new NotFoundError("profile");
    // 외래 키 연쇄 삭제가 없으므로 딸린 문서를 직접 지운다
    await Promise.all([
      this.c.workspaces.deleteOne({ _id: id }),
      this.c.chapters.deleteMany({ profileId: id }),
      this.c.signals.deleteOne({ _id: id }),
      this.c.reports.deleteOne({ _id: id }),
    ]);
  }

  /* ── 작업 공간 ── */

  async getWorkspace(profileId: string): Promise<Workspace> {
    await this.ready;
    const [ws, chapters, sig, rep] = await Promise.all([
      this.c.workspaces.findOne({ _id: profileId }),
      this.c.chapters.find({ profileId }).toArray(),
      this.c.signals.findOne({ _id: profileId }),
      this.c.reports.findOne({ _id: profileId }),
    ]);
    const chs: Record<string, ChapterRecord> = {};
    for (const c of chapters) chs[c.no] = { data: c.data, version: c.version, updatedAt: iso(c.updatedAt) };
    return {
      profileId,
      meta: { ...emptyMeta(), ...(ws?.meta ?? {}) },
      learned: ws?.learned ?? {},
      cfg: ws?.cfg ?? {},
      chapters: chs,
      signals: sig ? { ...normalizeSignals(sig.data), version: sig.version, updatedAt: iso(sig.updatedAt) } : { ...defaultSignals(), version: 0, updatedAt: "" },
      aggregate: ws ? normalizeAggregate(ws.aggregate) : defaultAggregate(),
      report: rep ? { ...normalizeReport(rep.data), version: rep.version, updatedAt: iso(rep.updatedAt) } : { ...defaultReport(), version: 0, updatedAt: "" },
      version: ws?.version ?? 0,
      updatedAt: iso(ws?.updatedAt ?? new Date()),
    };
  }

  async updateWorkspace(
    profileId: string,
    patch: { meta?: Partial<OrgMeta>; learned?: Record<string, boolean>; cfg?: Record<string, number> | null },
  ): Promise<Workspace> {
    await this.requireProfile(profileId);
    // 읽고-합치고-쓰기를 버전 조건으로 감싸 동시 수정에도 한쪽 변경이 사라지지 않게 한다
    for (let i = 0; i < 5; i++) {
      const cur = await this.getWorkspace(profileId);
      const meta = patch.meta ? { ...cur.meta, ...patch.meta } : cur.meta;
      const learned = patch.learned ? { ...cur.learned, ...patch.learned } : cur.learned;
      const cfg = patch.cfg === null ? {} : patch.cfg ? { ...cur.cfg, ...patch.cfg } : cur.cfg;
      const set = { meta, learned, cfg, version: cur.version + 1, updatedAt: new Date() };
      try {
        const r = await this.c.workspaces.updateOne(
          { _id: profileId, version: cur.version },
          { $set: set, $setOnInsert: { aggregate: defaultAggregate() } },
          { upsert: cur.version === 0 },
        );
        if (r.matchedCount || r.upsertedCount) return this.getWorkspace(profileId);
      } catch (e) {
        if (!isDuplicateKey(e)) throw e; // 동시에 처음 만들기 → 다시 시도
      }
    }
    throw new VersionConflictError(await this.getWorkspace(profileId));
  }

  async replaceWorkspace(profileId: string, payload: WorkspaceReplacePayload): Promise<Workspace> {
    await this.requireProfile(profileId);
    const prev = await this.getWorkspace(profileId);
    const now = new Date();
    await this.c.workspaces.replaceOne(
      { _id: profileId },
      { meta: { ...emptyMeta(), ...payload.meta }, learned: { ...payload.learned }, cfg: { ...payload.cfg }, aggregate: normalizeAggregate(payload.aggregate), version: prev.version + 1, updatedAt: now },
      { upsert: true },
    );
    await this.c.chapters.deleteMany({ profileId });
    const chs = Object.entries(payload.chapters).map(([k, data]) => ({ _id: `${profileId}:${k}`, profileId, no: Number(k), data, version: (prev.chapters[k]?.version ?? 0) + 1, updatedAt: now }));
    if (chs.length) await this.c.chapters.insertMany(chs);
    await this.c.signals.replaceOne({ _id: profileId }, { data: normalizeSignals(payload.signals), version: (prev.signals?.version ?? 0) + 1, updatedAt: now }, { upsert: true });
    await this.c.reports.replaceOne({ _id: profileId }, { data: normalizeReport(payload.report), version: (prev.report?.version ?? 0) + 1, updatedAt: now }, { upsert: true });
    return this.getWorkspace(profileId);
  }

  /* ── 장 ── */

  async getChapter(profileId: string, no: number): Promise<ChapterRecord | null> {
    await this.ready;
    const c = await this.c.chapters.findOne({ _id: `${profileId}:${no}` });
    return c ? { data: c.data, version: c.version, updatedAt: iso(c.updatedAt) } : null;
  }

  async saveChapter(profileId: string, no: number, data: unknown, expectedVersion: number): Promise<ChapterRecord> {
    await this.requireProfile(profileId);
    const _id = `${profileId}:${no}`;
    const now = new Date();
    let ok = false;
    try {
      if (expectedVersion === 0) {
        await this.c.chapters.insertOne({ _id, profileId, no, data, version: 1, updatedAt: now });
        ok = true;
      } else {
        const r = await this.c.chapters.updateOne({ _id, version: expectedVersion }, { $set: { data, version: expectedVersion + 1, updatedAt: now } });
        ok = r.matchedCount > 0;
      }
    } catch (e) {
      if (!isDuplicateKey(e)) throw e;
    }
    const cur = await this.getChapter(profileId, no);
    if (!ok) throw new VersionConflictError(cur ?? { data: null, version: 0, updatedAt: "" });
    return cur!;
  }

  /* ── 버전 문서(신호등·보고서) 공통 ── */

  private async writeVersioned(col: Collection<VersionedDoc>, profileId: string, data: unknown, expectedVersion: number): Promise<boolean> {
    await this.requireProfile(profileId);
    const now = new Date();
    try {
      if (expectedVersion === 0) {
        await col.insertOne({ _id: profileId, data, version: 1, updatedAt: now });
        return true;
      }
      const r = await col.updateOne({ _id: profileId, version: expectedVersion }, { $set: { data, version: expectedVersion + 1, updatedAt: now } });
      return r.matchedCount > 0;
    } catch (e) {
      if (isDuplicateKey(e)) return false;
      throw e;
    }
  }

  /* ── 신호등 ── */

  async getSignals(profileId: string): Promise<SignalsRecord> {
    await this.ready;
    const s = await this.c.signals.findOne({ _id: profileId });
    return s ? { ...normalizeSignals(s.data), version: s.version, updatedAt: iso(s.updatedAt) } : { ...defaultSignals(), version: 0, updatedAt: "" };
  }

  async saveSignals(profileId: string, data: SignalsData, expectedVersion: number): Promise<SignalsRecord> {
    const ok = await this.writeVersioned(this.c.signals, profileId, normalizeSignals(data), expectedVersion);
    const cur = await this.getSignals(profileId);
    if (!ok) throw new VersionConflictError(cur);
    return cur;
  }

  /** 현재 신호등을 읽어 바꾼 뒤 저장 (동시 수정이면 몇 번 다시 시도) */
  private async mutateSignals(profileId: string, fn: (cur: SignalsRecord) => SignalsData): Promise<SignalsRecord> {
    for (let i = 0; i < 5; i++) {
      const cur = await this.getSignals(profileId);
      try {
        return await this.saveSignals(profileId, fn(cur), cur.version);
      } catch (e) {
        if (!(e instanceof VersionConflictError)) throw e;
      }
    }
    throw new VersionConflictError(await this.getSignals(profileId));
  }

  addSignalItem(profileId: string, funcId: string, name: string): Promise<SignalsRecord> {
    const id = "x" + randomUUID().replace(/-/g, "").slice(0, 10);
    return this.mutateSignals(profileId, (cur) => normalizeSignals({ fm: { ...cur.fm, [id]: emptyEntry() }, fx: [...cur.fx, { id, f: funcId, n: name.trim() }] }));
  }

  deleteSignalItem(profileId: string, itemId: string): Promise<SignalsRecord> {
    return this.mutateSignals(profileId, (cur) => {
      if (!cur.fx.some((x) => x.id === itemId)) throw new NotFoundError("사용자 업무를 찾을 수 없습니다.");
      const fm = { ...cur.fm };
      delete fm[itemId];
      return normalizeSignals({ fm, fx: cur.fx.filter((x) => x.id !== itemId) });
    });
  }

  /* ── 취합 ── */

  async getAggregate(profileId: string): Promise<AggregateState> {
    await this.ready;
    const ws = await this.c.workspaces.findOne({ _id: profileId }, { projection: { aggregate: 1 } });
    return ws ? normalizeAggregate(ws.aggregate) : defaultAggregate();
  }

  async saveAggregate(profileId: string, state: AggregateState): Promise<AggregateState> {
    await this.requireProfile(profileId);
    const next = normalizeAggregate(state);
    await this.c.workspaces.updateOne(
      { _id: profileId },
      { $set: { aggregate: next }, $setOnInsert: { meta: emptyMeta(), learned: {}, cfg: {}, version: 0, updatedAt: new Date() } },
      { upsert: true },
    );
    return next;
  }

  /* ── AI 개발 기록 ── */

  async getReport(profileId: string): Promise<PromptReportRecord> {
    await this.ready;
    const r = await this.c.reports.findOne({ _id: profileId });
    return r ? { ...normalizeReport(r.data), version: r.version, updatedAt: iso(r.updatedAt) } : { ...defaultReport(), version: 0, updatedAt: "" };
  }

  async saveReport(profileId: string, data: PromptReportData, expectedVersion: number): Promise<PromptReportRecord> {
    const ok = await this.writeVersioned(this.c.reports, profileId, normalizeReport(data), expectedVersion);
    const cur = await this.getReport(profileId);
    if (!ok) throw new VersionConflictError(cur);
    return cur;
  }

  /* ── 관서 목록 ── */

  async getCustomOrgDirectory(): Promise<OrgDirectory | null> {
    await this.ready;
    return (await this.c.org.findOne({ _id: ORG_ID }))?.data ?? null;
  }

  async saveCustomOrgDirectory(dir: OrgDirectory | null): Promise<void> {
    await this.ready;
    if (dir === null) await this.c.org.deleteOne({ _id: ORG_ID });
    else await this.c.org.updateOne({ _id: ORG_ID }, { $set: { data: dir } }, { upsert: true });
  }
}

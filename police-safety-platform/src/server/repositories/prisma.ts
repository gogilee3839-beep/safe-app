import { randomUUID } from "node:crypto";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaPg } from "@prisma/adapter-pg";
import { Prisma, PrismaClient } from "@/generated/prisma/client";
import { defaultAggregate, normalizeAggregate, type AggregateState } from "@/domain/aggregate";
import type { OrgDirectory } from "@/domain/org";
import { defaultReport, normalizeReport, type PromptReportData, type PromptReportRecord } from "@/domain/report";
import { defaultSignals, emptyEntry, normalizeSignals, type SignalsData, type SignalsRecord } from "@/domain/signal";
import { emptyMeta, type ChapterRecord, type OrgMeta, type Profile, type Workspace } from "@/domain/workspace";
import { NotFoundError, VersionConflictError, type Repository, type WorkspaceReplacePayload } from "./types";

type Tx = Prisma.TransactionClient;
const J = (v: unknown) => v as Prisma.InputJsonValue;
const iso = (d: Date) => d.toISOString();
const DEFAULT_PROFILE_ID = "pdefault";
const ORG_ID = "custom";

/** DATABASE_URL에 맞는 드라이버 어댑터로 PrismaClient를 만든다 (SQLite 파일 또는 PostgreSQL) */
export function createPrismaClient(url = process.env.DATABASE_URL ?? "file:./.data/dev.db"): PrismaClient {
  const adapter = /^postgres(ql)?:\/\//i.test(url) ? new PrismaPg({ connectionString: url }) : new PrismaBetterSqlite3({ url });
  return new PrismaClient({ adapter });
}

const isUniqueViolation = (e: unknown) => e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002";
const isMissingRelation = (e: unknown) => e instanceof Prisma.PrismaClientKnownRequestError && (e.code === "P2003" || e.code === "P2025");

/**
 * Prisma(DB) 저장소. JsonFileRepository와 같은 동작을 DB 테이블로 구현한다.
 * 버전 확인과 쓰기는 한 트랜잭션 안에서 `version = 기대값` 조건으로 갱신해
 * 여러 서버·여러 창이 동시에 저장해도 먼저 저장된 내용을 덮어쓰지 않는다.
 */
export class PrismaRepository implements Repository {
  /**
   * @param seedFrom DB가 비어 있을 때 데이터를 옮겨 올 기존 저장소 (예: JSON 파일 저장소).
   *                 담당자 id를 그대로 옮기므로 브라우저 쿠키도 계속 맞는다.
   */
  constructor(
    private db: PrismaClient,
    private seedFrom?: Repository,
  ) {}

  /* ── 담당자 ── */

  async listProfiles(): Promise<Profile[]> {
    const rows = await this.db.profile.findMany({ orderBy: [{ createdAt: "asc" }, { id: "asc" }] });
    return rows.map((p) => ({ id: p.id, name: p.name, createdAt: iso(p.createdAt) }));
  }

  async ensureDefaultProfile(name: string): Promise<Profile[]> {
    if (!(await this.db.profile.count())) {
      if (this.seedFrom) await this.importFrom(this.seedFrom);
      // 옮겨 온 담당자가 있으면(이 요청이든 동시에 온 다른 요청이든) 기본 담당자는 만들지 않는다
      if (!(await this.db.profile.count())) {
        // 고정 id로 upsert → 동시에 여러 요청이 와도 기본 담당자는 하나
        await this.db.profile.upsert({ where: { id: DEFAULT_PROFILE_ID }, create: { id: DEFAULT_PROFILE_ID, name }, update: {} });
      }
    }
    return this.listProfiles();
  }

  /**
   * 다른 저장소의 담당자·작업 공간·관서 목록을 그대로 옮긴다 (버전 번호 유지).
   * 옮긴 담당자 수를 돌려준다. 동시에 두 번 불려도 한 번만 반영된다.
   */
  async importFrom(src: Repository): Promise<number> {
    const profiles = await src.listProfiles();
    if (!profiles.length) return 0;
    const wss = await Promise.all(profiles.map((p) => src.getWorkspace(p.id)));
    const org = await src.getCustomOrgDirectory();
    try {
      await this.db.$transaction(async (tx) => {
        for (const [i, p] of profiles.entries()) {
          const ws = wss[i];
          await tx.profile.create({ data: { id: p.id, name: p.name, createdAt: new Date(p.createdAt || Date.now()) } });
          await tx.workspace.create({ data: this.wsCreate(p.id, { meta: ws.meta, learned: ws.learned, cfg: ws.cfg, aggregate: ws.aggregate, version: ws.version }) });
          for (const [no, c] of Object.entries(ws.chapters)) {
            await tx.chapterState.create({ data: { profileId: p.id, no: Number(no), data: J(c.data), version: c.version } });
          }
          if (ws.signals && ws.signals.version > 0) {
            const { version, updatedAt: _u, ...data } = ws.signals;
            void _u;
            await tx.signalsState.create({ data: { profileId: p.id, data: J(data), version } });
          }
          if (ws.report && ws.report.version > 0) {
            const { version, updatedAt: _u, ...data } = ws.report;
            void _u;
            await tx.reportState.create({ data: { profileId: p.id, data: J(data), version } });
          }
        }
        if (org) await tx.orgDirectory.create({ data: { id: ORG_ID, data: J(org) } });
      });
    } catch (e) {
      if (isUniqueViolation(e)) return 0; // 다른 요청이 먼저 옮김
      throw e;
    }
    return profiles.length;
  }

  async createProfile(name: string): Promise<Profile> {
    const p = await this.db.profile.create({ data: { id: "p" + randomUUID().replace(/-/g, "").slice(0, 12), name } });
    return { id: p.id, name: p.name, createdAt: iso(p.createdAt) };
  }

  async renameProfile(id: string, name: string): Promise<Profile> {
    try {
      const p = await this.db.profile.update({ where: { id }, data: { name } });
      return { id: p.id, name: p.name, createdAt: iso(p.createdAt) };
    } catch (e) {
      if (isMissingRelation(e)) throw new NotFoundError("profile");
      throw e;
    }
  }

  async deleteProfile(id: string): Promise<void> {
    // 작업 공간·장·신호등·보고서는 onDelete: Cascade로 함께 지워진다
    const r = await this.db.profile.deleteMany({ where: { id } });
    if (!r.count) throw new NotFoundError("profile");
  }

  /* ── 작업 공간 ── */

  private async assemble(tx: Tx | PrismaClient, profileId: string): Promise<Workspace> {
    const [ws, chapters, sig, rep] = await Promise.all([
      tx.workspace.findUnique({ where: { profileId } }),
      tx.chapterState.findMany({ where: { profileId } }),
      tx.signalsState.findUnique({ where: { profileId } }),
      tx.reportState.findUnique({ where: { profileId } }),
    ]);
    const chs: Record<string, ChapterRecord> = {};
    for (const c of chapters) chs[c.no] = { data: c.data, version: c.version, updatedAt: iso(c.updatedAt) };
    return {
      profileId,
      meta: { ...emptyMeta(), ...((ws?.meta as Partial<OrgMeta> | null) ?? {}) },
      learned: (ws?.learned as Record<string, boolean> | null) ?? {},
      cfg: (ws?.cfg as Record<string, number> | null) ?? {},
      chapters: chs,
      signals: sig ? { ...normalizeSignals(sig.data), version: sig.version, updatedAt: iso(sig.updatedAt) } : { ...defaultSignals(), version: 0, updatedAt: "" },
      aggregate: ws ? normalizeAggregate(ws.aggregate) : defaultAggregate(),
      report: rep ? { ...normalizeReport(rep.data), version: rep.version, updatedAt: iso(rep.updatedAt) } : { ...defaultReport(), version: 0, updatedAt: "" },
      version: ws?.version ?? 0,
      updatedAt: iso(ws?.updatedAt ?? new Date()),
    };
  }

  getWorkspace(profileId: string): Promise<Workspace> {
    return this.assemble(this.db, profileId);
  }

  private wsCreate(profileId: string, p: Partial<{ meta: OrgMeta; learned: Record<string, boolean>; cfg: Record<string, number>; aggregate: AggregateState; version: number }>) {
    return {
      profileId,
      meta: J(p.meta ?? emptyMeta()),
      learned: J(p.learned ?? {}),
      cfg: J(p.cfg ?? {}),
      aggregate: J(p.aggregate ?? defaultAggregate()),
      version: p.version ?? 0,
    };
  }

  private async tx<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
    try {
      return await this.db.$transaction(fn);
    } catch (e) {
      if (isMissingRelation(e)) throw new NotFoundError("담당자를 찾을 수 없습니다.");
      throw e;
    }
  }

  updateWorkspace(
    profileId: string,
    patch: { meta?: Partial<OrgMeta>; learned?: Record<string, boolean>; cfg?: Record<string, number> | null },
  ): Promise<Workspace> {
    return this.tx(async (tx) => {
      const cur = await this.assemble(tx, profileId);
      const meta = patch.meta ? { ...cur.meta, ...patch.meta } : cur.meta;
      const learned = patch.learned ? { ...cur.learned, ...patch.learned } : cur.learned;
      const cfg = patch.cfg === null ? {} : patch.cfg ? { ...cur.cfg, ...patch.cfg } : cur.cfg;
      await tx.workspace.upsert({
        where: { profileId },
        create: this.wsCreate(profileId, { meta, learned, cfg, version: cur.version + 1 }),
        update: { meta: J(meta), learned: J(learned), cfg: J(cfg), version: cur.version + 1 },
      });
      return this.assemble(tx, profileId);
    });
  }

  replaceWorkspace(profileId: string, payload: WorkspaceReplacePayload): Promise<Workspace> {
    return this.tx(async (tx) => {
      const prev = await this.assemble(tx, profileId);
      const meta = { ...emptyMeta(), ...payload.meta };
      const aggregate = normalizeAggregate(payload.aggregate);
      const ver = prev.version + 1;
      await tx.workspace.upsert({
        where: { profileId },
        create: this.wsCreate(profileId, { meta, learned: payload.learned, cfg: payload.cfg, aggregate, version: ver }),
        update: { meta: J(meta), learned: J({ ...payload.learned }), cfg: J({ ...payload.cfg }), aggregate: J(aggregate), version: ver },
      });
      await tx.chapterState.deleteMany({ where: { profileId } });
      for (const [k, data] of Object.entries(payload.chapters)) {
        await tx.chapterState.create({ data: { profileId, no: Number(k), data: J(data), version: (prev.chapters[k]?.version ?? 0) + 1 } });
      }
      const sig = normalizeSignals(payload.signals);
      const sv = (prev.signals?.version ?? 0) + 1;
      await tx.signalsState.upsert({ where: { profileId }, create: { profileId, data: J(sig), version: sv }, update: { data: J(sig), version: sv } });
      const rep = normalizeReport(payload.report);
      const rv = (prev.report?.version ?? 0) + 1;
      await tx.reportState.upsert({ where: { profileId }, create: { profileId, data: J(rep), version: rv }, update: { data: J(rep), version: rv } });
      return this.assemble(tx, profileId);
    });
  }

  /* ── 장 ── */

  async getChapter(profileId: string, no: number): Promise<ChapterRecord | null> {
    const c = await this.db.chapterState.findUnique({ where: { profileId_no: { profileId, no } } });
    return c ? { data: c.data, version: c.version, updatedAt: iso(c.updatedAt) } : null;
  }

  async saveChapter(profileId: string, no: number, data: unknown, expectedVersion: number): Promise<ChapterRecord> {
    const conflict = async () => {
      const cur = await this.getChapter(profileId, no);
      return new VersionConflictError(cur ?? { data: null, version: 0, updatedAt: "" });
    };
    try {
      return await this.tx(async (tx) => {
        const where = { profileId_no: { profileId, no } };
        if (expectedVersion === 0) {
          const c = await tx.chapterState.create({ data: { profileId, no, data: J(data), version: 1 } });
          return { data: c.data, version: c.version, updatedAt: iso(c.updatedAt) };
        }
        const r = await tx.chapterState.updateMany({ where: { profileId, no, version: expectedVersion }, data: { data: J(data), version: expectedVersion + 1 } });
        if (!r.count) throw await conflict();
        const c = await tx.chapterState.findUniqueOrThrow({ where });
        return { data: c.data, version: c.version, updatedAt: iso(c.updatedAt) };
      });
    } catch (e) {
      if (isUniqueViolation(e)) throw await conflict();
      throw e;
    }
  }

  /* ── 신호등 ── */

  async getSignals(profileId: string): Promise<SignalsRecord> {
    const s = await this.db.signalsState.findUnique({ where: { profileId } });
    return s ? { ...normalizeSignals(s.data), version: s.version, updatedAt: iso(s.updatedAt) } : { ...defaultSignals(), version: 0, updatedAt: "" };
  }

  /** 신호등을 expectedVersion 조건으로 덮어쓴다 (없으면 만든다) */
  private async writeSignals(tx: Tx, profileId: string, data: SignalsData, expectedVersion: number): Promise<boolean> {
    if (expectedVersion === 0) {
      const exists = await tx.signalsState.findUnique({ where: { profileId } });
      if (exists) return false;
      await tx.signalsState.create({ data: { profileId, data: J(data), version: 1 } });
      return true;
    }
    const r = await tx.signalsState.updateMany({ where: { profileId, version: expectedVersion }, data: { data: J(data), version: expectedVersion + 1 } });
    return r.count > 0;
  }

  async saveSignals(profileId: string, data: SignalsData, expectedVersion: number): Promise<SignalsRecord> {
    let ok = false;
    try {
      ok = await this.tx((tx) => this.writeSignals(tx, profileId, normalizeSignals(data), expectedVersion));
    } catch (e) {
      if (!isUniqueViolation(e)) throw e;
    }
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
    const ws = await this.db.workspace.findUnique({ where: { profileId }, select: { aggregate: true } });
    return ws ? normalizeAggregate(ws.aggregate) : defaultAggregate();
  }

  saveAggregate(profileId: string, state: AggregateState): Promise<AggregateState> {
    const next = normalizeAggregate(state);
    return this.tx(async (tx) => {
      await tx.workspace.upsert({ where: { profileId }, create: this.wsCreate(profileId, { aggregate: next }), update: { aggregate: J(next) } });
      return next;
    });
  }

  /* ── AI 개발 기록 ── */

  async getReport(profileId: string): Promise<PromptReportRecord> {
    const r = await this.db.reportState.findUnique({ where: { profileId } });
    return r ? { ...normalizeReport(r.data), version: r.version, updatedAt: iso(r.updatedAt) } : { ...defaultReport(), version: 0, updatedAt: "" };
  }

  async saveReport(profileId: string, data: PromptReportData, expectedVersion: number): Promise<PromptReportRecord> {
    const norm = normalizeReport(data);
    let ok = false;
    try {
      ok = await this.tx(async (tx) => {
        if (expectedVersion === 0) {
          if (await tx.reportState.findUnique({ where: { profileId } })) return false;
          await tx.reportState.create({ data: { profileId, data: J(norm), version: 1 } });
          return true;
        }
        const r = await tx.reportState.updateMany({ where: { profileId, version: expectedVersion }, data: { data: J(norm), version: expectedVersion + 1 } });
        return r.count > 0;
      });
    } catch (e) {
      if (!isUniqueViolation(e)) throw e;
    }
    const cur = await this.getReport(profileId);
    if (!ok) throw new VersionConflictError(cur);
    return cur;
  }

  /* ── 관서 목록 ── */

  async getCustomOrgDirectory(): Promise<OrgDirectory | null> {
    const r = await this.db.orgDirectory.findUnique({ where: { id: ORG_ID } });
    return r ? (r.data as unknown as OrgDirectory) : null;
  }

  async saveCustomOrgDirectory(dir: OrgDirectory | null): Promise<void> {
    if (dir === null) await this.db.orgDirectory.deleteMany({ where: { id: ORG_ID } });
    else await this.db.orgDirectory.upsert({ where: { id: ORG_ID }, create: { id: ORG_ID, data: J(dir) }, update: { data: J(dir) } });
  }
}

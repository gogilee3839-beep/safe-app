import { defaultAggregate, normalizeAggregate, type AggregateState } from "@/domain/aggregate";
import type { OrgDirectory } from "@/domain/org";
import { defaultReport, normalizeReport, type PromptReportData, type PromptReportRecord } from "@/domain/report";
import { defaultSignals, emptyEntry, normalizeSignals, type SignalsData, type SignalsRecord } from "@/domain/signal";
import { emptyMeta, type ChapterRecord, type OrgMeta, type Profile, type Workspace } from "@/domain/workspace";
import { NotFoundError, VersionConflictError, type Repository, type WorkspaceReplacePayload } from "@/server/repositories/types";

export const STANDALONE_DB_KEY = "psp-standalone-db-v1";
export const STANDALONE_PROFILE_KEY = "psp-standalone-profile-v1";

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

interface PersistedDb {
  seq: number;
  profiles: Profile[];
  ws: Record<string, Workspace>;
  orgDir: OrgDirectory | null;
}

function clone<T>(v: T): T {
  if (typeof structuredClone === "function") return structuredClone(v);
  return JSON.parse(JSON.stringify(v)) as T;
}

function defaultStorage(): StorageLike | null {
  try {
    if (typeof globalThis !== "undefined" && "localStorage" in globalThis && globalThis.localStorage) {
      return globalThis.localStorage;
    }
  } catch {
    // file:// 환경 일부 보안 정책에서 localStorage 접근 제한 시 메모리 폴백
  }
  return null;
}

function emptyWorkspace(profileId: string): Workspace {
  return {
    profileId,
    meta: emptyMeta(),
    learned: {},
    cfg: {},
    chapters: {},
    signals: { ...defaultSignals(), version: 0, updatedAt: "" },
    aggregate: defaultAggregate(),
    report: { ...defaultReport(), version: 0, updatedAt: "" },
    version: 0,
    updatedAt: "",
  };
}

export class LocalStorageRepository implements Repository {
  private storage: StorageLike | null;
  private dbKey: string;
  private profileKey: string;
  private db: PersistedDb;

  constructor(storage: StorageLike | null = defaultStorage(), dbKey = STANDALONE_DB_KEY, profileKey = STANDALONE_PROFILE_KEY) {
    this.storage = storage;
    this.dbKey = dbKey;
    this.profileKey = profileKey;
    this.db = this.loadDb();
  }

  private loadDb(): PersistedDb {
    const empty: PersistedDb = { seq: 0, profiles: [], ws: {}, orgDir: null };
    if (!this.storage) return empty;
    try {
      const raw = this.storage.getItem(this.dbKey);
      if (!raw) return empty;
      const parsed = JSON.parse(raw) as Partial<PersistedDb>;
      return {
        seq: typeof parsed.seq === "number" && Number.isFinite(parsed.seq) ? parsed.seq : 0,
        profiles: Array.isArray(parsed.profiles) ? parsed.profiles : [],
        ws: parsed.ws && typeof parsed.ws === "object" ? parsed.ws : {},
        orgDir: parsed.orgDir ?? null,
      };
    } catch {
      return empty;
    }
  }

  private persist() {
    if (!this.storage) return;
    try {
      this.storage.setItem(this.dbKey, JSON.stringify(this.db));
    } catch {
      // 저장 한도 초과 등 예외 시 메모리 상태 유지
    }
  }

  getActiveProfileId(): string | undefined {
    if (!this.storage) return undefined;
    try {
      return this.storage.getItem(this.profileKey) ?? undefined;
    } catch {
      return undefined;
    }
  }

  setActiveProfileId(id: string) {
    if (!this.storage) return;
    try {
      this.storage.setItem(this.profileKey, id);
    } catch {
      // ignore
    }
  }

  private ensureWs(id: string): Workspace {
    let w = this.db.ws[id];
    if (!w) {
      w = emptyWorkspace(id);
      this.db.ws[id] = w;
    }
    if (!w.signals) w.signals = { ...defaultSignals(), version: 0, updatedAt: "" };
    if (!w.aggregate) w.aggregate = defaultAggregate();
    if (!w.report) w.report = { ...defaultReport(), version: 0, updatedAt: "" };
    return w;
  }

  async listProfiles() {
    return clone(this.db.profiles);
  }

  async ensureDefaultProfile(name: string) {
    if (!this.db.profiles.length) await this.createProfile(name);
    return this.listProfiles();
  }

  async createProfile(name: string) {
    const p: Profile = {
      id: `p${++this.db.seq}`,
      name,
      createdAt: new Date().toISOString(),
    };
    this.db.profiles.push(p);
    this.ensureWs(p.id);
    this.persist();
    return { ...p };
  }

  async renameProfile(id: string, name: string) {
    const p = this.db.profiles.find((x) => x.id === id);
    if (!p) throw new NotFoundError("profile");
    p.name = name;
    this.persist();
    return { ...p };
  }

  async deleteProfile(id: string) {
    if (!this.db.profiles.some((x) => x.id === id)) throw new NotFoundError("profile");
    this.db.profiles = this.db.profiles.filter((x) => x.id !== id);
    delete this.db.ws[id];
    this.persist();
  }

  async getWorkspace(id: string) {
    return clone(this.ensureWs(id));
  }

  async updateWorkspace(id: string, patch: { meta?: Partial<OrgMeta>; learned?: Record<string, boolean>; cfg?: Record<string, number> | null }) {
    const w = this.ensureWs(id);
    if (patch.meta) w.meta = { ...w.meta, ...patch.meta };
    if (patch.learned) w.learned = { ...w.learned, ...patch.learned };
    if (patch.cfg === null) w.cfg = {};
    else if (patch.cfg) w.cfg = { ...w.cfg, ...patch.cfg };
    w.version++;
    w.updatedAt = new Date().toISOString();
    this.persist();
    return clone(w);
  }

  async replaceWorkspace(id: string, payload: WorkspaceReplacePayload) {
    const prev = this.ensureWs(id);
    const now = new Date().toISOString();
    const chapters: Record<string, ChapterRecord> = {};
    for (const [k, data] of Object.entries(payload.chapters)) {
      chapters[k] = { data: clone(data), version: (prev.chapters[k]?.version ?? 0) + 1, updatedAt: now };
    }
    const next: Workspace = {
      profileId: id,
      meta: { ...emptyMeta(), ...payload.meta },
      learned: { ...payload.learned },
      cfg: { ...payload.cfg },
      chapters,
      signals: { ...normalizeSignals(payload.signals), version: (prev.signals?.version ?? 0) + 1, updatedAt: now },
      aggregate: normalizeAggregate(payload.aggregate),
      report: { ...normalizeReport(payload.report), version: (prev.report?.version ?? 0) + 1, updatedAt: now },
      version: prev.version + 1,
      updatedAt: now,
    };
    this.db.ws[id] = next;
    this.persist();
    return clone(next);
  }

  async getChapter(id: string, no: number) {
    return clone(this.ensureWs(id).chapters[no] ?? null);
  }

  async saveChapter(id: string, no: number, data: unknown, expected: number): Promise<ChapterRecord> {
    const w = this.ensureWs(id);
    const cur = w.chapters[no];
    if ((cur?.version ?? 0) !== expected) {
      throw new VersionConflictError(cur ?? { data: null, version: 0, updatedAt: "" });
    }
    const rec: ChapterRecord = {
      data: clone(data),
      version: expected + 1,
      updatedAt: new Date().toISOString(),
    };
    w.chapters[no] = rec;
    this.persist();
    return clone(rec);
  }

  async getSignals(id: string) {
    return clone(this.ensureWs(id).signals!);
  }

  async saveSignals(id: string, data: SignalsData, expected: number) {
    const w = this.ensureWs(id);
    const cur = w.signals!;
    if (cur.version !== expected) throw new VersionConflictError(cur);
    const rec: SignalsRecord = {
      ...normalizeSignals(data),
      version: expected + 1,
      updatedAt: new Date().toISOString(),
    };
    w.signals = rec;
    this.persist();
    return clone(rec);
  }

  async addSignalItem(id: string, funcId: string, name: string) {
    const w = this.ensureWs(id);
    const cur = w.signals!;
    const itemId = `x${++this.db.seq}`;
    const next = normalizeSignals({
      fm: { ...cur.fm, [itemId]: emptyEntry() },
      fx: [...cur.fx, { id: itemId, f: funcId, n: name.trim() }],
    });
    const rec: SignalsRecord = { ...next, version: cur.version + 1, updatedAt: new Date().toISOString() };
    w.signals = rec;
    this.persist();
    return clone(rec);
  }

  async deleteSignalItem(id: string, itemId: string) {
    const w = this.ensureWs(id);
    const cur = w.signals!;
    if (!cur.fx.some((x) => x.id === itemId)) throw new NotFoundError("signal item");
    const fm = { ...cur.fm };
    delete fm[itemId];
    const next = normalizeSignals({ fm, fx: cur.fx.filter((x) => x.id !== itemId) });
    const rec: SignalsRecord = { ...next, version: cur.version + 1, updatedAt: new Date().toISOString() };
    w.signals = rec;
    this.persist();
    return clone(rec);
  }

  async getAggregate(id: string) {
    return clone(this.ensureWs(id).aggregate!);
  }

  async saveAggregate(id: string, state: AggregateState) {
    const w = this.ensureWs(id);
    w.aggregate = normalizeAggregate(state);
    this.persist();
    return clone(w.aggregate);
  }

  async getReport(id: string) {
    return clone(this.ensureWs(id).report!);
  }

  async saveReport(id: string, data: PromptReportData, expected: number) {
    const w = this.ensureWs(id);
    const cur = w.report!;
    if (cur.version !== expected) throw new VersionConflictError(cur);
    const rec: PromptReportRecord = {
      ...normalizeReport(data),
      version: expected + 1,
      updatedAt: new Date().toISOString(),
    };
    w.report = rec;
    this.persist();
    return clone(rec);
  }

  async getCustomOrgDirectory() {
    return clone(this.db.orgDir);
  }

  async saveCustomOrgDirectory(dir: OrgDirectory | null) {
    this.db.orgDir = dir ? clone(dir) : null;
    this.persist();
  }
}

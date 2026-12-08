import { defaultAggregate, normalizeAggregate, type AggregateState } from "@/domain/aggregate";
import type { OrgDirectory } from "@/domain/org";
import { defaultReport, normalizeReport, type PromptReportData, type PromptReportRecord } from "@/domain/report";
import { defaultSignals, emptyEntry, normalizeSignals, type SignalsData, type SignalsRecord } from "@/domain/signal";
import { emptyMeta, type ChapterRecord, type OrgMeta, type Profile, type Workspace } from "@/domain/workspace";
import { NotFoundError, VersionConflictError, type Repository, type WorkspaceReplacePayload } from "./types";

/** 테스트용 메모리 저장소 */
export class MemoryRepository implements Repository {
  private profiles: Profile[] = [];
  private ws = new Map<string, Workspace>();
  private orgDir: OrgDirectory | null = null;
  private seq = 0;

  async listProfiles() {
    return structuredClone(this.profiles);
  }
  async ensureDefaultProfile(name: string) {
    if (!this.profiles.length) await this.createProfile(name);
    return this.listProfiles();
  }
  async createProfile(name: string) {
    const p = { id: `m${++this.seq}`, name, createdAt: new Date().toISOString() };
    this.profiles.push(p);
    return { ...p };
  }
  async renameProfile(id: string, name: string) {
    const p = this.profiles.find((x) => x.id === id);
    if (!p) throw new NotFoundError("profile");
    p.name = name;
    return { ...p };
  }
  async deleteProfile(id: string) {
    if (!this.profiles.some((x) => x.id === id)) throw new NotFoundError("profile");
    this.profiles = this.profiles.filter((x) => x.id !== id);
    this.ws.delete(id);
  }
  private get(id: string): Workspace {
    let w = this.ws.get(id);
    if (!w) {
      w = {
        profileId: id,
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
      this.ws.set(id, w);
    }
    return w;
  }
  async getWorkspace(id: string) {
    return structuredClone(this.get(id));
  }
  async updateWorkspace(id: string, patch: { meta?: Partial<OrgMeta>; learned?: Record<string, boolean>; cfg?: Record<string, number> | null }) {
    const w = this.get(id);
    if (patch.meta) w.meta = { ...w.meta, ...patch.meta };
    if (patch.learned) w.learned = { ...w.learned, ...patch.learned };
    if (patch.cfg === null) w.cfg = {};
    else if (patch.cfg) w.cfg = { ...w.cfg, ...patch.cfg };
    w.version++;
    return structuredClone(w);
  }
  async replaceWorkspace(id: string, payload: WorkspaceReplacePayload) {
    const prev = this.get(id);
    const now = new Date().toISOString();
    const chapters: Record<string, ChapterRecord> = {};
    for (const [k, data] of Object.entries(payload.chapters)) {
      chapters[k] = { data: structuredClone(data), version: (prev.chapters[k]?.version ?? 0) + 1, updatedAt: now };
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
    this.ws.set(id, next);
    return structuredClone(next);
  }
  async getChapter(id: string, no: number) {
    return structuredClone(this.get(id).chapters[no] ?? null);
  }
  async saveChapter(id: string, no: number, data: unknown, expected: number): Promise<ChapterRecord> {
    const w = this.get(id);
    const cur = w.chapters[no];
    if ((cur?.version ?? 0) !== expected) throw new VersionConflictError(cur ?? { data: null, version: 0, updatedAt: "" });
    const rec = { data: structuredClone(data), version: expected + 1, updatedAt: new Date().toISOString() };
    w.chapters[no] = rec;
    return structuredClone(rec);
  }
  async getSignals(id: string) {
    return structuredClone(this.get(id).signals!);
  }
  async saveSignals(id: string, data: SignalsData, expected: number) {
    const w = this.get(id);
    const cur = w.signals!;
    if (cur.version !== expected) throw new VersionConflictError(cur);
    const rec: SignalsRecord = { ...normalizeSignals(data), version: expected + 1, updatedAt: new Date().toISOString() };
    w.signals = rec;
    return structuredClone(rec);
  }
  async addSignalItem(id: string, funcId: string, name: string) {
    const w = this.get(id);
    const cur = w.signals!;
    const itemId = `x${++this.seq}`;
    const next = normalizeSignals({ fm: { ...cur.fm, [itemId]: emptyEntry() }, fx: [...cur.fx, { id: itemId, f: funcId, n: name.trim() }] });
    const rec: SignalsRecord = { ...next, version: cur.version + 1, updatedAt: new Date().toISOString() };
    w.signals = rec;
    return structuredClone(rec);
  }
  async deleteSignalItem(id: string, itemId: string) {
    const w = this.get(id);
    const cur = w.signals!;
    if (!cur.fx.some((x) => x.id === itemId)) throw new NotFoundError("signal item");
    const fm = { ...cur.fm };
    delete fm[itemId];
    const next = normalizeSignals({ fm, fx: cur.fx.filter((x) => x.id !== itemId) });
    const rec: SignalsRecord = { ...next, version: cur.version + 1, updatedAt: new Date().toISOString() };
    w.signals = rec;
    return structuredClone(rec);
  }
  async getAggregate(id: string) {
    return structuredClone(this.get(id).aggregate!);
  }
  async saveAggregate(id: string, state: AggregateState) {
    const w = this.get(id);
    w.aggregate = normalizeAggregate(state);
    return structuredClone(w.aggregate);
  }
  async getReport(id: string) {
    return structuredClone(this.get(id).report!);
  }
  async saveReport(id: string, data: PromptReportData, expected: number) {
    const w = this.get(id);
    const cur = w.report!;
    if (cur.version !== expected) throw new VersionConflictError(cur);
    const rec: PromptReportRecord = { ...normalizeReport(data), version: expected + 1, updatedAt: new Date().toISOString() };
    w.report = rec;
    return structuredClone(rec);
  }
  async getCustomOrgDirectory() {
    return structuredClone(this.orgDir);
  }
  async saveCustomOrgDirectory(dir: OrgDirectory | null) {
    this.orgDir = dir ? structuredClone(dir) : null;
  }
}

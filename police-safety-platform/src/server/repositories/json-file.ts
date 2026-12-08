import { promises as fs } from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { defaultAggregate, normalizeAggregate, type AggregateState } from "@/domain/aggregate";
import type { OrgDirectory } from "@/domain/org";
import { defaultReport, normalizeReport, type PromptReportData, type PromptReportRecord } from "@/domain/report";
import { defaultSignals, emptyEntry, normalizeSignals, type SignalsData, type SignalsRecord } from "@/domain/signal";
import { emptyMeta, type ChapterRecord, type OrgMeta, type Profile, type Workspace } from "@/domain/workspace";
import { NotFoundError, VersionConflictError, type Repository, type WorkspaceReplacePayload } from "./types";

/**
 * JSON 파일 저장소.
 *   <root>/profiles.json
 *   <root>/workspaces/<profileId>.json
 *   <root>/org-directory.json
 * 단일 서버(로컬·사내 서버) 기준. 같은 파일에 대한 쓰기는 프로세스 안에서 직렬화한다.
 */
export class JsonFileRepository implements Repository {
  private locks: Map<string, Promise<unknown>>;

  constructor(private root: string) {
    // 쓰기 잠금은 프로세스 전체에서 공유한다 (라우트마다 모듈 인스턴스가 달라도 같은 파일은 직렬화)
    const g = globalThis as unknown as { __psLocks?: Map<string, Map<string, Promise<unknown>>> };
    g.__psLocks ??= new Map();
    if (!g.__psLocks.has(root)) g.__psLocks.set(root, new Map());
    this.locks = g.__psLocks.get(root)!;
  }

  private file(...p: string[]) {
    return path.join(this.root, ...p);
  }

  private async read<T>(file: string): Promise<T | null> {
    try {
      return JSON.parse(await fs.readFile(file, "utf8")) as T;
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code === "ENOENT") return null;
      throw e;
    }
  }

  private async write(file: string, value: unknown) {
    await fs.mkdir(path.dirname(file), { recursive: true });
    const tmp = `${file}.${process.pid}.${Date.now()}.tmp`;
    await fs.writeFile(tmp, JSON.stringify(value, null, 1), "utf8");
    await fs.rename(tmp, file);
  }

  /** 같은 key의 작업을 순서대로 실행 */
  private serial<T>(key: string, fn: () => Promise<T>): Promise<T> {
    const prev = this.locks.get(key) ?? Promise.resolve();
    const next = prev.then(fn, fn);
    this.locks.set(
      key,
      next.catch(() => undefined),
    );
    return next;
  }

  private safeId(id: string) {
    if (!/^[A-Za-z0-9_-]{1,64}$/.test(id)) throw new NotFoundError("bad id");
    return id;
  }

  async listProfiles(): Promise<Profile[]> {
    return (await this.read<Profile[]>(this.file("profiles.json"))) ?? [];
  }

  private async appendProfile(name: string): Promise<Profile> {
    const list = await this.listProfiles();
    const p: Profile = { id: "p" + randomUUID().replace(/-/g, "").slice(0, 12), name, createdAt: new Date().toISOString() };
    list.push(p);
    await this.write(this.file("profiles.json"), list);
    return p;
  }

  createProfile(name: string): Promise<Profile> {
    return this.serial("profiles", () => this.appendProfile(name));
  }

  ensureDefaultProfile(name: string): Promise<Profile[]> {
    return this.serial("profiles", async () => {
      if (!(await this.listProfiles()).length) await this.appendProfile(name);
      return this.listProfiles();
    });
  }

  renameProfile(id: string, name: string): Promise<Profile> {
    return this.serial("profiles", async () => {
      const list = await this.listProfiles();
      const p = list.find((x) => x.id === id);
      if (!p) throw new NotFoundError("profile");
      p.name = name;
      await this.write(this.file("profiles.json"), list);
      return p;
    });
  }

  deleteProfile(id: string): Promise<void> {
    return this.serial("profiles", async () => {
      const list = await this.listProfiles();
      if (!list.some((x) => x.id === id)) throw new NotFoundError("profile");
      await this.write(
        this.file("profiles.json"),
        list.filter((x) => x.id !== id),
      );
      await fs.rm(this.file("workspaces", `${this.safeId(id)}.json`), { force: true });
    });
  }

  private wsFile(profileId: string) {
    return this.file("workspaces", `${this.safeId(profileId)}.json`);
  }

  private blank(profileId: string): Workspace {
    const now = new Date().toISOString();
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
      updatedAt: now,
    };
  }

  async getWorkspace(profileId: string): Promise<Workspace> {
    const ws = await this.read<Workspace>(this.wsFile(profileId));
    if (!ws) return this.blank(profileId);
    const b = this.blank(profileId);
    const sig = ws.signals ? { ...normalizeSignals(ws.signals), version: ws.signals.version ?? 0, updatedAt: ws.signals.updatedAt ?? "" } : b.signals!;
    const agg = ws.aggregate ? normalizeAggregate(ws.aggregate) : b.aggregate!;
    const rep = ws.report ? { ...normalizeReport(ws.report), version: ws.report.version ?? 0, updatedAt: ws.report.updatedAt ?? "" } : b.report!;
    return {
      ...b,
      ...ws,
      meta: { ...b.meta, ...ws.meta },
      signals: sig,
      aggregate: agg,
      report: rep,
    };
  }

  updateWorkspace(
    profileId: string,
    patch: { meta?: Partial<OrgMeta>; learned?: Record<string, boolean>; cfg?: Record<string, number> | null },
  ): Promise<Workspace> {
    return this.serial(profileId, async () => {
      const ws = await this.getWorkspace(profileId);
      if (patch.meta) ws.meta = { ...ws.meta, ...patch.meta };
      if (patch.learned) ws.learned = { ...ws.learned, ...patch.learned };
      if (patch.cfg === null) ws.cfg = {};
      else if (patch.cfg) ws.cfg = { ...ws.cfg, ...patch.cfg };
      ws.version += 1;
      ws.updatedAt = new Date().toISOString();
      await this.write(this.wsFile(profileId), ws);
      return ws;
    });
  }

  replaceWorkspace(profileId: string, payload: WorkspaceReplacePayload): Promise<Workspace> {
    return this.serial(profileId, async () => {
      const prev = await this.getWorkspace(profileId);
      const now = new Date().toISOString();
      const chapters: Record<string, ChapterRecord> = {};
      for (const [k, data] of Object.entries(payload.chapters)) {
        const nextVer = (prev.chapters[k]?.version ?? 0) + 1;
        chapters[k] = { data, version: nextVer, updatedAt: now };
      }
      const ws: Workspace = {
        profileId,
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
      await this.write(this.wsFile(profileId), ws);
      return ws;
    });
  }

  async getChapter(profileId: string, no: number): Promise<ChapterRecord | null> {
    const ws = await this.getWorkspace(profileId);
    return ws.chapters[no] ?? null;
  }

  saveChapter(profileId: string, no: number, data: unknown, expectedVersion: number): Promise<ChapterRecord> {
    return this.serial(profileId, async () => {
      const ws = await this.getWorkspace(profileId);
      const cur = ws.chapters[no];
      const curVersion = cur?.version ?? 0;
      if (expectedVersion !== curVersion) throw new VersionConflictError(cur ?? { data: null, version: 0, updatedAt: "" });
      const rec: ChapterRecord = { data, version: curVersion + 1, updatedAt: new Date().toISOString() };
      ws.chapters[no] = rec;
      ws.updatedAt = rec.updatedAt;
      await this.write(this.wsFile(profileId), ws);
      return rec;
    });
  }

  async getSignals(profileId: string): Promise<SignalsRecord> {
    const ws = await this.getWorkspace(profileId);
    return ws.signals!;
  }

  saveSignals(profileId: string, data: SignalsData, expectedVersion: number): Promise<SignalsRecord> {
    return this.serial(profileId, async () => {
      const ws = await this.getWorkspace(profileId);
      const cur = ws.signals!;
      if (expectedVersion !== cur.version) throw new VersionConflictError(cur);
      const norm = normalizeSignals(data);
      const rec: SignalsRecord = { ...norm, version: cur.version + 1, updatedAt: new Date().toISOString() };
      ws.signals = rec;
      ws.updatedAt = rec.updatedAt;
      await this.write(this.wsFile(profileId), ws);
      return rec;
    });
  }

  addSignalItem(profileId: string, funcId: string, name: string): Promise<SignalsRecord> {
    return this.serial(profileId, async () => {
      const ws = await this.getWorkspace(profileId);
      const cur = ws.signals!;
      const id = "x" + randomUUID().replace(/-/g, "").slice(0, 10);
      const next = normalizeSignals({
        fm: { ...cur.fm, [id]: emptyEntry() },
        fx: [...cur.fx, { id, f: funcId, n: name.trim() }],
      });
      const rec: SignalsRecord = { ...next, version: cur.version + 1, updatedAt: new Date().toISOString() };
      ws.signals = rec;
      ws.updatedAt = rec.updatedAt;
      await this.write(this.wsFile(profileId), ws);
      return rec;
    });
  }

  deleteSignalItem(profileId: string, itemId: string): Promise<SignalsRecord> {
    return this.serial(profileId, async () => {
      const ws = await this.getWorkspace(profileId);
      const cur = ws.signals!;
      if (!cur.fx.some((x) => x.id === itemId)) throw new NotFoundError("사용자 업무를 찾을 수 없습니다.");
      const fm = { ...cur.fm };
      delete fm[itemId];
      const next = normalizeSignals({ fm, fx: cur.fx.filter((x) => x.id !== itemId) });
      const rec: SignalsRecord = { ...next, version: cur.version + 1, updatedAt: new Date().toISOString() };
      ws.signals = rec;
      ws.updatedAt = rec.updatedAt;
      await this.write(this.wsFile(profileId), ws);
      return rec;
    });
  }

  async getAggregate(profileId: string): Promise<AggregateState> {
    const ws = await this.getWorkspace(profileId);
    return ws.aggregate!;
  }

  saveAggregate(profileId: string, state: AggregateState): Promise<AggregateState> {
    return this.serial(profileId, async () => {
      const ws = await this.getWorkspace(profileId);
      const next = normalizeAggregate(state);
      ws.aggregate = next;
      ws.updatedAt = new Date().toISOString();
      await this.write(this.wsFile(profileId), ws);
      return next;
    });
  }

  async getReport(profileId: string): Promise<PromptReportRecord> {
    const ws = await this.getWorkspace(profileId);
    return ws.report!;
  }

  saveReport(profileId: string, data: PromptReportData, expectedVersion: number): Promise<PromptReportRecord> {
    return this.serial(profileId, async () => {
      const ws = await this.getWorkspace(profileId);
      const cur = ws.report!;
      if (expectedVersion !== cur.version) throw new VersionConflictError(cur);
      const norm = normalizeReport(data);
      const rec: PromptReportRecord = { ...norm, version: cur.version + 1, updatedAt: new Date().toISOString() };
      ws.report = rec;
      ws.updatedAt = rec.updatedAt;
      await this.write(this.wsFile(profileId), ws);
      return rec;
    });
  }

  async getCustomOrgDirectory(): Promise<OrgDirectory | null> {
    return this.read<OrgDirectory>(this.file("org-directory.json"));
  }

  saveCustomOrgDirectory(dir: OrgDirectory | null): Promise<void> {
    return this.serial("org-directory", async () => {
      const f = this.file("org-directory.json");
      if (dir === null) await fs.rm(f, { force: true });
      else await this.write(f, dir);
    });
  }
}

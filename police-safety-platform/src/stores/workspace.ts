"use client";
import { create } from "zustand";
import { api } from "@/lib/api";
import { resolveCfg, type Cfg } from "@/domain/config";
import type { WorkspaceDiagnostics } from "@/domain/diagnostics";
import type { SignalSummary } from "@/domain/signal";
import type { ChapterSummary, OrgMeta, Profile, ProfileSummary, WorkspacePatch, WorkspaceView } from "@/domain/workspace";

export type SaveState = "idle" | "saving" | "saved" | "error" | "offline";

interface WorkspaceStore {
  loaded: boolean;
  error: string | null;
  profiles: Profile[];
  profileSummaries: ProfileSummary[];
  current: Profile | null;
  meta: OrgMeta | null;
  learned: Record<string, boolean>;
  cfgOverrides: Record<string, number>;
  cfg: Cfg;
  chapters: ChapterSummary[];
  signalSummary: SignalSummary | null;
  diagnostics: WorkspaceDiagnostics | null;
  saveState: SaveState;
  /** 장 화면이 바뀔 때마다 늘어남 → 장 데이터를 다시 불러와야 함 */
  epoch: number;

  load(): Promise<void>;
  bumpEpoch(): void;
  patch(p: WorkspacePatch): Promise<void>;
  setProgress(no: number, progress: number): void;
  setSignalSummary(summary: SignalSummary): void;
  setSaveState(s: SaveState): void;
  switchProfile(id: string): Promise<void>;
  addProfile(name: string, opts?: { inheritFromCurrent?: boolean; fns?: string[] }): Promise<void>;
  renameProfile(id: string, name: string): Promise<void>;
  deleteProfile(id: string): Promise<void>;
}

export const useWorkspace = create<WorkspaceStore>((set, get) => ({
  loaded: false,
  error: null,
  profiles: [],
  profileSummaries: [],
  current: null,
  meta: null,
  learned: {},
  cfgOverrides: {},
  cfg: resolveCfg(),
  chapters: [],
  signalSummary: null,
  diagnostics: null,
  saveState: "idle",
  epoch: 0,

  async load() {
    try {
      const v = await api<WorkspaceView>("/api/workspace");
      set((s) => ({
        loaded: true,
        error: null,
        profiles: v.profiles,
        profileSummaries: v.profileSummaries,
        current: v.current,
        meta: v.meta,
        learned: v.learned,
        cfgOverrides: v.cfg,
        cfg: resolveCfg(v.cfg),
        chapters: v.chapters,
        signalSummary: v.signalSummary,
        diagnostics: v.diagnostics,
        epoch: s.current && s.current.id !== v.current.id ? s.epoch + 1 : s.epoch,
      }));
    } catch (e) {
      set({ error: (e as Error).message, loaded: true });
    }
  },

  bumpEpoch() {
    set((s) => ({ epoch: s.epoch + 1 }));
  },

  async patch(p) {
    // 낙관적 반영
    const prev = get();
    set({
      meta: p.meta && prev.meta ? { ...prev.meta, ...p.meta } : prev.meta,
      learned: p.learned ? { ...prev.learned, ...p.learned } : prev.learned,
      saveState: "saving",
    });
    try {
      const r = await api<{ meta: OrgMeta; learned: Record<string, boolean>; cfg: Record<string, number>; chapters: ChapterSummary[] }>(
        "/api/workspace",
        { method: "PATCH", json: p },
      );
      set({ meta: r.meta, learned: r.learned, cfgOverrides: r.cfg, cfg: resolveCfg(r.cfg), chapters: r.chapters, saveState: "saved" });
    } catch (e) {
      set({ saveState: (e as { code?: string }).code === "offline" ? "offline" : "error" });
      throw e;
    }
  },

  setProgress(no, progress) {
    set((s) => ({ chapters: s.chapters.map((c) => (c.no === no ? { ...c, progress } : c)) }));
  },
  setSignalSummary(signalSummary) {
    set({ signalSummary });
  },
  setSaveState(saveState) {
    set({ saveState });
  },

  async switchProfile(id) {
    await api("/api/session", { method: "POST", json: { profileId: id } });
    set((s) => ({ epoch: s.epoch + 1 }));
    await get().load();
  },
  async addProfile(name, opts) {
    await api("/api/profiles", { method: "POST", json: { name, ...opts } });
    set((s) => ({ epoch: s.epoch + 1 }));
    await get().load();
  },
  async renameProfile(id, name) {
    await api(`/api/profiles/${id}`, { method: "PATCH", json: { name } });
    await get().load();
  },
  async deleteProfile(id) {
    await api(`/api/profiles/${id}`, { method: "DELETE" });
    set((s) => ({ epoch: s.epoch + 1 }));
    await get().load();
  },
}));

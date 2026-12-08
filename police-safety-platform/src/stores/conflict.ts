"use client";
import { create } from "zustand";

export interface ConflictItem {
  /** 충돌이 난 리소스 식별자 (예: "ch:1", "signals", "report") */
  key: string;
  /** 사용자에게 보여줄 이름 (예: "1장 도구", "업무별 안전 신호등") */
  label: string;
  /** 서버 최신 내용으로 되돌리기 */
  onReload: () => void;
  /** 내 입력으로 서버 내용을 덮어쓰기 */
  onOverwrite: () => Promise<void>;
}

interface ConflictStore {
  conflict: ConflictItem | null;
  busy: boolean;
  report(item: ConflictItem): void;
  clear(key?: string): void;
  resolveReload(): void;
  resolveOverwrite(): Promise<void>;
}

export const useConflict = create<ConflictStore>((set, get) => ({
  conflict: null,
  busy: false,

  report(item) {
    set({ conflict: item, busy: false });
  },

  clear(key) {
    const cur = get().conflict;
    if (!cur) return;
    if (!key || cur.key === key) set({ conflict: null, busy: false });
  },

  resolveReload() {
    const cur = get().conflict;
    if (!cur) return;
    cur.onReload();
    set({ conflict: null, busy: false });
  },

  async resolveOverwrite() {
    const cur = get().conflict;
    if (!cur || get().busy) return;
    set({ busy: true });
    try {
      await cur.onOverwrite();
      // onOverwrite가 새로운 충돌을 등록하지 않았을 때만 닫기
      if (get().conflict === cur) set({ conflict: null, busy: false });
      else set({ busy: false });
    } catch {
      set({ busy: false });
    }
  },
}));

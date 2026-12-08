"use client";
import { create } from "zustand";
import type { PublicUser } from "@/domain/auth";
import { hardNavigate } from "@/lib/nav";
import { api } from "@/lib/api";

interface Me {
  authEnabled: boolean;
  needsSetup: boolean;
  user: PublicUser | null;
}

interface AuthStore extends Me {
  checked: boolean;
  loadMe(): Promise<Me>;
  logout(): Promise<void>;
}

export const useAuth = create<AuthStore>((set) => ({
  checked: false,
  authEnabled: false,
  needsSetup: false,
  user: null,
  async loadMe() {
    try {
      const me = await api<Me>("/api/auth/me");
      set({ ...me, checked: true });
      return me;
    } catch {
      // 서버에 닿지 않으면 로그인 없이 진행 (오프라인 대기열 등 기존 동작 유지)
      const me = { authEnabled: false, needsSetup: false, user: null };
      set({ ...me, checked: true });
      return me;
    }
  },
  async logout() {
    await api("/api/auth/logout", { method: "POST" }).catch(() => {});
    set({ user: null });
    hardNavigate("/login");
  },
}));

/** 로그인 없이 보는 화면 */
export const PUBLIC_PATHS = ["/login", "/setup"];

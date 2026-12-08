"use client";
import { create } from "zustand";

interface ToastStore {
  msg: string | null;
  seq: number;
  show(msg: string): void;
}

let timer: ReturnType<typeof setTimeout> | undefined;

export const useToast = create<ToastStore>((set) => ({
  msg: null,
  seq: 0,
  show(msg) {
    clearTimeout(timer);
    set((s) => ({ msg, seq: s.seq + 1 }));
    timer = setTimeout(() => set({ msg: null }), 2200);
  },
}));

export const toast = (msg: string) => useToast.getState().show(msg);

export async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast("복사했습니다");
  } catch {
    const a = document.createElement("textarea");
    a.value = text;
    a.style.position = "fixed";
    a.style.opacity = "0";
    document.body.appendChild(a);
    a.select();
    let ok = false;
    try {
      ok = document.execCommand("copy");
    } catch {}
    a.remove();
    toast(ok ? "복사했습니다" : "복사가 막혀 있습니다. 글을 직접 선택해 복사하세요");
  }
}

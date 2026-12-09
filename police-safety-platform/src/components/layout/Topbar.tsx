"use client";
import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { chapterInfo } from "@/content/chapters";
import { ROLE_LABELS, isManager, unitLabel } from "@/domain/auth";
import { shortDeptLabel } from "@/domain/org-chart";
import { useAuth } from "@/stores/auth";
import { useWorkspace, type SaveState } from "@/stores/workspace";
import { toast } from "@/stores/toast";
import { cx } from "@/components/ui";
import { DeptSymbol, UniversitySymbol } from "./BrandSymbols";

const TITLES: Record<string, string> = {
  "/": "대시보드",
  "/signal": "현장 위험 빠른 점검",
  "/org": "조직구성도",
  "/aggregate": "취합·비교",
  "/summary": "종합·저장",
  "/report": "AI 개발 기록",
  "/settings": "설정",
  "/account": "내 계정",
  "/admin": "계정 관리",
};

function crumb(path: string): string[] {
  const m = path.match(/^\/chapters\/(\d+)/);
  if (m) {
    const c = chapterInfo(+m[1]);
    return ["장별 도구", c ? `${c.no}장 ${c.title}` : "장"];
  }
  return [TITLES[path] ?? ""];
}

const SAVE: Record<SaveState, [string, string]> = {
  idle: ["", ""],
  saving: ["저장 중…", "text-mut"],
  saved: ["저장됨", "text-ok"],
  error: ["저장 실패 — 다시 시도합니다", "text-bad"],
  offline: ["오프라인 — 연결되면 저장", "text-warn"],
};

const FONT_KEY = "psp-font-scale";
const FONT_EVENT = "psp-font-change";

function subscribeFontScale(cb: () => void) {
  window.addEventListener(FONT_EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(FONT_EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}

function getFontScale(): "md" | "lg" {
  try {
    return localStorage.getItem(FONT_KEY) === "lg" ? "lg" : "md";
  } catch {
    return "md";
  }
}

function useFontScale(): ["md" | "lg", () => void] {
  const scale = useSyncExternalStore<"md" | "lg">(subscribeFontScale, getFontScale, () => "md");
  useEffect(() => {
    document.documentElement.dataset.font = scale;
  }, [scale]);
  const toggle = () => {
    const next = scale === "lg" ? "md" : "lg";
    try {
      localStorage.setItem(FONT_KEY, next);
    } catch {
      // ignore
    }
    window.dispatchEvent(new Event(FONT_EVENT));
  };
  return [scale, toggle];
}

function ProfileMenu() {
  const { profiles, profileSummaries, current, switchProfile } = useWorkspace();
  const meta = useWorkspace((s) => s.meta);
  const summaryMap = new Map(profileSummaries.map((s) => [s.id, s]));
  const authUser = useAuth((s) => s.user);
  const logout = useAuth((s) => s.logout);
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, []);
  if (!current) return null;
  return (
    <div className="relative" ref={box}>
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-2 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-[14px] hover:border-accent"
      >
        <span className="grid h-6 w-6 place-items-center rounded-full bg-accent-soft text-[12px] font-bold text-accent">{(authUser?.name ?? current.name).slice(0, 1)}</span>
        <span className="hidden max-w-40 truncate sm:inline">
          {authUser?.name ?? current.name}
          {meta?.org ? <span className="text-mut"> · {meta.org}</span> : null}
        </span>
        <span className="text-mut">▾</span>
      </button>
      {open && (
        <div className="absolute right-0 z-30 mt-2 w-64 rounded-xl border border-line bg-surface p-2 shadow-xl">
          {authUser ? (
            <>
              <div className="px-2 pb-2">
                <p className="text-[14px] font-semibold">{authUser.name}</p>
                <p className="text-[12px] text-mut">
                  {ROLE_LABELS[authUser.role]} · {unitLabel(authUser)}
                </p>
              </div>
              <div className="border-t border-line pt-1">
                {[
                  ["/account", "내 계정·비밀번호"],
                  ...(isManager(authUser.role) ? [["/admin", "계정 관리"]] : []),
                  ["/settings", "기관 정보·기준값"],
                ].map(([href, label]) => (
                  <Link key={href} href={href} onClick={() => setOpen(false)} className="block rounded-md px-2 py-1.5 text-[14px] hover:bg-surface-2">
                    {label}
                  </Link>
                ))}
                <button type="button" onClick={logout} className="block w-full rounded-md px-2 py-1.5 text-left text-[14px] text-bad hover:bg-bad-soft">
                  로그아웃
                </button>
              </div>
            </>
          ) : (
            <>
          <p className="px-2 pb-1 text-[12px] font-semibold text-mut">담당자 전환</p>
          {profiles.map((p) => {
            const s = summaryMap.get(p.id);
            const subHint = s ? shortDeptLabel(s.dept) || s.org : "";
            return (
              <button
                key={p.id}
                type="button"
                onClick={async () => {
                  setOpen(false);
                  if (p.id !== current.id) {
                    await switchProfile(p.id);
                    toast(`${p.name}(으)로 바꿨습니다`);
                  }
                }}
                className={cx("flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left text-[14px] hover:bg-surface-2", p.id === current.id && "font-semibold text-accent")}
              >
                <span className="min-w-0 truncate">
                  {p.name}
                  {subHint && <span className="ml-1.5 text-[11px] font-normal text-mut">{subHint}</span>}
                </span>
                {p.id === current.id && <span>✓</span>}
              </button>
            );
          })}
          <div className="mt-1 border-t border-line pt-1">
            <Link href="/settings" onClick={() => setOpen(false)} className="block rounded-md px-2 py-1.5 text-[14px] hover:bg-surface-2">
              담당자·기관 정보 관리
            </Link>
          </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}

export function Topbar({ onMenu }: { onMenu: () => void }) {
  const path = usePathname();
  const saveState = useWorkspace((s) => s.saveState);
  const [fontScale, toggleFontScale] = useFontScale();
  const [label, cls] = SAVE[saveState];
  const parts = crumb(path);
  return (
    <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-line bg-surface/90 px-4 backdrop-blur lg:px-6 print:hidden">
      <button type="button" onClick={onMenu} aria-label="메뉴 열기" className="rounded-md p-1.5 text-[18px] text-mut hover:bg-surface-2 lg:hidden">
        ☰
      </button>
      <UniversitySymbol />
      <nav aria-label="현재 위치" className="min-w-0 flex-1 truncate text-[14px]">
        {parts.map((p, i) => (
          <span key={i} className={i === parts.length - 1 ? "font-semibold text-ink" : "text-mut"}>
            {i > 0 && <span className="mx-1.5 text-mut">/</span>}
            {p}
          </span>
        ))}
      </nav>
      <span
        aria-live="polite"
        className={cx("text-[12px] sm:text-[13px]", saveState === "error" || saveState === "offline" ? "inline font-medium" : "hidden sm:inline", cls)}
      >
        {label}
      </span>
      <button
        type="button"
        aria-pressed={fontScale === "lg"}
        title={fontScale === "lg" ? "보통 글자 크기로 전환" : "큰 글자 크기로 전환"}
        onClick={toggleFontScale}
        className={cx(
          "rounded-lg border px-2 py-1 text-[12px] font-semibold transition",
          fontScale === "lg"
            ? "border-accent bg-accent-soft text-accent"
            : "border-line bg-surface text-mut hover:border-accent hover:text-ink",
        )}
      >
        {fontScale === "lg" ? "글자 크게" : "가+"}
      </button>
      <ProfileMenu />
      <DeptSymbol />
    </header>
  );
}

"use client";
import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { CHAPTERS, MODULES } from "@/content/chapters";
import { assignedChapterSetForFuncs, resolveAssignedFuncIds } from "@/content/functions";
import { isManager } from "@/domain/auth";
import { useAuth } from "@/stores/auth";
import { useWorkspace } from "@/stores/workspace";
import { ProgressDot, cx } from "@/components/ui";

type IconName = "dashboard" | "signal" | "org" | "aggregate" | "summary" | "report" | "settings" | "users";

function NavIcon({ name }: { name: IconName }) {
  const common = {
    viewBox: "0 0 16 16",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.5,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    className: "h-4 w-4 shrink-0 text-sidebar-mut",
    "aria-hidden": true,
  };
  switch (name) {
    case "dashboard":
      return (
        <svg {...common}>
          <rect x="2" y="2" width="5" height="5" rx="1" />
          <rect x="9" y="2" width="5" height="5" rx="1" />
          <rect x="2" y="9" width="5" height="5" rx="1" />
          <rect x="9" y="9" width="5" height="5" rx="1" />
        </svg>
      );
    case "signal":
      return (
        <svg {...common}>
          <circle cx="8" cy="8" r="5.5" />
          <circle cx="8" cy="8" r="2" fill="currentColor" stroke="none" />
        </svg>
      );
    case "org":
      return (
        <svg {...common}>
          <rect x="5.5" y="2" width="5" height="3" rx="0.8" />
          <rect x="1.5" y="11" width="5" height="3" rx="0.8" />
          <rect x="9.5" y="11" width="5" height="3" rx="0.8" />
          <path d="M8 5v3M4 11V8h8v3" />
        </svg>
      );
    case "aggregate":
      return (
        <svg {...common}>
          <path d="M3 5h10M10.5 2.5L13 5l-2.5 2.5M13 11H3M5.5 8.5L3 11l2.5 2.5" />
        </svg>
      );
    case "summary":
      return (
        <svg {...common}>
          <rect x="3" y="2" width="10" height="12" rx="1.2" />
          <path d="M5.5 5.5h5M5.5 8.5h5M5.5 11.5h3" />
        </svg>
      );
    case "report":
      return (
        <svg {...common}>
          <path d="M10.8 2.7l2.5 2.5L5.5 13H3v-2.5l7.8-7.8z" />
        </svg>
      );
    case "users":
      return (
        <svg {...common}>
          <circle cx="6" cy="5.5" r="2.3" />
          <path d="M1.8 13.5c.5-2.4 2.2-3.7 4.2-3.7s3.7 1.3 4.2 3.7" />
          <path d="M10.5 3.4a2.2 2.2 0 010 4.2M12 9.9c1.2.4 2 1.5 2.3 3.6" />
        </svg>
      );
    case "settings":
      return (
        <svg {...common}>
          <circle cx="8" cy="8" r="2.2" />
          <path d="M8 1.8v1.4M8 12.8v1.4M1.8 8h1.4M12.8 8h1.4M3.6 3.6l1 1M11.4 11.4l1 1M12.4 3.6l-1 1M4.6 11.4l-1 1" />
        </svg>
      );
  }
}

const TOP: { href: string; label: string; icon: IconName }[] = [
  { href: "/", label: "대시보드", icon: "dashboard" },
  { href: "/signal", label: "현장 위험 점검", icon: "signal" },
  { href: "/org", label: "조직구성도", icon: "org" },
  { href: "/aggregate", label: "취합·비교", icon: "aggregate" },
];

const BOTTOM: { href: string; label: string; icon: IconName }[] = [
  { href: "/summary", label: "종합·저장", icon: "summary" },
  { href: "/report", label: "AI 개발 기록", icon: "report" },
  { href: "/settings", label: "설정", icon: "settings" },
];

function Item({ href, children, active, onNav }: { href: string; children: React.ReactNode; active: boolean; onNav?: () => void }) {
  return (
    <Link
      href={href}
      onClick={onNav}
      aria-current={active ? "page" : undefined}
      className={cx(
        "flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-[14px] transition",
        active ? "bg-sidebar-active font-semibold text-white" : "text-sidebar-ink hover:bg-white/5 hover:text-white",
      )}
    >
      {children}
    </Link>
  );
}

export function Sidebar({ onNav }: { onNav?: () => void }) {
  const path = usePathname();
  const chapters = useWorkspace((s) => s.chapters);
  const meta = useWorkspace((s) => s.meta);
  const urgentCount = useWorkspace((s) => s.signalSummary?.counts[2] ?? 0);
  const [coreOnly, setCoreOnly] = useState(false);
  const manager = useAuth((s) => !!s.user && isManager(s.user.role));
  const bottom = manager ? [...BOTTOM.slice(0, 2), { href: "/admin", label: "계정 관리", icon: "users" as const }, ...BOTTOM.slice(2)] : BOTTOM;

  const byNo = new Map(chapters.map((c) => [c.no, c]));
  const assignedIds = resolveAssignedFuncIds(meta);
  const coreSet = new Set(assignedChapterSetForFuncs(assignedIds));
  const filterCore = coreSet.size > 0 && coreOnly;

  return (
    <nav aria-label="주 메뉴" className="flex h-full flex-col bg-sidebar px-3 py-4">
      <div className="shrink-0 space-y-4">
        <Link href="/" onClick={onNav} className="flex items-center gap-2.5 px-2">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-accent text-white shadow-xs">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5" aria-hidden="true">
              <path d="M12 2.8L4.5 6v5.7c0 4.6 3.2 8.7 7.5 9.8 4.3-1.1 7.5-5.2 7.5-9.8V6L12 2.8z" />
              <path d="M8.8 12.2l2.2 2.2 4.3-4.5" />
            </svg>
          </span>
          <span className="leading-tight">
            <span className="block text-[14px] font-bold text-white">경찰 안전문화</span>
            <span className="block text-[12px] text-sidebar-mut">학습·진단 플랫폼</span>
          </span>
        </Link>

        <div className="space-y-0.5">
          {TOP.map((t) => (
            <Item key={t.href} href={t.href} active={path === t.href} onNav={onNav}>
              <NavIcon name={t.icon} />
              <span className="min-w-0 flex-1 truncate">{t.label}</span>
              {t.href === "/signal" && urgentCount > 0 && (
                <span title={`바로 손봐야 함 ${urgentCount}개`} className="rounded-full bg-bad px-1.5 py-0.5 text-[11px] font-bold leading-none text-white">
                  {urgentCount}
                </span>
              )}
            </Item>
          ))}
        </div>
      </div>

      <div className="mt-4 min-h-0 flex-1 space-y-3 overflow-y-auto pr-1">
        <div className="flex items-center justify-between gap-2 px-2">
          <span className="text-[11px] font-bold tracking-wider text-sidebar-mut">장별 도구</span>
          {coreSet.size > 0 && (
            <button
              type="button"
              onClick={() => setCoreOnly((v) => !v)}
              className={cx(
                "rounded px-1.5 py-0.5 text-[11px] font-semibold transition",
                filterCore ? "bg-accent text-white" : "bg-white/10 text-sidebar-ink hover:bg-white/20",
              )}
            >
              {filterCore ? `핵심 ${coreSet.size}장` : "핵심만"}
            </button>
          )}
        </div>

        {MODULES.map((m) => {
          const list = filterCore ? m.chapters.filter((no) => coreSet.has(no)) : m.chapters;
          if (!list.length) return null;
          return (
            <details key={m.name} open className="group">
              <summary className="mb-1 flex cursor-pointer list-none items-center justify-between px-2.5 text-[11px] font-bold tracking-wider text-sidebar-mut hover:text-sidebar-ink">
                <span>{m.name}</span>
                <span className="text-[12px] transition group-open:rotate-90">›</span>
              </summary>
              <div className="space-y-0.5">
                {list.map((no) => {
                  const c = byNo.get(no);
                  const info = CHAPTERS[no - 1];
                  const href = `/chapters/${no}`;
                  const isCore = coreSet.has(no);
                  return (
                    <Item key={no} href={href} active={path === href} onNav={onNav}>
                      <span className="w-5 text-right text-[12px] tabular-nums text-sidebar-mut">{no}</span>
                      <span className="min-w-0 flex-1 truncate">{info.short}</span>
                      {isCore && (
                        <span className="rounded bg-white/12 px-1 py-0.5 text-[10px] font-semibold leading-none text-sidebar-ink">
                          핵심
                        </span>
                      )}
                      {c?.learned && (
                        <span title="학습 완료" className="rounded bg-ok/25 px-1 py-0.5 text-[10px] font-bold leading-none text-ok">
                          완
                        </span>
                      )}
                      {c?.ready ? <ProgressDot value={c.progress} /> : <span className="text-[10px] text-sidebar-mut">준비</span>}
                    </Item>
                  );
                })}
              </div>
            </details>
          );
        })}
      </div>

      <div className="shrink-0 space-y-0.5 border-t border-white/10 pt-2.5">
        {bottom.map((t) => (
          <Item key={t.href} href={t.href} active={path === t.href} onNav={onNav}>
            <NavIcon name={t.icon} />
            <span className="min-w-0 flex-1 truncate">{t.label}</span>
          </Item>
        ))}
      </div>
    </nav>
  );
}

"use client";
import { useEffect, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { PUBLIC_PATHS, useAuth } from "@/stores/auth";
import { useConflict } from "@/stores/conflict";
import { useWorkspace } from "@/stores/workspace";
import { useToast } from "@/stores/toast";
import { Button } from "@/components/ui";
import { FirstVisitNotice } from "./FirstVisitNotice";
import { Sidebar } from "./Sidebar";
import { Topbar } from "./Topbar";

function Toast() {
  const msg = useToast((s) => s.msg);
  return (
    <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-6 z-50 flex justify-center px-4">
      {msg && <div className="rounded-full bg-ink px-4 py-2 text-[14px] text-surface shadow-lg">{msg}</div>}
    </div>
  );
}

function ConflictBanner() {
  const { conflict, busy, resolveReload, resolveOverwrite } = useConflict();
  if (!conflict) return null;
  return (
    <div role="alert" className="border-b border-warn bg-warn-soft px-4 py-3 text-[13px] text-ink lg:px-6">
      <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-3">
        <p>
          <b className="text-warn">저장 충돌 ({conflict.label})</b> — 다른 창에서 먼저 저장된 내용이 있습니다. 어떻게 처리할까요?
        </p>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="ghost" disabled={busy} onClick={resolveReload}>
            서버 내용으로 새로고침
          </Button>
          <Button size="sm" disabled={busy} onClick={resolveOverwrite}>
            {busy ? "저장 중…" : "내 입력으로 덮어쓰기"}
          </Button>
        </div>
      </div>
    </div>
  );
}

/** 로그인·최초 설정·첫 비밀번호 변경 화면: 사이드바 없이 가운데 카드 */
function BareShell({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-dvh place-items-center bg-bg px-4 py-10">
      <main id="main-content" className="w-full max-w-md">
        {children}
      </main>
      <Toast />
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const { loaded, error, load } = useWorkspace();
  const [drawer, setDrawer] = useState(false);
  const path = usePathname();
  const router = useRouter();
  const { checked, authEnabled, user, loadMe } = useAuth();
  const isPublic = PUBLIC_PATHS.includes(path);
  const mustChange = authEnabled && !!user?.mustChangePw;

  // 로그인 확인 → 필요하면 로그인·최초 설정·비밀번호 변경 화면으로 → 통과하면 작업 공간 불러오기
  useEffect(() => {
    let alive = true;
    loadMe().then((me) => {
      if (!alive) return;
      if (!me.authEnabled) return void load();
      if (!me.user) {
        if (!PUBLIC_PATHS.includes(window.location.pathname)) {
          const next = window.location.pathname + window.location.search;
          router.replace(me.needsSetup ? "/setup" : `/login?next=${encodeURIComponent(next)}`);
        }
        return;
      }
      if (me.user.mustChangePw) {
        if (window.location.pathname !== "/account") router.replace("/account?first=1");
        return;
      }
      load();
    });
    return () => {
      alive = false;
    };
  }, [load, loadMe, router]);

  // 모바일 드로어가 열렸을 때 Escape 닫기 + 배경 스크롤 잠금
  useEffect(() => {
    if (!drawer) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDrawer(false);
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener("keydown", onKey);
    };
  }, [drawer]);

  if (isPublic || mustChange) return <BareShell>{checked ? children : null}</BareShell>;
  // 로그인이 필요한데 아직 확인 중이거나 로그인 화면으로 가는 중
  const waitingAuth = !checked || (authEnabled && !user);

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[248px_1fr] print:block">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-accent focus:px-3 focus:py-2 focus:text-[13px] focus:font-semibold focus:text-accent-ink focus:shadow-lg print:hidden"
      >
        본문으로 건너뛰기
      </a>
      <aside className="sticky top-0 hidden h-dvh lg:block print:hidden">
        <Sidebar />
      </aside>
      {drawer && (
        <div role="dialog" aria-modal="true" aria-label="탐색 메뉴" className="fixed inset-0 z-40 lg:hidden print:hidden">
          <button type="button" aria-label="메뉴 닫기" className="absolute inset-0 bg-black/40" onClick={() => setDrawer(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 shadow-2xl">
            <Sidebar onNav={() => setDrawer(false)} />
          </aside>
        </div>
      )}
      <div className="flex min-w-0 flex-col">
        <Topbar onMenu={() => setDrawer(true)} />
        <div className="print:hidden">
          <ConflictBanner />
        </div>
        <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-[1200px] flex-1 px-4 py-6 outline-none lg:px-8 print:max-w-none print:px-0 print:py-0">
          <div className="print:hidden">
            <FirstVisitNotice />
          </div>
          {/* 페이지는 항상 렌더링해 정적 셸에 포함시키고, 작업 공간을 불러오기 전에는 숨긴다 */}
          <div hidden={!loaded || !!error || waitingAuth}>{children}</div>
          {!loaded || waitingAuth ? (
            <div className="animate-pulse space-y-4" aria-label="불러오는 중">
              <div className="h-8 w-64 rounded bg-line" />
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                {[0, 1, 2, 3].map((i) => (
                  <div key={i} className="h-20 rounded-xl bg-line/60" />
                ))}
              </div>
              <div className="h-64 rounded-xl bg-line/40" />
            </div>
          ) : error ? (
            <div className="rounded-xl border border-bad bg-bad-soft p-5 text-bad">
              <p className="font-semibold">작업 공간을 불러오지 못했습니다.</p>
              <p className="text-[14px]">{error}</p>
              <button type="button" className="mt-3 underline" onClick={() => load()}>
                다시 시도
              </button>
            </div>
          ) : null}
        </main>
      </div>
      <div className="print:hidden">
        <Toast />
      </div>
    </div>
  );
}

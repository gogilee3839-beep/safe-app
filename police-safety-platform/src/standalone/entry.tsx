"use client";
import { useEffect } from "react";
import { createRoot } from "react-dom/client";
import { chapterInfo } from "@/content/chapters";
import { AggregateView } from "@/components/aggregate/AggregateView";
import { ChapterView } from "@/components/chapter/ChapterView";
import { Dashboard } from "@/components/dashboard/Dashboard";
import { AppShell } from "@/components/layout/AppShell";
import { OrgChartView } from "@/components/org/OrgChartView";
import { ReportEditor } from "@/components/report/ReportEditor";
import { Settings } from "@/components/settings/Settings";
import { SignalBoard } from "@/components/signal/SignalBoard";
import { Summary } from "@/components/summary/Summary";
import { installLocalFetchInterceptor } from "./local-api";
import { usePathname } from "./next-shim";

installLocalFetchInterceptor();

const PAGE_TITLES: Record<string, string> = {
  "/": "경찰 안전문화 학습·진단 플랫폼",
  "/signal": "현장 위험 빠른 점검 · 경찰 안전문화 학습·진단",
  "/org": "조직구성도 · 경찰 안전문화 학습·진단",
  "/aggregate": "취합·비교 · 경찰 안전문화 학습·진단",
  "/summary": "종합·저장 · 경찰 안전문화 학습·진단",
  "/report": "AI 개발 기록 · 경찰 안전문화 학습·진단",
  "/settings": "설정 · 경찰 안전문화 학습·진단",
};

function StandalonePages() {
  const pathname = usePathname();
  const chapterMatch = pathname.match(/^\/chapters\/(\d+)$/);
  const chapterNo = chapterMatch ? Number(chapterMatch[1]) : null;
  const validChapter = chapterNo !== null && Number.isInteger(chapterNo) && chapterNo >= 1 && chapterNo <= 16 ? chapterNo : null;

  useEffect(() => {
    if (validChapter !== null) {
      const info = chapterInfo(validChapter);
      document.title = info ? `${validChapter}장 ${info.title} · 경찰 안전문화 학습·진단` : "경찰 안전문화 학습·진단 플랫폼";
    } else {
      document.title = PAGE_TITLES[pathname] ?? "경찰 안전문화 학습·진단 플랫폼";
    }
  }, [pathname, validChapter]);

  if (validChapter !== null) return <ChapterView no={validChapter} />;

  switch (pathname) {
    case "/signal":
      return <SignalBoard />;
    case "/org":
      return <OrgChartView />;
    case "/aggregate":
      return <AggregateView />;
    case "/summary":
      return <Summary />;
    case "/report":
      return <ReportEditor />;
    case "/settings":
      return <Settings />;
    case "/":
    default:
      return <Dashboard />;
  }
}

const rootEl = document.getElementById("root");
if (rootEl) {
  createRoot(rootEl).render(
    <AppShell>
      <StandalonePages />
    </AppShell>,
  );
}

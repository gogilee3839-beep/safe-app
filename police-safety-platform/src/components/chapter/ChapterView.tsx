"use client";
import { useState, type ComponentType } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { CHAPTERS, NCH, chapterInfo } from "@/content/chapters";
import { assignedChapterSetForFuncs, resolveAssignedFuncIds } from "@/content/functions";
import { useWorkspace } from "@/stores/workspace";
import { Button, Card, Pill, Ring, cx } from "@/components/ui";
import { LearnPanel } from "./LearnPanel";
import { ManualPanel } from "./ManualPanel";
import { Tool01 } from "./tools/Tool01";
import { Tool02 } from "./tools/Tool02";
import { Tool03 } from "./tools/Tool03";
import { Tool04 } from "./tools/Tool04";
import { Tool05 } from "./tools/Tool05";
import { Tool06 } from "./tools/Tool06";
import { Tool07 } from "./tools/Tool07";
import { Tool08 } from "./tools/Tool08";
import { Tool09 } from "./tools/Tool09";
import { Tool10 } from "./tools/Tool10";
import { Tool11 } from "./tools/Tool11";
import { Tool12 } from "./tools/Tool12";
import { Tool13 } from "./tools/Tool13";
import { Tool14 } from "./tools/Tool14";
import { Tool15 } from "./tools/Tool15";
import { Tool16 } from "./tools/Tool16";

const TOOLS: Record<number, ComponentType> = { 1: Tool01, 2: Tool02, 3: Tool03, 4: Tool04, 5: Tool05, 6: Tool06, 7: Tool07, 8: Tool08, 9: Tool09, 10: Tool10, 11: Tool11, 12: Tool12, 13: Tool13, 14: Tool14, 15: Tool15, 16: Tool16 };

/** 장 머리의 한 줄 소개 (원본 lead 문구) */
const LEAD: Record<number, string> = {
  1: "우리 부서가 기관 안에서 어떤 ‘안전 브랜드’로 보이는지, 시간을 예방 활동에 쓰고 있는지, 리더십과 어디서 부딪히는지를 점검합니다.",
  2: "눈에 보이는 것과 기관이 말하는 것을 나란히 놓고 그 아래 깔린 믿음을 찾습니다. 경고 신호와 문화의 긍정·부정 정도도 함께 점검합니다.",
  3: "출동·재난 상황에서 정보가 누구에게서 누구에게 얼마나 걸려 흐르는지 지도로 그리고, 병목·고립·끊김 지점과 리더십까지의 거리를 찾습니다.",
  4: "왜(비전), 무엇을(사명), 어떻게(목표·세부 목표)를 한 줄로 잇고, 세부 목표마다 SMART 조건과 책임자·자원·기한을 점검합니다.",
  5: "안전관리시스템의 6대 핵심 요소가 우리 기관에 얼마나 자리 잡았는지 채점하고, 가장 약한 요소를 갭으로 짚어 개선 순서를 정합니다.",
  6: "문제를 분석(SWOT·피쉬본·5 Whys)해 실행계획으로 옮기고, 과제마다 담당·기간·상태를 간트 차트로 추적합니다.",
  7: "계층마다 안전 역할을 책임·권한·책임성으로 나눠 배정하고, 권한 없는 책임과 설명 의무가 빈 곳을 찾습니다.",
  8: "안전 위원회 헌장을 13개 질문으로 채워 초안을 만들고, 회의마다 안건 → 결정 → 후속 조치를 추적해 지연 항목을 드러냅니다.",
  9: "작업 전에 발생 가능성·심각도·빈도를 눌러 위험 등급과 권고 조치를 바로 봅니다. 평가는 이력으로 저장하고 CSV로 복사합니다.",
  10: "위험 항목을 확률×영향 5×5 격자에 올려 한눈에 봅니다. 통제 후 잔여 위험과 8단계 위험 평가 진행 상황도 함께 관리합니다.",
  11: "매일·매주 정해진 안전 활동을 기록하고 주간 격자로 빠진 날을 찾습니다. 사고 건수 대신 실제로 한 예방 활동(선행 지표)을 셉니다.",
  12: "직무 목록에서 먼저 분석할 직무를 고르고, 단계마다 육하원칙으로 위해를 찾아 통제 수단을 정합니다. 결과는 훈련 자료 표로 내보냅니다.",
  13: "수행 문제가 정말 교육으로 풀릴 문제인지 먼저 가립니다. 훈련 대상이면 수요 유형·대상·방법을 고르고 ‘조건–행동–기준’ 학습 목표를 씁니다.",
  14: "인식 설문·6대 원리 등급·감사 체크리스트로 같은 체계를 세 방향에서 비춰 보고, 레이더 차트와 갭 목록을 실행 계획으로 잇습니다.",
  15: "흩어진 안전 문서·교훈·사례·외부 자료를 한곳에 등록하고 태그·부서·기간으로 찾습니다. 사람이 바뀌어도 조직의 기억이 남도록 인계 목록을 만듭니다.",
  16: "찾은 자료를 수집 → 검증 → 태깅 → 발행 초안 순서로 옮기며 다룹니다. 아무도 믿지 말고 출처를 확인하세요.",
};

const TABS = [
  { id: "tool", label: "도구" },
  { id: "learn", label: "📘 학습" },
  { id: "manual", label: "사용법" },
] as const;

export function ChapterView({ no }: { no: number }) {
  const info = chapterInfo(no)!;
  const sp = useSearchParams();
  const router = useRouter();
  const tab = (TABS.find((t) => t.id === sp.get("tab"))?.id ?? "tool") as (typeof TABS)[number]["id"];
  const summary = useWorkspace((s) => s.chapters.find((c) => c.no === no));
  const meta = useWorkspace((s) => s.meta);
  const [dismissedNo, setDismissedNo] = useState<number | null>(null);
  const Tool = TOOLS[no];
  const showBeginnerBar = tab === "tool" && !!summary?.ready && summary.progress === 0 && !summary.learned && dismissedNo !== no;
  const coreChapters = assignedChapterSetForFuncs(resolveAssignedFuncIds(meta));
  const nextCore = coreChapters.find((c) => c > no);
  const prevInfo = no > 1 ? CHAPTERS[no - 2] : null;
  const nextInfo = no < NCH ? CHAPTERS[no] : null;

  return (
    <>
      <title>{`${no}장 ${info.title} · 경찰 안전문화 학습·진단`}</title>
      <div className="mb-5 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 max-w-3xl">
          <p className="mb-1 text-[13px] font-semibold text-accent">
            제{no}장{info.pages ? ` · 교재 ${info.pages}` : ""} · {info.tool}
          </p>
          <h1 className="flex flex-wrap items-center gap-2 text-[24px] font-bold leading-tight">
            {info.title}
            {summary?.learned && <Pill tone="ok">학습 완료</Pill>}
          </h1>
          {LEAD[no] && <p className="mt-2 text-[15px] text-mut">{LEAD[no]}</p>}
        </div>
        {summary?.ready && <Ring value={summary.progress} size={56} />}
      </div>

      <div role="tablist" aria-label="장 화면" className="mb-6 flex gap-1 border-b border-line">
        {TABS.map((t) => (
          <button
            key={t.id}
            role="tab"
            type="button"
            aria-selected={tab === t.id}
            onClick={() => router.replace(t.id === "tool" ? `/chapters/${no}` : `/chapters/${no}?tab=${t.id}`, { scroll: false })}
            className={cx("-mb-px border-b-2 px-4 py-2 text-[14px] font-semibold transition", tab === t.id ? "border-accent text-accent" : "border-transparent text-mut hover:text-ink")}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div role="tabpanel">
        {showBeginnerBar && (
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-accent/35 bg-accent-soft/50 px-4 py-3 text-[13px] text-ink">
            <p className="min-w-0 flex-1">
              <b className="text-accent">처음이신가요?</b> 안전 지식이 없어도 괜찮습니다. 1분 쉬운 설명이나 사용법을 먼저 보거나,
              아래 <b>‘예시 불러오기’</b>로 작성 형태를 바로 확인해 보세요.
            </p>
            <div className="flex flex-wrap items-center gap-1.5">
              <Button size="sm" onClick={() => router.replace(`/chapters/${no}?tab=learn`, { scroll: false })}>
                📘 1분 쉬운 설명 먼저 보기
              </Button>
              <Button variant="ghost" size="sm" onClick={() => router.replace(`/chapters/${no}?tab=manual`, { scroll: false })}>
                사용법 보기
              </Button>
              <Button variant="subtle" size="sm" onClick={() => setDismissedNo(no)}>
                닫기
              </Button>
            </div>
          </div>
        )}
        {tab === "learn" ? (
          <>
            <LearnPanel no={no} pages={info.pages} />
            {summary?.ready && (
              <div className="mt-4 flex justify-end">
                <Button onClick={() => router.replace(`/chapters/${no}`, { scroll: false })}>
                  도구 화면으로 가서 바로 진단하기 →
                </Button>
              </div>
            )}
          </>
        ) : tab === "manual" ? (
          <>
            <ManualPanel no={no} />
            {summary?.ready && (
              <div className="mt-4 flex justify-end">
                <Button onClick={() => router.replace(`/chapters/${no}`, { scroll: false })}>
                  도구 화면으로 가서 바로 진단하기 →
                </Button>
              </div>
            )}
          </>
        ) : Tool ? (
          <Tool />
        ) : (
          <Card title="이 장의 도구는 준비 중입니다">
            <p className="text-[14px] text-mut">
              이 장의 도구를 아직 등록하지 않았습니다. 지금은{" "}
              <Link href={`/chapters/${no}?tab=learn`} className="text-accent underline">
                학습 탭
              </Link>
              과{" "}
              <Link href={`/chapters/${no}?tab=manual`} className="text-accent underline">
                사용법
              </Link>
              을 먼저 볼 수 있습니다.
            </p>
          </Card>
        )}
      </div>

      <nav
        aria-label="장 이동"
        className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4 text-[13px] print:hidden"
      >
        <div>
          {prevInfo ? (
            <Link
              href={`/chapters/${no - 1}`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-2 font-semibold text-ink hover:border-accent hover:text-accent"
            >
              ← {no - 1}장 {prevInfo.short}
            </Link>
          ) : (
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-2 font-semibold text-ink hover:border-accent hover:text-accent"
            >
              ← 대시보드
            </Link>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link href="/" className="rounded-lg px-2.5 py-2 font-medium text-mut hover:bg-surface-2 hover:text-ink">
            대시보드
          </Link>
          {nextCore && nextCore !== no + 1 && (
            <Link
              href={`/chapters/${nextCore}`}
              className="inline-flex items-center gap-1 rounded-lg border border-accent/40 bg-accent-soft px-3 py-2 font-semibold text-accent hover:border-accent"
            >
              다음 핵심 ({nextCore}장 {CHAPTERS[nextCore - 1]?.short}) →
            </Link>
          )}
          {nextInfo && (
            <Link
              href={`/chapters/${no + 1}`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-2 font-semibold text-ink hover:border-accent hover:text-accent"
            >
              {no + 1}장 {nextInfo.short} →
            </Link>
          )}
        </div>
      </nav>
    </>
  );
}

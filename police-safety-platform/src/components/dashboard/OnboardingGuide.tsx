"use client";
import { useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui";

export function OnboardingGuide({ isBeginner }: { isBeginner: boolean }) {
  const [override, setOverride] = useState<boolean | null>(null);
  const open = override ?? isBeginner;

  if (!open) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-surface px-4 py-2.5 text-[13px]">
        <span className="text-mut">
          <b className="text-ink">처음이신가요?</b> 안전관리 지식이 없어도 따라 할 수 있는 <b className="text-accent">4단계 진단 순서</b>와{" "}
          <b>9·10·12장 차이</b>를 볼 수 있습니다.
        </span>
        <Button variant="subtle" size="sm" onClick={() => setOverride(true)}>
          진단 길잡이 열기 ▾
        </Button>
      </div>
    );
  }

  return (
    <section className="rounded-xl border border-accent/35 bg-accent-soft/35 p-5">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[12px] font-semibold text-accent">처음이신 분을 위한 안내</p>
          <h2 className="text-[17px] font-bold text-ink">안전 지식이 없어도 따라 하는 4단계 진단 길잡이</h2>
          <p className="text-[13px] text-mut">16개 장을 처음부터 다 채울 필요는 없습니다. 아래 순서대로 핵심만 가볍게 시작하세요.</p>
        </div>
        <Button variant="subtle" size="sm" onClick={() => setOverride(false)}>
          접기 ▴
        </Button>
      </div>

      <div className="grid gap-3 md:grid-cols-4">
        <div className="rounded-lg border border-line bg-surface p-3 text-[13px]">
          <p className="font-bold text-accent">1단계 · 소속·관국 선택</p>
          <p className="mt-1 text-ink">위 설정에서 경찰서·부서를 고르면 내 담당 관·국과 핵심 장이 자동으로 표시됩니다.</p>
        </div>
        <Link href="/signal" className="group rounded-lg border border-line bg-surface p-3 text-[13px] transition hover:border-accent">
          <p className="font-bold text-accent group-hover:underline">2단계 · 현장 위험 빠른 점검 →</p>
          <p className="mt-1 text-ink">내 부서 업무를 보고 괜찮음·빈틈·긴급만 1분 만에 체크해 시급한 업무를 골라냅니다.</p>
        </Link>
        <Link href="/chapters/9" className="group rounded-lg border border-line bg-surface p-3 text-[13px] transition hover:border-accent">
          <p className="font-bold text-accent group-hover:underline">3단계 · 핵심 장 진단 →</p>
          <p className="mt-1 text-ink">목록의 ‘핵심’ 배지가 붙은 장 중 2~3개만 열어도 충분합니다. 각 장마다 예시 불러오기가 있습니다.</p>
        </Link>
        <Link href="/summary" className="group rounded-lg border border-line bg-surface p-3 text-[13px] transition hover:border-accent">
          <p className="font-bold text-accent group-hover:underline">4단계 · 종합 보고서 →</p>
          <p className="mt-1 text-ink">자동 집계된 우선 조치 TOP 5와 진단 요약을 A4 보고서로 인쇄·PDF 저장합니다.</p>
        </Link>
      </div>

      <div className="mt-3 rounded-lg border border-line bg-surface px-4 py-3 text-[13px]">
        <p className="mb-1.5 font-semibold text-ink">자주 헷갈리는 3개 위험 평가 도구 한눈에 구분</p>
        <div className="grid gap-2 sm:grid-cols-3">
          <Link href="/chapters/9" className="rounded-md bg-surface-2 px-3 py-2 transition hover:bg-accent-soft">
            <span className="font-bold text-accent">9장 · 위험 지침 카드</span>
            <p className="mt-0.5 text-[12px] text-mut">출동·작업 직전 <b>1분 현장 판단</b> (“지금 진행해도 될까?”)</p>
          </Link>
          <Link href="/chapters/10" className="rounded-md bg-surface-2 px-3 py-2 transition hover:bg-accent-soft">
            <span className="font-bold text-accent">10장 · 위험 지도</span>
            <p className="mt-0.5 text-[12px] text-mut">관서 전체 위험들을 모아 <b>우선순위 정하기</b> (“무엇부터 고칠까?”)</p>
          </Link>
          <Link href="/chapters/12" className="rounded-md bg-surface-2 px-3 py-2 transition hover:bg-accent-soft">
            <span className="font-bold text-accent">12장 · 작업위험분석(JHA)</span>
            <p className="mt-0.5 text-[12px] text-mut">위험한 업무 1개를 <b>단계별 절차로 쪼개기</b> (“어떻게 안전하게 할까?”)</p>
          </Link>
        </div>
      </div>
    </section>
  );
}

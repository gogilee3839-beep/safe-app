"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { CHAPTERS, MODULES, NCH } from "@/content/chapters";
import { assignedChapterSetForFuncs, functionNameById, recommendedChaptersForFuncs, resolveAssignedFuncIds } from "@/content/functions";
import { evaluateSafetySystemCoverage } from "@/domain/diagnostics";
import { orgPath } from "@/domain/org";
import { SIGNAL_LABELS, SIGNAL_TONES, TOOLN } from "@/domain/signal";
import { api } from "@/lib/api";
import { toast } from "@/stores/toast";
import { useWorkspace } from "@/stores/workspace";
import { PageHeader } from "@/components/layout/PageHeader";
import { Bar, Button, Card, ConfirmButton, Pill, Ring, SignalDot, Stat, StatGrid } from "@/components/ui";
import { OnboardingGuide } from "./OnboardingGuide";
import { QuickSetupCard } from "./QuickSetupCard";

export function Dashboard() {
  const { loaded, chapters, meta, current, signalSummary, diagnostics, load, bumpEpoch } = useWorkspace();
  const [chapterScope, setChapterScope] = useState<"all" | "core" | null>(null);
  const [demoBusy, setDemoBusy] = useState(false);
  useEffect(() => {
    if (loaded) void load();
  }, [loaded, load]);
  const runDemo = async () => {
    setDemoBusy(true);
    try {
      const r = await api<{ org: string }>("/api/demo", { method: "POST" });
      bumpEpoch();
      await load();
      toast(`시연용 샘플 관서(${r.org}) 데이터를 채웠습니다`);
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setDemoBusy(false);
    }
  };
  const ready = chapters.filter((c) => c.ready);
  const started = ready.filter((c) => c.progress > 0).length;
  const done = ready.filter((c) => c.progress >= 0.999).length;
  const avg = ready.length ? Math.round((ready.reduce((a, c) => a + c.progress, 0) / ready.length) * 100) : 0;
  const learnedN = chapters.filter((c) => c.learned).length;

  const next: { href: string; text: string; tag: string; extra?: { href: string; label: string }[] }[] = [];
  if (signalSummary?.urgent.length) {
    for (const u of signalSummary.urgent.slice(0, 3)) {
      next.push({
        href: `/signal#fmf-${u.funcId}`,
        tag: "긴급",
        text: `${u.funcName} › ${u.name}을(를) 바로 손봐야 합니다.`,
        extra: u.chapters.map((c) => ({ href: `/chapters/${c}`, label: `${TOOLN[String(c)] ?? `${c}장`}(${c}장)` })),
      });
    }
  }
  if (!meta?.org) next.push({ href: "/settings", tag: "설정", text: "기관명·소속 정보를 먼저 입력하세요. 결과 문서 머리에 들어갑니다." });
  if (signalSummary && signalSummary.set === 0) {
    next.push({ href: "/signal", tag: "빠른점검", text: "현장 위험 빠른 점검에서 우리 업무 상태를 1분 만에 체크해 보세요." });
  }
  const notStarted = ready.find((c) => c.progress === 0);
  if (notStarted) next.push({ href: `/chapters/${notStarted.no}`, tag: `${notStarted.no}장`, text: `${CHAPTERS[notStarted.no - 1].tool} 도구를 아직 시작하지 않았습니다.` });
  const inProgress = ready.filter((c) => c.progress > 0 && c.progress < 0.999).sort((a, b) => b.progress - a.progress)[0];
  if (inProgress) next.push({ href: `/chapters/${inProgress.no}`, tag: `${inProgress.no}장`, text: `진행 중(${Math.round(inProgress.progress * 100)}%) — 이어서 채워 보세요.` });
  const notLearned = chapters.find((c) => !c.learned);
  if (notLearned) next.push({ href: `/chapters/${notLearned.no}?tab=learn`, tag: `${notLearned.no}장`, text: "학습 탭을 읽고 복습 문제를 풀어 보세요." });

  const assignedIds = resolveAssignedFuncIds(meta);
  const assignedLabels = assignedIds.map((id) => functionNameById(id)).filter(Boolean);
  const recChapters = recommendedChaptersForFuncs(assignedIds);
  const coreChapters = assignedChapterSetForFuncs(assignedIds);
  const coreSet = new Set(coreChapters);
  const activeScope = coreSet.size > 0 ? (chapterScope ?? "core") : "all";
  const coreReady = ready.filter((c) => coreSet.has(c.no));
  const coreAvg = coreReady.length ? Math.round((coreReady.reduce((a, c) => a + c.progress, 0) / coreReady.length) * 100) : 0;
  const sysCoverage = evaluateSafetySystemCoverage(chapters);
  const sysOverall = sysCoverage.length
    ? Math.round(sysCoverage.reduce((a, x) => a + x.avgProgress, 0) / sysCoverage.length)
    : 0;
  const sysGood = sysCoverage.filter((x) => x.tone === "ok").length;
  const sysWorking = sysCoverage.filter((x) => x.tone === "warn").length;
  const isEmpty = started === 0 && (signalSummary?.set ?? 0) === 0;
  const isConfigured = Boolean(meta?.sido || meta?.org.trim());
  const fnDisplay = assignedLabels.length ? assignedLabels.join(" · ") : meta?.fn || "";
  const place = [meta ? orgPath(meta) : "", meta?.dept, meta?.lv, fnDisplay].filter(Boolean).join(" · ");

  return (
    <>
      <PageHeader
        eyebrow="대시보드"
        title={`${meta?.org || "우리 관서"} 안전문화 학습·진단 현황`}
        lead={
          <>
            {place || "소속 정보 미입력"} · 담당자 {current?.name} {meta?.date ? `· ${meta.date}` : ""}
          </>
        }
        aside={
          isEmpty ? (
            <Button variant="ghost" size="sm" disabled={demoBusy} onClick={runDemo}>
              {demoBusy ? "불러오는 중…" : "샘플 관서로 1초 체험"}
            </Button>
          ) : (
            <ConfirmButton size="sm" confirmLabel="현재 입력을 샘플로 덮어쓰기" onConfirm={runDemo}>
              샘플 관서 체험
            </ConfirmButton>
          )
        }
      />
      <div className="space-y-6">
        <QuickSetupCard />
        <OnboardingGuide isBeginner={isConfigured && started === 0 && (signalSummary?.set ?? 0) === 0} />
        <StatGrid>
          <Stat
            label={coreSet.size > 0 ? "도구 진행 (16장 평균)" : "도구 진행(16장 평균)"}
            value={`${avg}%`}
            sub={
              coreSet.size > 0
                ? `내 핵심 ${coreReady.length}장 평균 ${coreAvg}% · 완료 ${done}/${ready.length}장`
                : `시작 ${started}장 · 완료 ${done}장 / ${ready.length}장`
            }
          />
          <Stat label="학습 완료" value={`${learnedN}/${NCH}장`} sub={learnedN === NCH ? "모두 마침" : "장 화면의 학습 탭"} tone={learnedN === NCH ? "ok" : undefined} />
          <Stat
            label="현장 위험 점검"
            value={signalSummary ? `${signalSummary.set}/${signalSummary.total}` : "-"}
            sub={signalSummary ? (signalSummary.unset ? `미점검 ${signalSummary.unset}개` : "모두 점검") : "업무별 1분 점검"}
          />
          <Stat
            label={
              <span className="inline-flex items-center gap-1.5">
                <SignalDot st={2} />
                바로 손봐야 함
              </span>
            }
            value={signalSummary ? `${signalSummary.counts[2]}개` : "-"}
            sub={
              diagnostics?.followupHealth.discoveredCount
                ? `발굴 ${diagnostics.followupHealth.discoveredCount}건 중 환류 ${diagnostics.followupHealth.followupRate}%`
                : signalSummary?.counts[2]
                  ? "현장 점검 확인 필요"
                  : "없음"
            }
            tone={signalSummary?.counts[2] ? "bad" : undefined}
          />
        </StatGrid>

        <Card
          title="안전보건관리체계 7대 요소 현황"
          desc="「중대재해처벌법 시행령」 제4조 기준 1~16장 점검 진행률을 한눈에 보여줍니다."
          actions={
            <Link href="/summary" className="text-[13px] font-semibold text-accent hover:underline">
              매핑 보고서 보기 →
            </Link>
          }
        >
          <div className="flex flex-col gap-5 lg:flex-row lg:items-center">
            <div className="flex shrink-0 items-center gap-3.5 rounded-xl bg-surface-2 px-4 py-3">
              <Ring value={sysOverall / 100} size={60} />
              <div className="text-[13px]">
                <p className="font-bold text-ink">체계 종합 {sysOverall}%</p>
                <p className="mt-0.5 text-[12px] text-mut">
                  양호 <b className="text-ok">{sysGood}</b> · 진행 <b className="text-warn">{sysWorking}</b> · 미점검{" "}
                  <b>{sysCoverage.length - sysGood - sysWorking}</b>
                </p>
              </div>
            </div>
            <div className="grid min-w-0 flex-1 gap-x-5 gap-y-2.5 sm:grid-cols-2">
              {sysCoverage.map((el) => (
                <div key={el.id} className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-[12px]">
                    <span className="truncate font-semibold text-ink">{el.title}</span>
                    <span className="flex shrink-0 items-center gap-1.5">
                      <span className="tabular-nums text-mut">{el.avgProgress}%</span>
                      {el.chapters.map((ch) => (
                        <Link
                          key={ch}
                          href={`/chapters/${ch}`}
                          className="rounded bg-surface-2 px-1.5 py-0.5 text-[11px] font-medium text-accent hover:bg-accent-soft"
                        >
                          {ch}장
                        </Link>
                      ))}
                    </span>
                  </div>
                  <Bar pct={el.avgProgress} tone={el.tone === "mut" ? "accent" : el.tone} />
                </div>
              ))}
            </div>
          </div>
        </Card>

        <Card
          title="관서 우선 조치 TOP 5 (교차 진단)"
          desc="현장 위험 빠른 점검과 2·5·6·8·9·10·11·14장 입력을 교차 분석해 시급한 개선 과제를 자동 도출합니다."
          actions={
            <div className="flex flex-wrap items-center gap-2 text-[13px]">
              {diagnostics && (
                <span className="text-mut">
                  진단 소스 {diagnostics.checkedSources}/{diagnostics.totalSources}
                </span>
              )}
              <Link href="/summary" className="font-semibold text-accent hover:underline">
                인쇄용 보고서 →
              </Link>
            </div>
          }
        >
          {diagnostics && (
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line bg-surface-2 px-3 py-2 text-[12px]">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold text-ink">위험 발굴 · 개선 환류</span>
                <Pill tone={diagnostics.followupHealth.tone}>{diagnostics.followupHealth.statusLabel}</Pill>
                <span className="text-ink">
                  {diagnostics.followupHealth.discoveredCount > 0
                    ? `발굴 위험 ${diagnostics.followupHealth.discoveredCount}건 중 ${diagnostics.followupHealth.documentedCount}건 조치·이관 (${diagnostics.followupHealth.followupRate}%)`
                    : "발굴된 주의·긴급 항목 없음"}
                </span>
                <span className="text-mut">· 6·10·12장 관리 항목 {diagnostics.followupHealth.linkedToolItems}건</span>
              </div>
              <span className="text-[11px] text-mut">위험을 솔직히 찾아 개선으로 연결할수록 높은 점수입니다</span>
            </div>
          )}
          {diagnostics?.top5.length ? (
            <ol className="space-y-2.5">
              {diagnostics.top5.map((f, idx) => (
                <li
                  key={f.id}
                  className="flex flex-col gap-2 rounded-lg border border-line bg-surface-2 p-3 sm:flex-row sm:items-start sm:justify-between"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-ink text-[11px] font-bold text-surface">
                        {idx + 1}
                      </span>
                      <Pill tone={f.severity}>{f.severity === "bad" ? "긴급" : "주의"}</Pill>
                      <Pill>{f.source}</Pill>
                      <span className="text-[14px] font-semibold text-ink">{f.title}</span>
                    </div>
                    <p className="text-[13px] text-mut">
                      <b className="text-ink">현황:</b> {f.detail}
                    </p>
                    <p className="text-[13px] text-ink">
                      <b className="text-accent">권고:</b> {f.action}
                    </p>
                  </div>
                  <Link
                    href={f.href}
                    className="shrink-0 self-start rounded-md border border-line bg-surface px-2.5 py-1 text-[12px] font-semibold text-accent transition hover:border-accent hover:bg-accent-soft"
                  >
                    이동 →
                  </Link>
                </li>
              ))}
            </ol>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3 text-[14px] text-mut">
              <p>
                현재 감지된 긴급·우선 조치 항목이 없습니다. 현장 위험 빠른 점검이나 장별 진단(5·9·10장 등)을 입력하면 교차 분석 결과가
                자동으로 표시됩니다.
              </p>
              <div className="flex gap-2">
                <Link href="/signal" className="rounded-md border border-line bg-surface-2 px-2.5 py-1 text-[12px] font-semibold text-accent hover:border-accent">
                  현장 위험 점검 →
                </Link>
                <Link href="/chapters/10" className="rounded-md border border-line bg-surface-2 px-2.5 py-1 text-[12px] font-semibold text-accent hover:border-accent">
                  10장 위험 지도 →
                </Link>
              </div>
            </div>
          )}
        </Card>

        <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
          <div className="space-y-6">
            {coreSet.size > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-surface px-4 py-2.5">
                <span className="text-[13px] font-medium text-ink">
                  담당 관·국 핵심 장 <b className="text-accent">{coreSet.size}개</b> (평균 진행률 {coreAvg}%)
                </span>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setChapterScope("all")}
                    className={`rounded-lg border px-2.5 py-1 text-[12px] font-semibold transition ${
                      activeScope === "all"
                        ? "border-accent bg-accent text-accent-ink"
                        : "border-line bg-surface-2 text-ink hover:border-accent"
                    }`}
                  >
                    전체 16장 보기
                  </button>
                  <button
                    type="button"
                    onClick={() => setChapterScope("core")}
                    className={`rounded-lg border px-2.5 py-1 text-[12px] font-semibold transition ${
                      activeScope === "core"
                        ? "border-accent bg-accent text-accent-ink"
                        : "border-line bg-surface-2 text-ink hover:border-accent"
                    }`}
                  >
                    내 기능 핵심 장만 보기 ({coreSet.size}장)
                  </button>
                </div>
              </div>
            )}
            {MODULES.map((m) => {
              const modChapters = activeScope === "core" ? m.chapters.filter((no) => coreSet.has(no)) : m.chapters;
              if (!modChapters.length) return null;
              return (
                <Card key={m.name} title={m.name}>
                  <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                    {modChapters.map((no) => {
                      const c = chapters.find((x) => x.no === no);
                      const info = CHAPTERS[no - 1];
                      const isCore = coreSet.has(no);
                      return (
                        <Link
                          key={no}
                          href={`/chapters/${no}`}
                          className="group flex flex-col gap-2 rounded-lg border border-line bg-surface-2 p-3 transition hover:border-accent hover:bg-accent-soft"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="text-[12px] font-semibold text-mut">{no}장</span>
                            <span className="flex flex-wrap justify-end gap-1">
                              {isCore && (
                                <span className="rounded-full bg-accent-soft px-2 py-0.5 text-[11px] font-semibold text-accent">
                                  핵심
                                </span>
                              )}
                              {c?.learned && <Pill tone="ok">학습 완료</Pill>}
                              {!c?.ready && <Pill>준비 중</Pill>}
                            </span>
                          </div>
                          <span className="text-[15px] font-semibold leading-snug text-ink group-hover:text-accent">{info.title}</span>
                          <span className="text-[12px] text-mut">{info.tool}</span>
                          {c?.ready && (
                            <span className="mt-auto flex items-center gap-2">
                              <Bar pct={c.progress * 100} />
                              <span className="w-9 text-right text-[12px] tabular-nums text-mut">{Math.round(c.progress * 100)}%</span>
                            </span>
                          )}
                        </Link>
                      );
                    })}
                  </div>
                </Card>
              );
            })}
          </div>
          <div className="space-y-6">
            <Card title="다음에 할 일">
              {next.length ? (
                <ol className="space-y-3">
                  {next.map((n, i) => (
                    <li key={i} className="flex gap-3 text-[14px]">
                      <Link href={n.href} className="h-fit shrink-0 rounded-md bg-accent-soft px-2 py-0.5 text-[12px] font-semibold text-accent hover:underline">
                        {n.tag}
                      </Link>
                      <div className="space-y-1">
                        <span className="text-ink">{n.text}</span>
                        {n.extra && n.extra.length > 0 && (
                          <div className="flex flex-wrap gap-1">
                            {n.extra.map((x) => (
                              <Link key={x.href} href={x.href} className="rounded border border-line bg-surface-2 px-1.5 py-0.5 text-[11px] text-mut hover:border-accent hover:text-accent">
                                {x.label}
                              </Link>
                            ))}
                          </div>
                        )}
                      </div>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="text-[14px] text-mut">모든 도구를 시작하고 학습을 마쳤습니다. 종합 결과를 복사해 공유해 보세요.</p>
              )}
            </Card>

            {signalSummary && (
              <Card
                title="현장 위험 빠른 점검"
                actions={
                  <Link href="/signal" className="text-[13px] font-semibold text-accent hover:underline">
                    점검 열기 →
                  </Link>
                }
              >
                <div className="flex flex-wrap gap-1.5">
                  {([0, 1, 2] as const).map((i) => (
                    <Pill key={i} tone={SIGNAL_TONES[i]}>
                      <span className="inline-flex items-center gap-1.5">
                        <SignalDot st={i} />
                        {SIGNAL_LABELS[i]} {signalSummary.counts[i]}
                      </span>
                    </Pill>
                  ))}
                  <Pill tone="mut">미입력 {signalSummary.unset}</Pill>
                </div>
                {recChapters.length > 0 && (
                  <div className="mt-3 border-t border-line pt-3">
                    <p className="mb-1.5 text-[12px] font-semibold text-mut">내 담당 관·국 추천 장</p>
                    <div className="flex flex-wrap gap-1.5">
                      {recChapters.map((ch) => (
                        <Link
                          key={ch}
                          href={`/chapters/${ch}`}
                          className="rounded border border-line bg-surface-2 px-2 py-1 text-[12px] font-medium text-ink hover:border-accent hover:text-accent"
                        >
                          {ch}장 {TOOLN[String(ch)]}
                        </Link>
                      ))}
                    </div>
                  </div>
                )}
                <div className="mt-3 flex flex-wrap gap-2 text-[13px]">
                  <Link href="/aggregate" className="text-accent hover:underline">
                    취합·비교
                  </Link>
                  <span className="text-mut">·</span>
                  <Link href="/summary" className="text-accent hover:underline">
                    종합·저장
                  </Link>
                </div>
              </Card>
            )}

            <Card title="이용 안내" className="text-[13px]">
              <ul className="list-disc space-y-1.5 pl-4 text-mut">
                <li>경찰 관서의 안전문화 학습과 자체 점검을 돕는 참고 도구입니다. 개인·부서 평가나 징계의 근거로 쓰지 마세요.</li>
                <li>작전·경비 계획, 국가중요시설 정보, 비공개 문서, 개인을 알아볼 수 있는 정보는 입력하지 마세요.</li>
                <li>입력은 이 서버의 담당자별 공간에 저장됩니다.</li>
              </ul>
            </Card>
          </div>
        </div>
      </div>
    </>
  );
}

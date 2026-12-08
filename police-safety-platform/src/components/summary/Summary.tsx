"use client";
import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CHAPTER_NOS, CHAPTERS, NCH } from "@/content/chapters";
import { assignedChapterSetForFuncs, functionNameById, resolveAssignedFuncIds } from "@/content/functions";
import { formatManualText, getManual } from "@/content/learn";
import type { SafetySystemElementStatus, WorkspaceDiagnostics } from "@/domain/diagnostics";
import { buildOfficialBriefText, deriveNextActions } from "@/domain/official-report";
import { orgPath } from "@/domain/org";
import { SIGNAL_LABELS, SIGNAL_TONES, type SignalSummary } from "@/domain/signal";
import type { OrgMeta } from "@/domain/workspace";
import { api } from "@/lib/api";
import { copyText, toast } from "@/stores/toast";
import { useWorkspace } from "@/stores/workspace";
import { PageHeader } from "@/components/layout/PageHeader";
import { Accordion, Button, Card, ConfirmButton, CopyButton, Field, Output, Pill, SignalDot, cx } from "@/components/ui";

interface SummaryChapterEntry {
  no: number;
  title: string;
  progress: number;
  learned: boolean;
  text: string;
}

interface SummaryApiData {
  text: string;
  diagnostics: WorkspaceDiagnostics;
  safetySystemCoverage?: SafetySystemElementStatus[];
  meta: OrgMeta;
  profileName: string;
  learnedN: number;
  chapters: SummaryChapterEntry[];
  signalSummary: SignalSummary;
  signalText: string;
}

function Md({ t }: { t: string }) {
  const parts = t.split(/\*\*(.+?)\*\*/g);
  return (
    <>
      {parts.map((p, i) => (i % 2 ? <b key={i}>{p}</b> : <Fragment key={i}>{p}</Fragment>))}
    </>
  );
}

export function Summary() {
  const [summaryData, setSummaryData] = useState<SummaryApiData | null>(null);
  const [backupText, setBackupText] = useState("");
  const [busy, setBusy] = useState(false);
  const [reportMode, setReportMode] = useState<"onepage" | "full">("onepage");
  const [textTab, setTextTab] = useState<"official" | "full">("official");
  const fileRef = useRef<HTMLInputElement>(null);

  const { chapters, epoch, current, meta, signalSummary, diagnostics, load, bumpEpoch } = useWorkspace();

  const loadSummary = useCallback(() => {
    api<SummaryApiData>("/api/summary")
      .then((r) => setSummaryData(r))
      .catch(() => {});
  }, []);

  useEffect(() => {
    loadSummary();
  }, [epoch, loadSummary]);

  const text = summaryData?.text ?? "";

  const ready = chapters.filter((c) => c.ready).map((c) => `${c.no}장`);

  const manuals = useMemo(
    () =>
      CHAPTER_NOS.map((no) => ({
        no,
        title: CHAPTERS[no - 1]?.title ?? "",
        manual: getManual(no),
      })).filter((x) => x.manual !== null),
    [],
  );

  const allManualsText = useMemo(
    () => manuals.map((x) => formatManualText(x.no, x.title, x.manual!)).join("\n\n────────────────────────\n\n"),
    [manuals],
  );

  const exportBackup = async (download = false) => {
    setBusy(true);
    try {
      const r = await api<{ json: string }>("/api/backup");
      setBackupText(r.json);
      if (download) {
        const blob = new Blob([r.json], { type: "application/json;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        const stamp = new Date().toISOString().slice(0, 10);
        a.href = url;
        a.download = `police-safety-backup-${current?.name || "profile"}-${stamp}.json`;
        a.click();
        URL.revokeObjectURL(url);
        toast("백업 JSON 파일을 저장했습니다");
      } else {
        await copyText(r.json);
      }
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const importRaw = async (raw: string) => {
    if (!raw.trim()) return toast("백업 문자열을 먼저 붙여 넣으세요");
    setBusy(true);
    try {
      const r = await api<{ source: "app-v1" | "legacy-html"; chapterCount: number }>("/api/backup", {
        method: "POST",
        json: { payload: raw },
      });
      bumpEpoch();
      await load();
      loadSummary();
      toast(
        r.source === "legacy-html"
          ? `원본 HTML 백업을 불러왔습니다 (${r.chapterCount}개 장 반영)`
          : `백업을 불러왔습니다 (${r.chapterCount}개 장 반영)`,
      );
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const importFromFile = async (files: FileList | null) => {
    const f = files?.[0];
    if (!f) return;
    try {
      const raw = await f.text();
      setBackupText(raw);
      await importRaw(raw);
    } catch {
      toast("파일을 읽지 못했습니다");
    } finally {
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const importLegacyLocal = async () => {
    let raw: string | null = null;
    try {
      raw = localStorage.getItem("sdx14-v1");
    } catch {
      raw = null;
    }
    if (!raw) {
      toast("이 브라우저에 과제본(sdx14-v1) 입력이 없습니다. 백업 문자열을 아래 칸에 붙여 넣어 불러오세요");
      return;
    }
    setBackupText(raw);
    await importRaw(raw);
  };

  const resetAll = async () => {
    setBusy(true);
    try {
      await api("/api/backup", { method: "DELETE" });
      setBackupText("");
      bumpEpoch();
      await load();
      loadSummary();
      toast("현재 담당자의 모든 입력을 지웠습니다");
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const reportMeta = summaryData?.meta ?? meta;
  const reportDiag = summaryData?.diagnostics ?? diagnostics;
  const reportSys = useMemo(() => summaryData?.safetySystemCoverage ?? [], [summaryData?.safetySystemCoverage]);
  const reportSig = summaryData?.signalSummary ?? signalSummary;
  const reportChapters = useMemo(() => summaryData?.chapters ?? [], [summaryData?.chapters]);
  const startedChapters = useMemo(() => reportChapters.filter((c) => c.progress > 0), [reportChapters]);
  const readyCount = chapters.filter((c) => c.ready).length || reportChapters.length;
  const avgPct = readyCount
    ? Math.round((chapters.filter((c) => c.ready).reduce((a, c) => a + c.progress, 0) / readyCount) * 100)
    : 0;
  const learnedCount = summaryData?.learnedN ?? chapters.filter((c) => c.learned).length;
  const assignedIds = useMemo(() => resolveAssignedFuncIds(reportMeta), [reportMeta]);
  const fnDisplay = useMemo(() => {
    const labels = assignedIds.map((id) => functionNameById(id)).filter(Boolean);
    return labels.length ? labels.join(", ") : reportMeta?.fn || "미입력";
  }, [assignedIds, reportMeta]);
  const coreSet = useMemo(() => new Set(assignedChapterSetForFuncs(assignedIds)), [assignedIds]);
  const coreReady = chapters.filter((c) => c.ready && coreSet.has(c.no));
  const coreAvgPct = coreReady.length
    ? Math.round((coreReady.reduce((a, c) => a + c.progress, 0) / coreReady.length) * 100)
    : null;

  const officialInput = useMemo(
    () => ({
      meta: reportMeta,
      profileName: summaryData?.profileName || current?.name,
      avgPct,
      coreAvgPct,
      coreCount: coreReady.length,
      learnedCount,
      totalChapters: NCH,
      diagnostics: reportDiag,
      signalSummary: reportSig,
      safetySystemCoverage: reportSys,
      startedChapters,
    }),
    [avgPct, coreAvgPct, coreReady.length, current?.name, learnedCount, reportDiag, reportMeta, reportSig, reportSys, startedChapters, summaryData?.profileName],
  );
  const officialBriefText = useMemo(() => buildOfficialBriefText(officialInput), [officialInput]);
  const nextActions = useMemo(() => deriveNextActions(officialInput), [officialInput]);

  return (
    <>
      <div className="print:hidden">
        <PageHeader
          eyebrow="종합"
          title="종합 결과와 저장"
          lead={`만든 장(${ready.join(", ")})의 해석과 현장 위험 점검 요약을 한 문서로 모았습니다.`}
          aside={
            <div className="flex flex-wrap items-center gap-2">
              <CopyButton text={officialBriefText} label="공문 개조식 복사" variant="ghost" />
              <Button onClick={() => window.print()}>
                {reportMode === "onepage" ? "1장 보고서 인쇄 / PDF" : "전체 보고서 인쇄 / PDF"}
              </Button>
            </div>
          }
        />
      </div>

      {/* 관서 안전진단 종합 보고서 (화면 미리보기 + 인쇄용 공문 레이아웃) */}
      <section className="mb-6 rounded-xl border border-line bg-surface p-5 shadow-sm print:mb-0 print:rounded-none print:border-0 print:p-0 print:shadow-none">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line bg-surface-2 px-3 py-2 print:hidden">
          <div role="group" aria-label="보고서 출력 형식" className="inline-flex overflow-hidden rounded-lg border border-line bg-surface">
            <button
              type="button"
              aria-pressed={reportMode === "onepage"}
              onClick={() => setReportMode("onepage")}
              className={cx(
                "border-r border-line px-3 py-1.5 text-[12px] font-semibold transition",
                reportMode === "onepage" ? "bg-accent text-accent-ink" : "text-ink hover:bg-accent-soft",
              )}
            >
              A4 1장 요약 (보고·결재용)
            </button>
            <button
              type="button"
              aria-pressed={reportMode === "full"}
              onClick={() => setReportMode("full")}
              className={cx(
                "px-3 py-1.5 text-[12px] font-semibold transition",
                reportMode === "full" ? "bg-accent text-accent-ink" : "text-ink hover:bg-accent-soft",
              )}
            >
              전체 상세 보고서 (장별 전문 포함)
            </button>
          </div>
          <span className="text-[12px] text-mut">
            빠른 점검과 핵심 2~3장만 채워도 과장·서장 보고용 1장 요약서가 자동 완성됩니다.
          </span>
        </div>

        <div className="border-b-2 border-ink pb-3 print-avoid-break">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="text-[12px] font-semibold text-accent">내부 학습·자체 점검 교차 진단 보고서</p>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-[20px] font-bold text-ink">경찰 관서 안전문화 진단 종합 보고서</h2>
                {reportMode === "onepage" && (
                  <span className="rounded-full bg-accent-soft px-2.5 py-0.5 text-[11px] font-semibold text-accent">
                    보고·결재용 1장 요약
                  </span>
                )}
              </div>
            </div>
            <p className="text-[12px] text-mut">
              작성일: {reportMeta?.date || "-"} · 담당자: {summaryData?.profileName || current?.name || "-"}
            </p>
          </div>
          <table className="mt-3 w-full border-collapse text-[12px]">
            <tbody>
              <tr className="border border-line">
                <th className="w-24 bg-surface-2 px-2.5 py-1.5 text-left font-semibold text-ink">관서명</th>
                <td className="px-2.5 py-1.5 text-ink">{reportMeta?.org || "미입력"}</td>
                <th className="w-24 bg-surface-2 px-2.5 py-1.5 text-left font-semibold text-ink">소속 경로</th>
                <td className="px-2.5 py-1.5 text-ink">{reportMeta ? orgPath(reportMeta) || "미입력" : "미입력"}</td>
              </tr>
              <tr className="border border-line">
                <th className="bg-surface-2 px-2.5 py-1.5 text-left font-semibold text-ink">부서·단계</th>
                <td className="px-2.5 py-1.5 text-ink">
                  {[reportMeta?.dept, reportMeta?.lv].filter(Boolean).join(" / ") || "미입력"}
                </td>
                <th className="bg-surface-2 px-2.5 py-1.5 text-left font-semibold text-ink">담당 기능</th>
                <td className="px-2.5 py-1.5 text-ink">{fnDisplay}</td>
              </tr>
              <tr className="border border-line">
                <th className="bg-surface-2 px-2.5 py-1.5 text-left font-semibold text-ink">작성자</th>
                <td colSpan={3} className="px-2.5 py-1.5 text-ink">
                  {reportMeta?.who || "미입력"}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className={cx("grid grid-cols-2 gap-2.5 sm:grid-cols-4 print-avoid-break", reportMode === "onepage" ? "mt-3" : "mt-4")}>
          <div className="rounded-lg border border-line bg-surface-2 px-3 py-2">
            {coreAvgPct !== null ? (
              <>
                <p className="text-[11px] font-medium text-mut">담당 핵심 장 ({coreReady.length}장)</p>
                <p className="text-[18px] font-bold tabular-nums text-ink">
                  {coreAvgPct}%
                  <span className="ml-1.5 text-[11px] font-normal text-mut">(전체 {avgPct}%)</span>
                </p>
              </>
            ) : (
              <>
                <p className="text-[11px] font-medium text-mut">도구 평균 진행률</p>
                <p className="text-[18px] font-bold tabular-nums text-ink">{avgPct}%</p>
              </>
            )}
          </div>
          <div className="rounded-lg border border-line bg-surface-2 px-3 py-2">
            <p className="text-[11px] font-medium text-mut">학습 완료</p>
            <p className="text-[18px] font-bold tabular-nums text-ink">
              {learnedCount}/{NCH}장
            </p>
          </div>
          <div className="rounded-lg border border-line bg-surface-2 px-3 py-2">
            <p className="text-[11px] font-medium text-mut">현장 위험 점검</p>
            <p className="text-[18px] font-bold tabular-nums text-ink">
              {reportSig ? `${reportSig.set}/${reportSig.total}` : "-"}
            </p>
          </div>
          <div className="rounded-lg border border-line bg-surface-2 px-3 py-2">
            <p className="flex items-center gap-1.5 text-[11px] font-medium text-mut">
              <SignalDot st={2} />
              긴급 업무
            </p>
            <p className="text-[18px] font-bold tabular-nums text-bad">
              {reportSig ? `${reportSig.counts[2]}건` : "-"}
            </p>
          </div>
        </div>

        <div className={cx("space-y-2 print-avoid-break", reportMode === "onepage" ? "mt-3.5" : "mt-5")}>
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-[15px] font-bold text-ink">1. 관서 우선 조치 TOP 5 (교차 진단)</h3>
            {reportDiag && (
              <span className="text-[11px] text-mut">
                진단 소스 {reportDiag.checkedSources}/{reportDiag.totalSources} · 총 {reportDiag.allCount}건 감지
              </span>
            )}
          </div>
          {reportDiag?.top5.length ? (
            <table className="w-full border-collapse text-[12px]">
              <thead>
                <tr className="border border-line bg-surface-2 text-left text-ink">
                  <th className={cx("w-10 px-2 text-center", reportMode === "onepage" ? "py-1" : "py-1.5")}>순위</th>
                  <th className={cx("w-24 px-2", reportMode === "onepage" ? "py-1" : "py-1.5")}>등급·출처</th>
                  <th className={cx("px-2", reportMode === "onepage" ? "py-1" : "py-1.5")}>진단 항목 및 현황</th>
                  <th className={cx("px-2", reportMode === "onepage" ? "py-1" : "py-1.5")}>권고 조치</th>
                </tr>
              </thead>
              <tbody>
                {reportDiag.top5.map((f, i) => (
                  <tr key={f.id} className="border border-line align-top">
                    <td className={cx("px-2 text-center font-bold tabular-nums text-ink", reportMode === "onepage" ? "py-1" : "py-1.5")}>{i + 1}</td>
                    <td className={cx("px-2", reportMode === "onepage" ? "py-1" : "py-1.5")}>
                      <div className="flex flex-wrap gap-1">
                        <Pill tone={f.severity}>{f.severity === "bad" ? "긴급" : "주의"}</Pill>
                        <Pill>{f.source}</Pill>
                      </div>
                    </td>
                    <td className={cx("px-2", reportMode === "onepage" ? "py-1" : "py-1.5")}>
                      <p className="font-semibold text-ink">{f.title}</p>
                      <p className="text-mut">{f.detail}</p>
                    </td>
                    <td className={cx("px-2 text-ink", reportMode === "onepage" ? "py-1" : "py-1.5")}>{f.action}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="rounded-lg border border-line bg-surface-2 px-3 py-2 text-[12px] text-mut">
              감지된 우선 조치 항목이 없습니다.
            </p>
          )}
        </div>

        {reportSig && (
          <div className={cx("space-y-2 print-avoid-break", reportMode === "onepage" ? "mt-3.5" : "mt-5")}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-[15px] font-bold text-ink">2. 현장 위험 빠른 점검 및 개선 환류 현황</h3>
              {reportDiag && (
                <span className="text-[11px] text-mut">
                  발굴 {reportDiag.followupHealth.discoveredCount}건 · 조치/이관 {reportDiag.followupHealth.documentedCount}건 (환류율{" "}
                  {reportDiag.followupHealth.followupRate ?? 0}%) · 6·10·12장 연계 {reportDiag.followupHealth.linkedToolItems}건
                </span>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {([0, 1, 2] as const).map((i) => (
                <Pill key={i} tone={SIGNAL_TONES[i]}>
                  <span className="inline-flex items-center gap-1.5">
                    <SignalDot st={i} />
                    {SIGNAL_LABELS[i]} {reportSig.counts[i]}
                  </span>
                </Pill>
              ))}
              <Pill tone="mut">미입력 {reportSig.unset}</Pill>
              {reportDiag && <Pill tone={reportDiag.followupHealth.tone}>{reportDiag.followupHealth.statusLabel}</Pill>}
            </div>
            {reportSig.urgent.length > 0 && (
              <ul className="list-disc space-y-0.5 pl-5 text-[12px] text-ink">
                {(reportMode === "onepage" ? reportSig.urgent.slice(0, 5) : reportSig.urgent).map((u) => (
                  <li key={u.id}>
                    <b>
                      [{u.funcName}] {u.name}
                    </b>
                    {u.chapters.length > 0 ? ` — 관련 ${u.chapters.map((c) => `${c}장`).join("·")}` : ""}
                  </li>
                ))}
                {reportMode === "onepage" && reportSig.urgent.length > 5 && (
                  <li className="text-mut">외 긴급 업무 {reportSig.urgent.length - 5}건 (전체 보고서 참고)</li>
                )}
              </ul>
            )}
          </div>
        )}

        {reportSys.length > 0 && (
          <div className={cx("space-y-2 print-avoid-break", reportMode === "onepage" ? "mt-3.5" : "mt-5")}>
            <h3 className="text-[15px] font-bold text-ink">
              3. 안전보건관리체계 핵심 요소 매핑 (중대재해처벌법 시행령 제4조 기준)
            </h3>
            {reportMode === "onepage" ? (
              <div className="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-4">
                {reportSys.map((el) => (
                  <div key={el.id} className="flex items-center justify-between gap-2 rounded-lg border border-line bg-surface-2 px-2.5 py-1.5 text-[11px]">
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-ink">{el.title}</p>
                      <p className="text-mut tabular-nums">
                        {el.chapters.map((c) => `${c}장`).join("·")} · {el.avgProgress}%
                      </p>
                    </div>
                    <Pill tone={el.tone}>{el.statusLabel}</Pill>
                  </div>
                ))}
              </div>
            ) : (
              <table className="w-full border-collapse text-[12px]">
                <thead>
                  <tr className="border border-line bg-surface-2 text-left text-ink">
                    <th className="px-2 py-1.5">핵심 요소</th>
                    <th className="w-36 px-2 py-1.5">법령 근거</th>
                    <th className="w-28 px-2 py-1.5">연계 장</th>
                    <th className="w-20 px-2 py-1.5 text-right">진행률</th>
                    <th className="w-24 px-2 py-1.5 text-center">상태</th>
                  </tr>
                </thead>
                <tbody>
                  {reportSys.map((el) => (
                    <tr key={el.id} className="border border-line">
                      <td className="px-2 py-1.5 font-medium text-ink">{el.title}</td>
                      <td className="px-2 py-1.5 text-mut">{el.basis}</td>
                      <td className="px-2 py-1.5 text-mut">{el.chapters.map((c) => `${c}장`).join("·")}</td>
                      <td className="px-2 py-1.5 text-right tabular-nums text-ink">{el.avgProgress}%</td>
                      <td className="px-2 py-1.5 text-center">
                        <Pill tone={el.tone}>{el.statusLabel}</Pill>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        {reportMode === "onepage" ? (
          <div className="mt-3.5 space-y-2 print-avoid-break">
            <h3 className="text-[15px] font-bold text-ink">{reportSys.length > 0 ? "4." : "3."} 향후 조치 계획</h3>
            <ul className="list-disc space-y-1 pl-5 text-[12px] text-ink">
              {nextActions.map((act, idx) => (
                <li key={idx}>{act}</li>
              ))}
            </ul>
            <p className="rounded-lg border border-line bg-surface-2 px-3 py-1.5 text-[11px] text-mut">
              <b className="text-ink">작성 장:</b>{" "}
              {startedChapters.length > 0
                ? startedChapters.map((c) => `${c.no}장(${Math.round(c.progress * 100)}%)`).join(", ")
                : "아직 입력된 장 도구가 없습니다."}
            </p>
          </div>
        ) : (
          <div className="mt-5 space-y-2.5">
            <h3 className="text-[15px] font-bold text-ink">{reportSys.length > 0 ? "4." : "3."} 장별 진단 결과 요약</h3>
            {startedChapters.length > 0 ? (
              <div className="space-y-2.5">
                {startedChapters.map((c) => (
                  <div key={c.no} className="rounded-lg border border-line bg-surface-2 p-3 print-avoid-break">
                    <div className="mb-1 flex items-center justify-between gap-2 border-b border-line pb-1 text-[13px] font-semibold text-ink">
                      <span>
                        {c.no}장 {c.title}
                      </span>
                      <span className="text-[11px] tabular-nums text-mut">
                        진행률 {Math.round(c.progress * 100)}%{c.learned ? " · 학습 완료" : ""}
                      </span>
                    </div>
                    <pre className="whitespace-pre-wrap font-sans text-[12px] leading-relaxed text-ink">{c.text}</pre>
                  </div>
                ))}
              </div>
            ) : (
              <p className="rounded-lg border border-line bg-surface-2 px-3 py-2 text-[12px] text-mut">
                아직 입력이 시작된 장 도구가 없습니다. 장별 도구를 작성하면 이곳에 진단 요약이 함께 표시됩니다.
              </p>
            )}
          </div>
        )}

        <p className="mt-4 border-t border-line pt-2 text-[11px] text-mut">
          ※ 본 보고서는 경찰 관서 안전문화 학습과 자체 점검을 돕기 위한 참고 자료이며, 법정 위험성평가나 개인·부서 평가의 근거로 사용하지 않습니다. 해석 기준값은 관서·부서에서 조정 가능한 기본 기준입니다.
        </p>
      </section>

      <div className="space-y-6 print:hidden">
        <Card title="이용 안내 (내부 학습용 시범판)">
          <ul className="list-disc space-y-1.5 pl-5 text-[14px] text-mut">
            <li>
              <b className="text-ink">용도</b>: 경찰 관서의 안전문화 학습과 자체 점검을 돕는 참고 도구입니다. 개인·부서 평가나 징계의 근거로 쓰지 말고, 법정 위험성평가·안전보건 점검을 대체하지 않습니다.
            </li>
            <li>
              <b className="text-ink">보안</b>: 작전·경비 계획, 국가중요시설 정보, 비공개 문서 내용은 입력하지 마세요. 결과를 밖으로 보내기 전에 보안 담당과 확인하세요.
            </li>
            <li>
              <b className="text-ink">개인정보</b>: 이름·연락처 등 개인을 알아볼 수 있는 정보와 실명 사례는 입력하지 마세요. 설문 결과는 응답자가 5명 이상일 때만 공유하세요.
            </li>
            <li>
              <b className="text-ink">AI 도구</b>: 프롬프트나 결과를 외부 AI에 붙여 넣기 전에 기관의 AI 활용·보안 규정을 확인하세요.
            </li>
            <li>
              <b className="text-ink">저장</b>: 입력은 이 서버의 담당자별 공간에 저장됩니다. 아래 백업 문자열·JSON 파일로 따로 보관할 수 있습니다.
            </li>
            <li>
              <b className="text-ink">근거</b>: Roughton, J., Crutchfield, N., &amp; Waite, M. (2019). <i>Safety Culture: An Innovative Leadership Approach</i> (2nd ed.). 학습 탭의 경찰 사례는 공개 자료(출처 표기)를 바탕으로 합니다.
            </li>
          </ul>
        </Card>

        <Card
          title="사용 설명서 전체"
          desc={`1~${CHAPTER_NOS.length}장 사용법을 장마다 펼쳐 볼 수 있습니다. 한 번에 복사해 인쇄물·배포용 문서로 쓰세요.`}
          actions={<CopyButton text={allManualsText} label="설명서 전체 복사" variant="ghost" />}
        >
          <div className="space-y-2">
            {manuals.map(({ no, title, manual }) => (
              <Accordion key={no} title={`${no}장 ${title}`}>
                <div className="space-y-3 text-[13px]">
                  <div>
                    <p className="font-semibold text-ink">1. 이 도구는 무엇인가요?</p>
                    <p className="mt-0.5 text-mut">
                      <Md t={manual!.what} />
                    </p>
                  </div>
                  <div>
                    <p className="font-semibold text-ink">2. 언제 쓰나요?</p>
                    <ul className="mt-0.5 list-disc space-y-0.5 pl-5 text-mut">
                      {manual!.when.map((x, i) => (
                        <li key={i}>
                          <Md t={x} />
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <p className="font-semibold text-ink">3. 이렇게 써요</p>
                    <ol className="mt-0.5 list-decimal space-y-0.5 pl-5 text-mut">
                      {manual!.steps.map((x, i) => (
                        <li key={i}>
                          <Md t={x} />
                        </li>
                      ))}
                    </ol>
                  </div>
                  <div>
                    <p className="font-semibold text-ink">4. 결과 읽는 법</p>
                    <ul className="mt-0.5 list-disc space-y-0.5 pl-5 text-mut">
                      {manual!.reading.map(([a, b], i) => (
                        <li key={i}>
                          <b className="text-ink">
                            <Md t={a} />
                          </b>
                          : <Md t={b} />
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <p className="font-semibold text-ink">5. 자주 하는 실수와 꿀팁</p>
                    <ul className="mt-0.5 list-disc space-y-0.5 pl-5 text-mut">
                      {manual!.tips.map((x, i) => (
                        <li key={i}>
                          <Md t={x} />
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </Accordion>
            ))}
          </div>
        </Card>

        <Card
          title="종합 결과 텍스트 (복사용)"
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <div role="group" aria-label="복사 텍스트 형식 선택" className="inline-flex overflow-hidden rounded-lg border border-line bg-surface-2">
                <button
                  type="button"
                  aria-pressed={textTab === "official"}
                  onClick={() => setTextTab("official")}
                  className={cx(
                    "border-r border-line px-2.5 py-1 text-[12px] font-semibold transition",
                    textTab === "official" ? "bg-accent text-accent-ink" : "text-ink hover:bg-accent-soft",
                  )}
                >
                  공문 개조식 (온나라·한글)
                </button>
                <button
                  type="button"
                  aria-pressed={textTab === "full"}
                  onClick={() => setTextTab("full")}
                  className={cx(
                    "px-2.5 py-1 text-[12px] font-semibold transition",
                    textTab === "full" ? "bg-accent text-accent-ink" : "text-ink hover:bg-accent-soft",
                  )}
                >
                  전체 상세 텍스트
                </button>
              </div>
              <CopyButton
                text={textTab === "official" ? officialBriefText : text}
                label={textTab === "official" ? "공문 개조식 복사" : "전체 텍스트 복사"}
              />
            </div>
          }
        >
          <Output text={textTab === "official" ? officialBriefText : text} />
          <p className="mt-2 text-[12px] text-mut">공유 전에 내부 평가나 비공개 정보가 들어 있는지 확인하세요.</p>
        </Card>

        <Card
          title="백업과 옮기기"
          desc="이 앱의 백업 문자열뿐 아니라 원본 단일 HTML 파일(경찰 안전문화 학습·진단 플랫폼.html)의 백업 문자열도 그대로 불러올 수 있습니다."
        >
          <Field label="백업 문자열 (JSON)">
            {(id) => (
              <textarea
                id={id}
                rows={5}
                className="field font-mono text-[12px]"
                value={backupText}
                placeholder="여기에 백업 문자열(현재 앱 또는 원본 HTML 백업 JSON)을 붙여 넣으세요"
                onChange={(e) => setBackupText(e.target.value)}
              />
            )}
          </Field>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Button disabled={busy} onClick={() => exportBackup(false)}>
              백업 문자열 만들기·복사
            </Button>
            <Button variant="ghost" disabled={busy} onClick={() => exportBackup(true)}>
              JSON 파일 저장
            </Button>
            <Button variant="ghost" disabled={busy} onClick={() => importRaw(backupText)}>
              불러오기
            </Button>
            <input
              ref={fileRef}
              type="file"
              accept=".json,.txt,application/json,text/plain"
              className="hidden"
              onChange={(e) => importFromFile(e.target.files)}
            />
            <Button variant="ghost" disabled={busy} onClick={() => fileRef.current?.click()}>
              파일에서 불러오기
            </Button>
            <Button variant="ghost" disabled={busy} onClick={importLegacyLocal}>
              과제본(sdx14-v1) 가져오기
            </Button>
            <ConfirmButton confirmLabel="한 번 더 누르면 모두 지움" onConfirm={resetAll}>
              모든 입력 지우기
            </ConfirmButton>
          </div>
          <p className="mt-2 text-[12px] text-mut">
            불러오기를 실행하면 현재 선택된 담당자({current?.name})의 입력 내용이 백업 내용으로 바뀝니다.
          </p>
        </Card>
      </div>
    </>
  );
}

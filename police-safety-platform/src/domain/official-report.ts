/* 온나라·한글(HWP) 보고용 공문 개조식(□ / ○ / -) 1페이지 요약 생성기 */
import { functionNameById, resolveAssignedFuncIds } from "@/content/functions";
import type { SafetySystemElementStatus, WorkspaceDiagnostics } from "./diagnostics";
import { orgPath } from "./org";
import type { SignalSummary } from "./signal";
import type { OrgMeta } from "./workspace";

export interface OfficialReportInput {
  meta?: Partial<OrgMeta> | null;
  profileName?: string;
  avgPct: number;
  coreAvgPct?: number | null;
  coreCount?: number;
  learnedCount: number;
  totalChapters: number;
  diagnostics?: WorkspaceDiagnostics | null;
  signalSummary?: SignalSummary | null;
  safetySystemCoverage?: SafetySystemElementStatus[];
  startedChapters?: { no: number; title: string; progress: number }[];
}

export function deriveNextActions(input: OfficialReportInput): string[] {
  const actions: string[] = [];
  const sig = input.signalSummary;
  const diag = input.diagnostics;
  const sys = input.safetySystemCoverage ?? [];

  const urgentCount = sig?.counts[2] ?? 0;
  const hasUntransferred = Boolean(diag?.top5.some((f) => f.id === "cross-signal-untransferred"));
  if (urgentCount > 0 || hasUntransferred) {
    actions.push(
      `긴급 업무 ${urgentCount}건 현장 즉시 보완 및 10장(위험 지도)·6장(개선 목표) 등록·추적`,
    );
  }

  const weakSys = sys
    .filter((el) => el.tone !== "ok")
    .sort((a, b) => a.avgProgress - b.avgProgress)
    .slice(0, 2);
  if (weakSys.length > 0) {
    const names = weakSys.map((el) => el.title.replace(/^\d+\.\s*/, "")).join(" · ");
    const chSet = Array.from(new Set(weakSys.flatMap((el) => el.chapters))).sort((a, b) => a - b);
    actions.push(
      `취약 체계 요소(${names}) 연계 장(${chSet.map((c) => `${c}장`).join("·")}) 중심 자체 보완`,
    );
  }

  if ((sig?.counts[1] ?? 0) > 0 || urgentCount > 0) {
    actions.push("교대·팀 회의 1분 안전 브리핑 정례화 및 빈틈 항목 개선 환류 점검");
  } else {
    actions.push("교대·업무 전 현장 위험 빠른 점검 정례화 및 신규 위험 요인 수시 발굴");
  }

  if (actions.length < 2) {
    actions.push("핵심 진단 장(6·9·10·12장) 정기 현행화 및 관서 안전보건 협의체 공유");
  }

  return actions;
}

export function buildOfficialBriefText(input: OfficialReportInput): string {
  const meta = input.meta ?? undefined;
  const assignedIds = resolveAssignedFuncIds(meta);
  const fnLabels = assignedIds.map((id) => functionNameById(id)).filter(Boolean);
  const fnText = fnLabels.length ? fnLabels.join(", ") : meta?.fn || "미입력";

  const pathStr = meta ? orgPath({ sido: meta.sido ?? "", ps: meta.ps ?? "", sub: meta.sub ?? "" }) : "";
  const orgHeadline = [
    meta?.org || "미입력 관서",
    pathStr && pathStr !== meta?.org ? `(${pathStr})` : "",
    meta?.dept ? `· ${meta.dept}` : "",
    meta?.lv ? `[${meta.lv}]` : "",
  ]
    .filter(Boolean)
    .join(" ");

  const authorText = [meta?.who, input.profileName ? `담당: ${input.profileName}` : ""].filter(Boolean).join(" / ") || "미입력";
  const scopeText =
    input.coreAvgPct !== null && input.coreAvgPct !== undefined
      ? `담당 핵심 ${input.coreCount ?? 0}장 평균 ${input.coreAvgPct}% (전체 16장 평균 ${input.avgPct}%) · 학습 완료 ${input.learnedCount}/${input.totalChapters}장`
      : `도구 평균 진행률 ${input.avgPct}% · 학습 완료 ${input.learnedCount}/${input.totalChapters}장`;

  const lines: string[] = [
    "[경찰 관서 안전문화 자체진단 결과 보고(요약)]",
    "",
    "□ 진단 개요",
    `  ○ 대상 관서: ${orgHeadline}`,
    `  ○ 담당 기능: ${fnText}`,
    `  ○ 작성 일자: ${meta?.date || "미입력"} / 작성자: ${authorText}`,
    `  ○ 진단 현황: ${scopeText}`,
    "",
    "□ 주요 진단 결과 (우선 조치 TOP 5)",
  ];

  const diag = input.diagnostics;
  if (diag && diag.top5.length > 0) {
    diag.top5.forEach((f, idx) => {
      const grade = f.severity === "bad" ? "긴급" : "주의";
      lines.push(`  ○ ${idx + 1}. [${grade}·${f.source}] ${f.title}`);
      lines.push(`    - 현황: ${f.detail}`);
      lines.push(`    - 조치: ${f.action}`);
    });
  } else {
    lines.push("  ○ 감지된 긴급·우선 조치 항목 없음 (정기 자체 점검 유지)");
  }

  lines.push("");
  lines.push("□ 현장 위험 점검 및 개선 환류 현황");
  const sig = input.signalSummary;
  if (sig) {
    lines.push(
      `  ○ 상태 분포: 점검 ${sig.set}/${sig.total}건 (바로 손봐야 함 ${sig.counts[2]} · 빈틈 있음 ${sig.counts[1]} · 괜찮음 ${sig.counts[0]} · 미점검 ${sig.unset})`,
    );
    if (diag) {
      const fh = diag.followupHealth;
      lines.push(
        `  ○ 개선 환류: 발굴 ${fh.discoveredCount}건 중 조치·이관 ${fh.documentedCount}건 (환류율 ${fh.followupRate ?? 0}%) · 6·10·12장 연계 ${fh.linkedToolItems}건 [${fh.statusLabel}]`,
      );
    }
    if (sig.urgent.length > 0) {
      for (const u of sig.urgent.slice(0, 5)) {
        lines.push(`    - 긴급 업무: [${u.funcName}] ${u.name}`);
      }
      if (sig.urgent.length > 5) {
        lines.push(`    - 외 긴급 업무 ${sig.urgent.length - 5}건`);
      }
    }
  } else {
    lines.push("  ○ 현장 위험 점검 입력 대기 중");
  }

  lines.push("");
  lines.push("□ 안전보건관리체계 7대 요소 현황 (중대재해처벌법 시행령 제4조)");
  const sys = input.safetySystemCoverage ?? [];
  if (sys.length > 0) {
    const sysAvg = Math.round(sys.reduce((a, x) => a + x.avgProgress, 0) / sys.length);
    const okCount = sys.filter((x) => x.tone === "ok").length;
    const warnCount = sys.filter((x) => x.tone === "warn").length;
    const mutCount = sys.filter((x) => x.tone === "mut").length;
    lines.push(`  ○ 전체 평균 ${sysAvg}% (양호 ${okCount} · 진행 중 ${warnCount} · 미점검 ${mutCount})`);

    const weakList = sys
      .filter((x) => x.tone !== "ok")
      .sort((a, b) => a.avgProgress - b.avgProgress)
      .slice(0, 3);
    if (weakList.length > 0) {
      for (const w of weakList) {
        lines.push(`    - 우선 보완: ${w.title} (${w.avgProgress}%, ${w.chapters.map((c) => `${c}장`).join("·")})`);
      }
    } else {
      lines.push("    - 전 7대 체계 요소 기본 점검 양호");
    }
  } else {
    lines.push("  ○ 7대 요소 점검 데이터 미집계");
  }

  lines.push("");
  lines.push("□ 향후 조치 계획");
  for (const act of deriveNextActions(input)) {
    lines.push(`  ○ ${act}`);
  }

  if (input.startedChapters && input.startedChapters.length > 0) {
    const chList = input.startedChapters.map((c) => `${c.no}장(${Math.round(c.progress * 100)}%)`).join(", ");
    lines.push(`    - 작성 장: ${chList}`);
  }

  lines.push("");
  lines.push("※ 본 자료는 내부 안전문화 학습·자체 점검 참고용이며, 개인·부서 평가나 징계 근거로 사용하지 않음.");
  return lines.join("\n");
}

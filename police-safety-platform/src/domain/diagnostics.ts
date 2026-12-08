import { WF, ch02 } from "@/domain/chapters/ch02";
import { EL5, averages5, ch05 } from "@/domain/chapters/ch05";
import { ch06 } from "@/domain/chapters/ch06";
import { ch08 } from "@/domain/chapters/ch08";
import { ch09, evaluate9 } from "@/domain/chapters/ch09";
import { band10, ch10, score10 } from "@/domain/chapters/ch10";
import { ch11 } from "@/domain/chapters/ch11";
import { ch12 } from "@/domain/chapters/ch12";
import { AI14, ch14 } from "@/domain/chapters/ch14";
import { today } from "@/domain/chapters/types";
import type { Cfg } from "@/domain/config";
import { allSignalItems, normalizeSignals, summarizeSignals } from "@/domain/signal";
import type { Workspace } from "@/domain/workspace";

export type DiagnosticSeverity = "bad" | "warn";

export interface PriorityFinding {
  id: string;
  source: string;
  chapterNo?: number;
  severity: DiagnosticSeverity;
  score: number;
  title: string;
  detail: string;
  action: string;
  href: string;
}

export interface FollowupHealth {
  discoveredCount: number;
  documentedCount: number;
  linkedToolItems: number;
  followupRate: number | null;
  statusLabel: string;
  tone: "ok" | "warn" | "mut";
}

export interface SafetySystemElementStatus {
  id: string;
  title: string;
  basis: string;
  chapters: number[];
  avgProgress: number;
  startedCount: number;
  statusLabel: string;
  tone: "ok" | "warn" | "mut";
}

export interface WorkspaceDiagnostics {
  top5: PriorityFinding[];
  allCount: number;
  counts: { bad: number; warn: number };
  checkedSources: number;
  totalSources: number;
  followupHealth: FollowupHealth;
}

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function diagnoseWorkspace(ws: Workspace, cfg: Cfg, todayStr = today()): WorkspaceDiagnostics {
  const findings: PriorityFinding[] = [];
  let checkedSources = 0;
  const totalSources = 9;

  // 1. 안전 신호등 (신호등 + 교차 미연계)
  const sig = normalizeSignals(ws.signals);
  const sigSum = summarizeSignals(sig);
  if (sigSum.set > 0) checkedSources += 1;

  for (const u of sigSum.urgent) {
    const entry = sig.fm[u.id];
    const hasBothNotes = !!(entry?.rk.trim() && entry?.nx.trim());
    const score = hasBothNotes ? 95 : 98;
    const detail = entry?.rk.trim() || "긴급 항목 위험 사유가 아직 기록되지 않았습니다.";
    const action = entry?.nx.trim() || "담당·위험 내용·후속 조치를 적고 10장(위험 등록부)으로 이관하세요.";
    findings.push({
      id: `signal-${u.id}`,
      source: "신호등",
      severity: "bad",
      score,
      title: `${u.funcName} › ${u.name}`,
      detail,
      action,
      href: `/signal#fmf-${u.funcId}`,
    });
  }

  if (sigSum.urgent.length === 0 && sigSum.counts[1] > 0) {
    const warnItems = allSignalItems(sig).filter((item) => sig.fm[item.id]?.st === 1);
    for (const item of warnItems.slice(0, 2)) {
      const entry = sig.fm[item.id];
      findings.push({
        id: `signal-warn-${item.id}`,
        source: "신호등",
        severity: "warn",
        score: 68,
        title: `${item.funcName} › ${item.name}`,
        detail: entry?.rk.trim() || "빈틈 있음(주의) 상태로 표시된 업무입니다.",
        action: entry?.nx.trim() || "점검 일정을 잡고 필요 시 10장·6장으로 이관해 추적하세요.",
        href: `/signal#fmf-${item.funcId}`,
      });
    }
  }

  const d02 = ch02.normalize(ws.chapters[2]?.data);
  const d05 = ch05.normalize(ws.chapters[5]?.data);
  const d06 = ch06.normalize(ws.chapters[6]?.data);
  const d08 = ch08.normalize(ws.chapters[8]?.data);
  const d09 = ch09.normalize(ws.chapters[9]?.data);
  const d10 = ch10.normalize(ws.chapters[10]?.data);
  const d11 = ch11.normalize(ws.chapters[11]?.data);
  const d14 = ch14.normalize(ws.chapters[14]?.data);

  // 2. 교차 미연계 경고: 신호등 긴급 항목이 있는데 6장·10장 모두 비어 있는 경우
  if (sigSum.urgent.length > 0 && d10.items.length === 0 && d06.tasks.length === 0) {
    findings.push({
      id: "cross-signal-untransferred",
      source: "교차",
      severity: "bad",
      score: 88,
      title: "신호등 긴급 항목이 6·10장에 미이관",
      detail: `긴급 업무 ${sigSum.urgent.length}건이 등록되었으나 6장(개선 목표)·10장(위험 등록부)에 아직 연계되지 않았습니다.`,
      action: "현장 위험 빠른 점검에서 '원클릭 이관' 버튼으로 10장(위험 우선순위) 또는 6장(개선 목표)에 등록하세요.",
      href: "/signal",
    });
  }

  // 3. 10장 고위험 미통제
  const ch10Named = d10.items.filter((x) => x.n.trim());
  if (ch10Named.length > 0 || d10.steps.some((s) => s.ok)) checkedSources += 1;
  d10.items.forEach((x, idx) => {
    const name = x.n.trim();
    if (!name) return;
    const s = score10(x.p, x.i);
    const [tone, label] = band10(s, cfg);
    if (tone !== "bad") return;

    const rScore = score10(x.rp, x.ri);
    const [rTone] = band10(rScore, cfg);
    const noControl = !x.ctl.trim();
    const score = noControl ? 94 : !rScore || rTone === "bad" ? 91 : 87;
    const detailParts = [`위험점수 ${s}점(${label})`];
    if (noControl) detailParts.push("통제 수단 미입력");
    else if (!rScore) detailParts.push("잔여 위험 미평가");
    else if (rTone === "bad") detailParts.push(`잔여 위험 ${rScore}점(여전히 용납 불가)`);

    findings.push({
      id: `ch10-high-${idx}`,
      source: "10장",
      chapterNo: 10,
      severity: "bad",
      score,
      title: name,
      detail: detailParts.join(" · "),
      action: noControl
        ? "통제 수단과 담당 부서를 지정하고, 필요 시 6장·12장으로 이관하세요."
        : "통제 적용 후 잔여 위험을 재평가하거나 추가 대책을 6장에 등록하세요.",
      href: "/chapters/10",
    });
  });

  // 4. 9장 현장 위험 지침 카드
  if (d09.task.trim() || d09.hist.length > 0) checkedSources += 1;
  if (d09.task.trim()) {
    const ev = evaluate9(d09);
    const disagree = d09.agree === 1;
    const unsure = d09.unsure === 1;
    const isTop = !!ev?.top;
    if (disagree || unsure || isTop) {
      const reasons: string[] = [];
      if (disagree) reasons.push("상사와 통제 합의 안 됨");
      if (unsure) reasons.push("불확실성·의심 남음");
      if (isTop) reasons.push(`위험 등급 최우선(${ev?.G[0] ?? "상"})`);
      findings.push({
        id: "ch09-active-card",
        source: "9장",
        chapterNo: 9,
        severity: "bad",
        score: disagree ? 89 : 85,
        title: d09.task.trim(),
        detail: reasons.join(" · "),
        action: d09.ctrl.trim()
          ? `통제안(${d09.ctrl.trim()})을 확정하고 10장·12장으로 이관하세요.`
          : "작업 전 안전 대책과 상사 합의를 완료한 뒤 10장·12장으로 이관하세요.",
        href: "/chapters/9",
      });
    }
  }
  const ch09HistDisagree = d09.hist.filter((h) => h.ag === "합의 안 됨");
  if (ch09HistDisagree.length > 0) {
    findings.push({
      id: "ch09-history-disagree",
      source: "9장",
      chapterNo: 9,
      severity: "warn",
      score: 79,
      title: `미합의 작업 이력 ${ch09HistDisagree.length}건`,
      detail: `최근 기록('${ch09HistDisagree[0].t || "작업"}')에서 상사와의 통제 합의가 완료되지 않았습니다.`,
      action: "합의 미완료 작업의 통제 조건을 재검토하고 현장 적용 여부를 확인하세요.",
      href: "/chapters/9",
    });
  }

  // 5. 2장 조직 문화 경고 징후
  if (d02.wf.some((w) => w.l >= 0) || d02.pc.some((v) => v > 0) || d02.st.some((v) => v > 0)) {
    checkedSources += 1;
  }
  const wfBadIndices = d02.wf.map((w, i) => (w.l === 2 ? i : -1)).filter((i) => i >= 0);
  if (wfBadIndices.length > 0) {
    const isBad = wfBadIndices.length >= cfg.redNow;
    const names = wfBadIndices.slice(0, 3).map((i) => WF[i]?.[0] ?? `징후 ${i + 1}`).join(", ");
    findings.push({
      id: "ch02-culture-warnings",
      source: "2장",
      chapterNo: 2,
      severity: isBad ? "bad" : "warn",
      score: isBad ? Math.min(86, 76 + wfBadIndices.length * 2) : 70,
      title: `조직문화 경고 징후 ${wfBadIndices.length}건 (${names}${wfBadIndices.length > 3 ? " 외" : ""})`,
      detail: `2장 경고 신호 '뚜렷(●)' ${wfBadIndices.length}건 (즉시 점검 기준 ${cfg.redNow}건).`,
      action: "표방 가치와 현장 실행의 불일치 원인을 파악하고 리더십·위원회 안건으로 상정하세요.",
      href: "/chapters/2",
    });
  }

  // 6. 5장 SMS 6대 요소 취약
  const ch05Avgs = averages5(d05);
  if (ch05Avgs.some((v) => v > 0) || d05.cyc.some((v) => v > 0) || d05.biz.some((v) => v > 0)) {
    checkedSources += 1;
  }
  let lowestIdx = -1;
  let lowestVal = Infinity;
  ch05Avgs.forEach((avg, i) => {
    if (avg > 0 && avg < cfg.g3 && avg < lowestVal) {
      lowestVal = avg;
      lowestIdx = i;
    }
  });
  if (lowestIdx >= 0) {
    const el = EL5[lowestIdx];
    const isBad = lowestVal < cfg.g3 - 0.5;
    findings.push({
      id: `ch05-weak-${lowestIdx}`,
      source: "5장",
      chapterNo: 5,
      severity: isBad ? "bad" : "warn",
      score: 78,
      title: `SMS 취약 요소: ${el.n} (${lowestVal.toFixed(1)}점)`,
      detail: el.g,
      action: el.t,
      href: "/chapters/5",
    });
  }

  // 7. 6장 개선 과제 기한 경과
  if (d06.tasks.some((t) => t.t.trim()) || d06.pu.trim()) checkedSources += 1;
  const overdue6 = d06.tasks.filter(
    (t) => t.t.trim() && t.st !== 2 && ISO_DATE_RE.test(t.e.trim()) && t.e.trim() < todayStr,
  );
  if (overdue6.length > 0) {
    findings.push({
      id: "ch06-overdue",
      source: "6장",
      chapterNo: 6,
      severity: "bad",
      score: 83,
      title: `개선 과제 기한 경과 ${overdue6.length}건`,
      detail: `'${overdue6[0].t.trim()}' (기한 ${overdue6[0].e.trim()})${overdue6.length > 1 ? ` 외 ${overdue6.length - 1}건` : ""} 미완료.`,
      action: "지연 사유·장애 요인을 확인하고 완료 일정을 재조정하거나 우선 지원하세요.",
      href: "/chapters/6",
    });
  }

  // 8. 11장 현장 후속 조치 기한 경과
  if (Object.keys(d11.days).length > 0 || d11.fu.length > 0) checkedSources += 1;
  const overdue11 = d11.fu.filter(
    (f) => f.t.trim() && f.st < 2 && ISO_DATE_RE.test(f.due.trim()) && f.due.trim() < todayStr,
  );
  if (overdue11.length > 0) {
    findings.push({
      id: "ch11-overdue-followup",
      source: "11장",
      chapterNo: 11,
      severity: "warn",
      score: 77,
      title: `현장 후속 조치 기한 경과 ${overdue11.length}건`,
      detail: `'${overdue11[0].t.trim()}' (기한 ${overdue11[0].due.trim()})${overdue11.length > 1 ? ` 외 ${overdue11.length - 1}건` : ""} 처리 지연.`,
      action: "11장 후속 조치 대장에서 처리 상태를 점검하고 담당자 이행 확인을 마무리하세요.",
      href: "/chapters/11",
    });
  }

  // 9. 8장 안전 위원회 실패 징후
  const hasCh08 = d08.mt.length > 0 || d08.fail.some(Boolean) || !!d08.ct.pu.trim();
  if (hasCh08) checkedSources += 1;
  const ch08Fails = d08.fail.filter(Boolean).length;
  if (ch08Fails >= cfg.fail8) {
    findings.push({
      id: "ch08-committee-fail",
      source: "8장",
      chapterNo: 8,
      severity: "warn",
      score: 74,
      title: `안전 위원회 실패 징후 ${ch08Fails}건 감지`,
      detail: `운영 진단 실패 요인 ${ch08Fails}건 선택됨 (경고 기준 ${cfg.fail8}건).`,
      action: "위원회 헌장의 목적·권한·회의 운영 규칙과 리더십 참여 일정을 정비하세요.",
      href: "/chapters/8",
    });
  }

  // 10. 14장 SMS 감사 미이행
  const hasCh14 = d14.resp.length > 0 || d14.au.some((a) => a.s >= 0) || d14.gr.some((g) => g.s.some((v) => v >= 0));
  if (hasCh14) checkedSources += 1;
  const auditMissing = d14.au.map((a, i) => (a.s === 0 ? i : -1)).filter((i) => i >= 0);
  if (auditMissing.length >= 3) {
    const firstLabel = AI14[auditMissing[0]]?.[0] ?? "감사 항목";
    findings.push({
      id: "ch14-audit-missing",
      source: "14장",
      chapterNo: 14,
      severity: "warn",
      score: 75,
      title: `SMS 감사 미이행 ${auditMissing.length}건`,
      detail: `'${firstLabel}' 등 감사 항목 ${auditMissing.length}건이 미이행(0)으로 표시되었습니다.`,
      action: "14장 통합 개선 계획 탭에 미이행 항목별 시정 일정과 담당자를 등록하세요.",
      href: "/chapters/14",
    });
  }

  const d12 = ch12.normalize(ws.chapters[12]?.data);
  const linkedTitles = [
    ...d06.tasks.map((t) => t.t.trim()),
    ...d10.items.map((x) => x.n.trim()),
    ...d12.jobs.map((j) => j.n.trim()),
  ].filter(Boolean);

  const discoveredItems = allSignalItems(sig).filter((item) => {
    const st = sig.fm[item.id]?.st;
    return st === 1 || st === 2;
  });
  let documentedCount = 0;
  for (const item of discoveredItems) {
    const entry = sig.fm[item.id];
    const hasNotes = !!(entry?.who.trim() && entry?.nx.trim());
    const needle = item.name.trim();
    const isLinked = !!needle && linkedTitles.some((t) => t.includes(needle));
    if (hasNotes || isLinked) documentedCount += 1;
  }
  const followupRate = discoveredItems.length > 0 ? Math.round((documentedCount / discoveredItems.length) * 100) : null;
  const followupHealth: FollowupHealth = {
    discoveredCount: discoveredItems.length,
    documentedCount,
    linkedToolItems: linkedTitles.length,
    followupRate,
    statusLabel:
      followupRate === null
        ? "발굴 시작 전"
        : followupRate >= 70
          ? "적극 환류 중"
          : followupRate >= 30
            ? "일부 조치 연결"
            : "조치 연결 필요",
    tone: followupRate === null ? "mut" : followupRate >= 70 ? "ok" : "warn",
  };

  findings.sort((a, b) => b.score - a.score);
  return {
    top5: findings.slice(0, 5),
    allCount: findings.length,
    counts: {
      bad: findings.filter((f) => f.severity === "bad").length,
      warn: findings.filter((f) => f.severity === "warn").length,
    },
    checkedSources,
    totalSources,
    followupHealth,
  };
}

export const SAFETY_SYSTEM_ELEMENTS: { id: string; title: string; basis: string; chapters: number[] }[] = [
  { id: "policy", title: "1. 목표·안전보건 방침 수립", basis: "시행령 제4조 제1호", chapters: [1, 4, 5] },
  { id: "org", title: "2. 전담 조직·역할·책임 배정", basis: "시행령 제4조 제2호·제5호", chapters: [5, 7] },
  { id: "hazard", title: "3. 유해·위험요인 확인 및 개선 절차", basis: "시행령 제4조 제3호", chapters: [9, 10, 12] },
  { id: "voice", title: "4. 종사자 의견 청취 및 참여 보장", basis: "시행령 제4조 제7호", chapters: [2, 3, 8] },
  { id: "check", title: "5. 일상 안전 점검 및 직무 교육·훈련", basis: "시행령 제4조 제8호·관련 법령", chapters: [11, 13] },
  { id: "budget", title: "6. 개선 과제·예산 및 실행 계획 추적", basis: "시행령 제4조 제4호", chapters: [6] },
  { id: "review", title: "7. 안전보건관리체계 점검 및 교훈 환류", basis: "시행령 제4조 제3·9호", chapters: [14, 15, 16] },
];

export function evaluateSafetySystemCoverage(chapters: { no: number; progress: number }[]): SafetySystemElementStatus[] {
  const byNo = new Map<number, number>(chapters.map((c) => [c.no, c.progress]));
  return SAFETY_SYSTEM_ELEMENTS.map((el) => {
    const vals = el.chapters.map((no) => byNo.get(no) ?? 0);
    const avgProgress = vals.length ? Math.round((vals.reduce((a, v) => a + v, 0) / vals.length) * 100) : 0;
    const startedCount = vals.filter((v) => v > 0).length;
    const statusLabel = avgProgress >= 60 ? "점검 양호" : avgProgress > 0 ? "점검 진행 중" : "미점검";
    const tone: "ok" | "warn" | "mut" = avgProgress >= 60 ? "ok" : avgProgress > 0 ? "warn" : "mut";
    return { ...el, avgProgress, startedCount, statusLabel, tone };
  });
}

export function safetySystemCoverageToText(rows: SafetySystemElementStatus[]): string {
  if (!rows.length) return "";
  const lines = ["[안전보건관리체계 7대 핵심 요소 점검 현황 (중대재해처벌법 시행령 제4조 기준)]"];
  for (const r of rows) {
    lines.push(`- ${r.title} (${r.basis} · ${r.chapters.map((c) => `${c}장`).join("·")}): 평균 ${r.avgProgress}% [${r.statusLabel}]`);
  }
  return lines.join("\n") + "\n\n";
}

export function diagnosticsToText(diag: WorkspaceDiagnostics): string {
  const parts: string[] = [];
  if (diag.followupHealth.discoveredCount > 0 || diag.followupHealth.linkedToolItems > 0) {
    const fh = diag.followupHealth;
    parts.push(
      `[위험 발굴·개선 환류 현황]\n발굴 위험 ${fh.discoveredCount}건 중 ${fh.documentedCount}건 조치·연계 (${fh.followupRate ?? 0}%) / 6·10·12장 개선 관리 항목 ${fh.linkedToolItems}건 [${fh.statusLabel}]`,
    );
  }
  if (diag.top5.length) {
    const lines = [`[관서 우선 조치 TOP ${diag.top5.length}] (교차 진단 ${diag.checkedSources}/${diag.totalSources} 영역 · 전체 ${diag.allCount}건)`];
    diag.top5.forEach((f, i) => {
      lines.push(`${i + 1}. [${f.severity === "bad" ? "긴급" : "주의"} · ${f.source}] ${f.title}`);
      lines.push(`   - 현황: ${f.detail}`);
      lines.push(`   - 권고: ${f.action}`);
    });
    parts.push(lines.join("\n"));
  }
  return parts.length ? parts.join("\n\n") + "\n\n" : "";
}

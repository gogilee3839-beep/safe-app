/* 제5장 기본 안전 관리 시스템 개요 */
import type { Cfg } from "../config";
import { type ChapterModule, type Tone, isObj, numArr, str, today } from "./types";

export interface Element5 {
  n: string;
  s: string;
  q: string[];
  /** 요소가 비었을 때의 결과 */
  g: string;
  /** 개선 조치 */
  t: string;
}

export const EL5: Element5[] = [
  { n: "경영진의 리더십", s: "리더십", q: ["서면 안전 정책 선언문이 있고 기관장이 서명했다", "정책 선언문이 모든 계층에 전달되고 누구나 쉽게 볼 수 있다", "관리자·감독자·직원에게 안전 책임과 위험 시정 권한이 배정돼 있다", "리더십이 점검·감사·현장 순찰에 직접 참여하고 스스로 규칙을 지킨다", "안전관리시스템을 운영·개선할 예산·시간·장비를 제공한다"], g: "단속하고 감시하는 ‘교통경찰’ 같은 태도로 흐릅니다", t: "책임·권한을 문서로 배정하고, 기관장의 현장 순찰과 점검 참여 일정을 정하세요." },
  { n: "직원 참여", s: "직원 참여", q: ["여러 부서·직책·경력의 직원이 안전 활동에 자원해 참여한다", "직원이 제안한 뒤 시정 진행 상황을 확인할 수 있다", "안전 정보를 빠르고 쉽게 찾아볼 수 있다", "직원의 우려가 중간에 걸러지지 않고 최고 리더십까지 닿는지 점검한다", "직원이 위험을 평가하고 우선순위를 정하는 방법을 배웠다"], g: "불안이 커지고 프로그램을 받아들이지 않습니다", t: "제안 회신 기한을 정하고, 부서가 섞인 자원자 팀을 꾸리세요." },
  { n: "위험·유해 요인 식별 및 평가", s: "식별·평가", q: ["작업위험분석(JHA)을 정기적으로 만들고 그 내용을 교육한다", "부상 기록이 없어도 심각도가 큰 업무를 찾아낸다", "위험 상황을 보고하면 제때 답을 받는 체계가 있다", "응급처치·재산 피해까지 손실 사건의 원인을 조사한다", "위험평가와 부상 추세에서 반복 패턴을 분석한다"], g: "변화가 더디고 설명되지 않는 사건이 계속됩니다", t: "사고 기록이 없는 고위험 업무를 목록으로 만들어 작업위험분석 대상에 올리세요." },
  { n: "유해 요인 예방 및 통제", s: "예방·통제", q: ["위험 시정 작업 요청을 다른 작업보다 먼저 처리한다", "설계·재설계·개조 단계에서 위험을 없애려 한다", "위험이 시정될 때까지 임시 대안 조치를 지원한다", "통제 조치를 지키지 않는 곳을 찾아 바로잡는다", "계약업체·방문객의 안전 절차가 마련돼 있다"], g: "근본 원인이 남아 좌절이 쌓입니다", t: "시정 요청의 접수·처리·확인 흐름에 기한을 두고, 새 설비·공정은 설계 단계에서 검토하세요." },
  { n: "교육 및 훈련", s: "교육·훈련", q: ["모든 직원이 자기 업무의 위험과 통제 방법을 안다", "관리자·감독자를 강사나 코치로 기른다", "인사·교육 부서와 안전 부서가 함께 교육을 설계한다", "교육 내용이 실제 업무 운영과 맞물려 있다", "신규·전입 직원에게 위험과 안전 정보를 교육한다"], g: "시스템을 다룰 줄 아는 사람이 없어 실수가 잦습니다", t: "감독자 코칭 과정을 만들고, 인사·교육 부서와 교육 계획을 함께 세우세요." },
  { n: "성과 및 측정", s: "성과·측정", q: ["위험 통제 현황이 피드백 루프로 리더십에 전달된다", "일·주·월·연 단위 불시 점검을 한다", "자원·전문성, 소통·참여, 변경 관리의 효과를 검토한다", "결과 보고가 쉽게 읽히고 기존 경영 보고 형식과 같다", "검토 결과가 개선 조치와 후속 확인으로 이어진다"], g: "시스템이 실제로 위험을 통제하는지 알 수 없습니다", t: "점검 주기를 정하고, 결과를 경영 보고서 형식으로 리더십 회의 안건에 올리세요." },
];
export const CYC5 = ["서면 안전 정책 선언문이 있다", "역할·책임이 문서로 정해져 있다", "목표와 세부 목표가 있다", "자체 평가를 했다", "직원 인식 조사를 했다", "외부(독립) 검토를 받았다"];
export const BIZ5 = ["안전 비전·사명이 기관 비전·사명과 맞물린다", "안전 목표가 기관 목표 안에 들어 있다", "안전 정책·절차가 일반 정책과 같은 형식으로 통합돼 있다", "미준수 사항을 찾아 바로잡는 절차가 있다", "안전 성과를 기관 성과처럼 측정한다", "교훈을 정리해 공유한다", "계획-실행-점검-조치를 반복한다"];
export const N5 = EL5.length * 5;

export interface Ch5History {
  d: string;
  avg: number[];
}
export interface Ch5Data {
  a: number[];
  cyc: number[];
  biz: number[];
  hist: Ch5History[];
}

const defaults = (): Ch5Data => ({ a: Array(N5).fill(0), cyc: Array(6).fill(0), biz: Array(7).fill(0), hist: [] });

function normalize(raw: unknown): Ch5Data {
  const o = isObj(raw) ? raw : {};
  return {
    a: numArr(o.a, N5, 0),
    cyc: numArr(o.cyc, 6, 0),
    biz: numArr(o.biz, 7, 0),
    hist: Array.isArray(o.hist)
      ? o.hist.filter(isObj).map((h) => ({ d: str(h.d), avg: numArr(h.avg, 6, 0) }))
      : [],
  };
}

export function averages5(d: Ch5Data): number[] {
  return EL5.map((_, i) => {
    let s = 0,
      k = 0;
    for (let j = 0; j < 5; j++) {
      const v = d.a[i * 5 + j];
      if (v) {
        s += v;
        k++;
      }
    }
    return k ? s / k : 0;
  });
}

export function grade5(v: number, cfg: Cfg): [Tone, string] {
  return v >= cfg.g1 ? ["ok", "정착"] : v >= cfg.g2 ? ["ok", "운영"] : v >= cfg.g3 ? ["warn", "도입"] : v > 0 ? ["bad", "미비"] : ["mut", "–"];
}

export function lowest5(a: number[]): { v: number; i: number }[] {
  return a
    .map((v, i) => ({ v, i }))
    .filter((x) => x.v > 0)
    .sort((x, y) => x.v - y.v || x.i - y.i)
    .slice(0, 3);
}

export function cycleMessage5(cyc: number[]): string {
  const gate = cyc.slice(0, 3).every(Boolean);
  const nx = cyc.findIndex((v) => !v);
  if (nx < 0) return "한 바퀴를 마쳤습니다. 개선 조치와 후속 확인 뒤 안전 문화에 미친 영향을 다시 평가하세요.";
  if (!gate && nx >= 3) return "정책·역할·목표 중 빠진 것이 있습니다. 평가 전에 먼저 갖추세요.";
  return `다음 단계: ${CYC5[nx]}`;
}

export function bizMessage5(biz: number[]): string {
  const k = biz.filter(Boolean).length;
  if (!k) return "";
  return `${k}/7 충족. ` + (k < 4 ? "안전이 일반 경영과 따로 놀고 있습니다. 보고 형식부터 기관 경영 보고와 맞추세요." : "안전이 경영 방식 안에 들어와 있습니다.");
}

/** 현재 점수를 이력 한 건으로 만든다 */
export function snapshot5(d: Ch5Data, date: string): Ch5History {
  return { d: date, avg: averages5(d).map((v) => Math.round(v * 100) / 100) };
}

function toText(d: Ch5Data, cfg: Cfg): string {
  const a = averages5(d),
    lo = lowest5(a),
    n = d.a.filter(Boolean).length;
  let t = `■ 제5장 기본 안전 관리 시스템 개요 (${n}/${N5}문항)\n`;
  EL5.forEach((e, i) => (t += `- ${e.n}: ${a[i] ? a[i].toFixed(1) + " (" + grade5(a[i], cfg)[1] + ")" : "미입력"}\n`));
  if (lo.length)
    t +=
      `갭: ${EL5[lo[0].i].n} — 비면 ${EL5[lo[0].i].g}\n개선 우선순위: ` +
      lo.map((x, k) => `${k + 1}. ${EL5[x.i].n} → ${EL5[x.i].t}`).join(" / ") +
      "\n";
  t += `검토 주기 ${d.cyc.filter(Boolean).length}/6 · 경영 방식 통합 ${d.biz.filter(Boolean).length}/7\n`;
  if (d.hist.length) t += `이력 ${d.hist.length}건, 직전 ${d.hist[d.hist.length - 1].d}\n`;
  return t;
}

function progress(d: Ch5Data): number {
  return (d.a.filter(Boolean).length + d.cyc.filter(Boolean).length * 0.5 + d.biz.filter(Boolean).length * 0.5) / (N5 + 6.5);
}

function sample(): Ch5Data {
  const d = new Date();
  d.setMonth(d.getMonth() - 3);
  const prevDate = d.toISOString().slice(0, 10);
  return {
    a: [
      4, 4, 3, 4, 4, // 1. 리더십 (3.8)
      3, 2, 3, 2, 3, // 2. 직원 참여 (2.6 — 갭)
      4, 3, 3, 3, 3, // 3. 식별·평가 (3.2)
      3, 3, 4, 3, 2, // 4. 예방·통제 (3.0)
      4, 3, 4, 3, 4, // 5. 교육·훈련 (3.6)
      3, 2, 3, 2, 3, // 6. 성과·측정 (2.6 — 갭)
    ],
    cyc: [1, 1, 1, 1, 0, 0],
    biz: [1, 1, 0, 1, 0, 1, 0],
    hist: [
      { d: prevDate, avg: [3.4, 2.2, 2.8, 2.8, 3.2, 2.2] },
      { d: today(), avg: [3.8, 2.6, 3.2, 3.0, 3.6, 2.6] },
    ],
  };
}

export const ch05: ChapterModule<Ch5Data> = { no: 5, defaults, normalize, toText, progress, sample };

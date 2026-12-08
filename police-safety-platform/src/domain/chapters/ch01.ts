/* 제1장 안전 인식의 정의 */
import type { Cfg } from "../config";
import { type ChapterModule, type Tone, isObj, num, numArr, str } from "./types";

export const B1 = [
  "조직 안에서 믿고 물어볼 수 있는 안전 전문가로 인정받는다",
  "말과 글로 분명하게 소통한다",
  "여러 부서와 긍정적인 관계를 맺고 있다",
  "전문가다운 이미지와 태도를 보인다",
  "누구나 편하게 찾아올 수 있는 대인 관계 기술이 있다",
  "기관과 기관의 현안을 잘 이해하고 있다",
  "위험 정보를 모든 계층이 이해할 수 있는 형태로 전달한다",
  "충분한 조사와 최신 정보를 근거로 권고한다",
  "지침을 낼 때 위험평가에 근거한 대안도 함께 내놓는다",
];
export const QN = ["", "Ⅰ 즉시 실행", "Ⅱ 계획·결정", "Ⅲ 위임", "Ⅳ 삭제"];
export const QD = ["", "긴급·중요", "비긴급·중요", "긴급·비중요", "비긴급·비중요"];
export const P1: [string, string, string][] = [
  ["위험이 보이면 먼저 멈추게 한다", "일이 되게 만든다", "멈추는 이유와 함께 언제, 어떤 조건이면 재개할 수 있는지 같이 제시하세요."],
  ["위험을 줄이려 한다", "성과를 위해 위험을 감수한다", "줄일 위험과 남는 위험, 감수했을 때의 손실 규모를 함께 보여 주세요."],
  ["문제를 고치려면 비용이 든다고 말한다", "예산 안에서 비용을 통제해야 한다", "비용만 말하지 말고 피할 수 있는 손실, 더 싼 대안과 나란히 비교하세요."],
  ["관리 체계의 결함을 지적한다", "성과와 평판을 인정받고 싶어 한다", "결함 지적보다 개선했을 때 리더십이 얻는 성과로 바꿔 말하세요."],
  ["기준과 규정에 기댄다", "목표를 위해 규칙을 유연하게 적용한다", "규정을 인용하기 전에 규정의 목적과 현장 사정을 먼저 확인하세요."],
  ["규정 준수와 통제를 추구한다", "틀을 벗어난 창의적 해법을 원한다", "통제 요구와 함께 실행 가능한 대안을 두 가지 이상 내놓으세요."],
];
export const INV: [string, string[]][] = [
  ["조직 내 위치", ["조직도에서 내 위치와 보고 대상이 분명하다", "소속 부서가 안전 업무를 하기에 알맞다"]],
  ["사무 공간", ["리더십 가까이에 자리가 있다", "직원이 안전 문제로 쉽게 찾아올 수 있다", "다른 부서와 같은 수준의 장비와 공간을 갖췄다", "업무와 문서 보관에 공간이 충분하다"]],
  ["정리 상태", ["사무 공간이 전문가다운 인상을 준다", "문서·자료·매뉴얼이 체계적으로 정리돼 있다"]],
  ["기술", ["업무에 필요한 기술을 잘 다룬다", "최신 장비와 소프트웨어를 쓸 수 있다"]],
  ["계획·예산", ["안전 업무의 의무와 요구에 맞는 예산이 있다", "기관의 사업 계획 회의에 참여한다"]],
  ["글쓰기·말하기", ["리더십이 원하는 형식으로 제때 보고한다", "리더십과 직원 앞에서 자신 있게 발표한다", "글쓰기 능력이 탄탄하다", "리더십과 같은 언어로 이야기한다"]],
  ["이미지", ["복장과 외모가 전문가답다", "동료·전문가·리더로 보인다"]],
  ["평판", ["문제를 해결하는 사람으로 알려져 있다", "요청에 빠르게 응한다", "다가가기 쉬운 사람이다", "지식이 풍부하다고 평가받는다"]],
  ["소통", ["기관 안의 인맥이 넓다", "내 소통 방식이 리더십과 잘 맞는다", "업무 소통과 리더십 회의에 포함된다", "행정 지원 직원과 관계가 좋다"]],
];
export const INVN = INV.reduce((a, x) => a + x[1].length, 0);

export interface Ch1Task {
  n: string;
  /** 사분면 1~4 */
  q: number;
  /** 0 예상, 1 돌발 */
  u: number;
  /** 시간(문자열 입력 유지) */
  h: string;
}
export interface Ch1Data {
  self: number[];
  oth: number[];
  tasks: Ch1Task[];
  bel: number[];
  inv: number[];
}

const defaults = (): Ch1Data => ({
  self: Array(9).fill(0),
  oth: Array(9).fill(0),
  tasks: [],
  bel: Array(6).fill(-1),
  inv: Array(INVN).fill(-1),
});

function normalize(raw: unknown): Ch1Data {
  const o = isObj(raw) ? raw : {};
  return {
    self: numArr(o.self, 9, 0),
    oth: numArr(o.oth, 9, 0),
    tasks: Array.isArray(o.tasks)
      ? o.tasks.filter(isObj).map((t) => ({ n: str(t.n), q: num(t.q, 2), u: num(t.u, 0), h: str(t.h) }))
      : [],
    bel: numArr(o.bel, 6, -1),
    inv: numArr(o.inv, INVN, -1),
  };
}

export function gapLevel(v: number, cfg: Cfg): [Tone, string] {
  const a = Math.abs(v);
  return a >= cfg.gapBig ? ["bad", "큰 차이"] : a >= cfg.gapWarn ? ["warn", "주의"] : ["ok", "일치"];
}
export function gapText(v: number): string {
  return v > 0
    ? "우리는 스스로를 높게 보지만, 다른 부서는 그만큼 보지 않을 거라고 짐작합니다. 짐작이 맞는지 다른 부서에 직접 물어 확인하세요."
    : "다른 부서가 우리를 더 높게 볼 거라고 짐작합니다. 실제로 그런지 확인하고, 맞다면 이 강점을 협업 요청에 활용하세요.";
}
export function q2Comment(r: number, cfg: Cfg): [Tone, string] {
  return r >= cfg.q2Hi
    ? ["ok", "예방·전략 활동에 시간이 확보돼 있습니다. 이 비중을 지킬 고정 일정을 정해 두세요."]
    : r >= cfg.q2Mid
      ? ["warn", "급한 일에 밀리기 시작했습니다. 위험평가·작업위험분석·비상계획에 주 1회 고정 시간을 먼저 배정하세요."]
      : ["bad", "사후 대응에 시간이 쏠려 있습니다. Ⅲ(위임)·Ⅳ(삭제) 업무부터 줄여 Ⅱ분면으로 옮기세요."];
}

export interface Ch1Analysis {
  gaps: { i: number; v: number }[];
  top: { i: number; v: number }[];
  quad: number[];
  total: number;
  unexpected: number;
  q2Ratio: number | null;
  unexpRatio: number | null;
  often: number[];
  some: number;
  belAnswered: number;
  areas: { n: string; k: number; t: number; p: number | null }[];
  invAnswered: number;
  invPct: number | null;
}

export function analyze1(d: Ch1Data): Ch1Analysis {
  const gaps: { i: number; v: number }[] = [];
  B1.forEach((_, i) => {
    if (d.self[i] && d.oth[i]) gaps.push({ i, v: d.self[i] - d.oth[i] });
  });
  const top = gaps
    .filter((x) => x.v)
    .sort((a, b) => Math.abs(b.v) - Math.abs(a.v) || b.v - a.v)
    .slice(0, 3);
  const quad = [0, 0, 0, 0, 0];
  let total = 0,
    unexpected = 0;
  d.tasks.forEach((t) => {
    const h = parseFloat(t.h) || 0;
    if (h > 0) {
      quad[t.q] += h;
      total += h;
      if (t.u) unexpected += h;
    }
  });
  const often = d.bel.map((v, i) => (v === 2 ? i : -1)).filter((i) => i >= 0);
  let o = 0;
  const areas = INV.map(([n, it]) => {
    let s = 0,
      k = 0;
    it.forEach(() => {
      const v = d.inv[o++];
      if (v >= 0) {
        s += v;
        k++;
      }
    });
    return { n, k, t: it.length, p: k ? (s / (k * 2)) * 100 : null };
  });
  const invAnswered = d.inv.filter((v) => v >= 0).length;
  const isum = d.inv.reduce((a, v) => a + (v > 0 ? v : 0), 0);
  return {
    gaps,
    top,
    quad,
    total,
    unexpected,
    q2Ratio: total ? (quad[2] / total) * 100 : null,
    unexpRatio: total ? (unexpected / total) * 100 : null,
    often,
    some: d.bel.filter((v) => v === 1).length,
    belAnswered: d.bel.filter((v) => v >= 0).length,
    areas,
    invAnswered,
    invPct: invAnswered ? (isum / (invAnswered * 2)) * 100 : null,
  };
}

function toText(d: Ch1Data, cfg: Cfg): string {
  const R = analyze1(d);
  let t = `■ 제1장 안전 인식의 정의\n[안전 브랜드 갭 = 우리 평가 − 타 부서 시선(우리의 추정)] ${R.gaps.length}/9 문항 입력\n`;
  R.top.forEach((x) => (t += `- ${gapLevel(x.v, cfg)[1]} | ${B1[x.i]} (${x.v > 0 ? "+" : ""}${x.v})\n`));
  if (!R.top.length) t += "- 큰 차이 없음\n";
  t +=
    "[시간 배분] " +
    (R.total && R.q2Ratio != null && R.unexpRatio != null
      ? `전체 ${R.total}h · Ⅰ ${R.quad[1]} / Ⅱ ${R.quad[2]} / Ⅲ ${R.quad[3]} / Ⅳ ${R.quad[4]}h · Ⅱ분면 ${R.q2Ratio.toFixed(0)}% · 돌발 ${R.unexpRatio.toFixed(0)}%\n- ${q2Comment(R.q2Ratio, cfg)[1]}\n`
      : "미입력\n");
  t +=
    "[자주 부딪히는 신념] " +
    (R.often.length
      ? "\n" + R.often.map((i) => `- ${P1[i][0]} ↔ ${P1[i][1]}: ${P1[i][2]}`).join("\n") + "\n"
      : R.belAnswered
        ? "없음\n"
        : "미입력\n");
  t +=
    "[인식 자가 점검] " +
    (R.invPct == null
      ? "미입력\n"
      : R.invPct.toFixed(0) + "% · " + R.areas.map((a) => a.n + " " + (a.p == null ? "–" : a.p.toFixed(0) + "%")).join(", ") + "\n");
  return t;
}

function progress(d: Ch1Data): number {
  const n =
    d.self.filter(Boolean).length +
    d.oth.filter(Boolean).length +
    d.bel.filter((v) => v >= 0).length +
    d.inv.filter((v) => v >= 0).length +
    (d.tasks.some((t) => parseFloat(t.h) > 0) ? 1 : 0);
  const T = 18 + 6 + INVN + 1;
  return n ? n / T : 0;
}

function sample(d: Ch1Data): Ch1Data {
  return {
    ...d,
    tasks: [
      { n: "(예시) 112 출동 현장 안전 확인 지원", q: 1, u: 1, h: "6" },
      { n: "(예시) 순찰차·보호장구 점검 계획 수립", q: 2, u: 0, h: "4" },
      { n: "(예시) 서장 지시 자료 급히 작성", q: 3, u: 1, h: "5" },
      { n: "(예시) 업무와 무관한 메일·메신저 확인", q: 4, u: 0, h: "3" },
      { n: "(예시) 공상 사례 분석과 예방 교육 준비", q: 2, u: 0, h: "3" },
    ],
  };
}

export const ch01: ChapterModule<Ch1Data> = { no: 1, defaults, normalize, toText, progress, sample };

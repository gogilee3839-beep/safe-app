/* 제9장 위험 인식 — 카드형 위험 자기평가 */
import type { Tone } from "./types";
import { type ChapterModule, isObj, num, numArr, str, strArr, today } from "./types";

type Axis = "P" | "S" | "F";
export const TB9: Record<Axis, string[]> = { P: ["낮음", "있음", "매우 높음"], S: ["경미", "중대", "심각"], F: ["드물게", "가끔", "자주"] };
export const MX9 = [
  [1, 1, 2],
  [1, 2, 3],
  [2, 3, 3],
];
export const TBH9: Record<Axis, string[]> = {
  P: ["드물지만 다칠 수 있음", "전에 사고·부상이 있었음", "피해가 거의 확실함"],
  S: ["가벼운 상처, 응급처치 불필요", "치료가 필요한 부상", "중상·영구 장애 가능"],
  F: ["하루 1회 미만", "하루 3회 이하", "하루 3회 넘게"],
};
/** [코드, 이름, 톤] */
export const G3: [string, string, Tone][] = [["1", "낮은 위험", "ok"], ["2", "주의하며 진행", "warn"], ["3", "중단", "bad"]];
export const G4: [string, string, Tone][] = [["낮음", "낮음", "ok"], ["중간", "중간", "warn"], ["높음", "높음", "bad"], ["매우 높음", "매우 높음", "bad"]];
export const R3 = ["통제 수단이 갖춰져 있으면 작업한다.", "상사와 위험을 함께 짚고 해결책을 찾은 뒤 주의하며 진행한다.", "작업을 멈추고, 해결책과 통제 방법이 합의될 때까지 해당 수준의 리더와 상의한다."];
export const R4 = ["정해진 통제 수단을 지키며 작업한다.", "작업 전 통제 수단을 다시 확인하고 동료와 공유한다.", "상사와 협의해 통제를 보강하기 전에는 시작하지 않는다.", "즉시 중단하고 상위 리더에게 보고한다."];
export const DL9: Record<Axis, string[]> = { P: ["거의 없음", "낮음", "보통", "높음", "매우 높음"], S: ["무시 가능", "경미", "보통", "중대", "치명"], F: ["드물게", "가끔", "자주", "매우 자주", "상시"] };
export const SQ9 = ["이 작업의 무엇이 나나 동료를 다치게 할 수 있나", "작업 중 다치지 않으려면 어떻게 해야 하나", "다친다면 얼마나 심각할까", "실제로 일어날 가능성은 얼마나 될까", "더 알아야 할 정보와 해야 할 조치는 무엇인가"];
export const AG9 = ["상사와 합의함", "합의 안 됨", "아직 상의 전"];
export const IN9 = ["다른 안전 양식·지침을 이끄는 조직의 공식 가치는?", "조직이 받아들이는 위험 수준은?", "조직 안의 위험 이해 수준은?", "위험 감수 판단에 영향을 주는 조직 요인은?", "최근 2년간 추진한 사업은 몇 개이며 개선이었나, 유행이었나?", "이번 도구가 ‘한철 유행’이 되지 않게 할 방법은?", "다른 부서가 낸 위험 자료와 겹치거나 부딪히는 점은?", "비슷한 시도가 어떤 반응(열광·인내·무관심·적대)을 받았나?", "전체 확대 전에 시범 운영을 하나?", "과거 어떤 시도가 도입에 걸림돌이 되었나?", "도입을 가장 잘 도와줄 사람은 누구인가?", "모든 계층 교육의 가장 큰 장애는?", "어떤 소개 자료와 소통 방식이 필요한가?", "도구의 가치를 경영진과 직원에게 어떻게 알릴까?", "사용을 의무화하면 도움이 될까, 방해가 될까?", "현재 안전 관리 체계와 함께 쓸 수 있나?"];

export interface Ch9Custom {
  nP: number;
  nS: number;
  nF: number;
  lP: string;
  lS: string;
  lF: string;
  cut: number[];
  r4: string[];
}
export interface Ch9History {
  d: string;
  t: string;
  pl: string;
  sl: string;
  fl: string;
  sc: number;
  gl: string;
  gc: Tone;
  rc: string;
  ag: string;
  ct: string;
  md: string;
  top: number;
}
export interface Ch9Data {
  /** 0 교재 3×3, 1 우리 조 척도 */
  mode: number;
  task: string;
  p: number;
  s: number;
  f: number;
  up1: number;
  unsure: number;
  agree: number;
  ctrl: string;
  sq: number[];
  r3: string[];
  cu: Ch9Custom;
  hist: Ch9History[];
  intro: string[];
}

const defCustom = (): Ch9Custom => ({ nP: 5, nS: 5, nF: 3, lP: DL9.P.join("\n"), lS: DL9.S.join("\n"), lF: DL9.F.slice(0, 3).join("\n"), cut: [10, 25, 45], r4: R4.slice() });

const defaults = (): Ch9Data => ({
  mode: 0, task: "", p: -1, s: -1, f: -1, up1: 0, unsure: 0, agree: -1, ctrl: "",
  sq: [0, 0, 0, 0, 0], r3: R3.slice(), cu: defCustom(), hist: [], intro: IN9.map(() => ""),
});

export function levels9(d: Pick<Ch9Data, "mode" | "cu">): [number, number, number] {
  return d.mode ? [d.cu.nP, d.cu.nS, d.cu.nF].map(Number) as [number, number, number] : [3, 3, 3];
}

function normalize(raw: unknown): Ch9Data {
  const o = isObj(raw) ? raw : {};
  const dc = defCustom();
  const cu0 = isObj(o.cu) ? o.cu : {};
  const cu: Ch9Custom = {
    nP: num(cu0.nP, dc.nP), nS: num(cu0.nS, dc.nS), nF: num(cu0.nF, dc.nF),
    lP: str(cu0.lP, dc.lP), lS: str(cu0.lS, dc.lS), lF: str(cu0.lF, dc.lF),
    cut: numArr(cu0.cut ?? dc.cut, 3, 0), r4: Array.isArray(cu0.r4) ? strArr(cu0.r4, 4) : dc.r4,
  };
  const d: Ch9Data = {
    mode: num(o.mode, 0), task: str(o.task), p: num(o.p, -1), s: num(o.s, -1), f: num(o.f, -1),
    up1: num(o.up1, 0), unsure: num(o.unsure, 0), agree: num(o.agree, -1), ctrl: str(o.ctrl),
    sq: numArr(o.sq, 5, 0), r3: Array.isArray(o.r3) ? strArr(o.r3, 3) : R3.slice(), cu,
    hist: Array.isArray(o.hist)
      ? o.hist.filter(isObj).map((h) => ({
          d: str(h.d), t: str(h.t), pl: str(h.pl), sl: str(h.sl), fl: str(h.fl), sc: num(h.sc, 0),
          gl: str(h.gl), gc: (str(h.gc) || "mut") as Tone, rc: str(h.rc), ag: str(h.ag), ct: str(h.ct), md: str(h.md), top: num(h.top, 0),
        }))
      : [],
    intro: strArr(o.intro, IN9.length),
  };
  const n = levels9(d);
  (["p", "s", "f"] as const).forEach((k, i) => {
    if (d[k] >= n[i]) d[k] = -1;
  });
  return d;
}

export function labels9(d: Ch9Data, K: Axis): string[] {
  if (!d.mode) return TB9[K];
  const n = +d.cu[`n${K}`];
  const L = String(d.cu[`l${K}`] || "").split("\n").map((x) => x.trim()).filter(Boolean);
  return Array.from({ length: n }, (_, i) => L[i] || `${i + 1}단계`);
}

export function maxScore9(d: Ch9Data): number {
  const n = levels9(d);
  return n[0] * n[1] * n[2];
}

export interface Ch9Eval {
  score: number;
  g: number;
  G: [string, string, Tone];
  rec: string;
  top: boolean;
  bump?: boolean;
}

export function evaluate9(d: Ch9Data, p = d.p, s = d.s, f = d.f): Ch9Eval | null {
  if (p < 0 || s < 0 || f < 0) return null;
  if (!d.mode) {
    const pp = d.up1 && f === 2 ? Math.min(2, p + 1) : p;
    const code = MX9[s][pp];
    return { score: code, g: code - 1, G: G3[code - 1], rec: d.r3[code - 1] || R3[code - 1], top: code === 3, bump: pp !== p };
  }
  const sc = (p + 1) * (s + 1) * (f + 1);
  let g = 0;
  d.cu.cut.map(Number).forEach((x) => {
    if (sc >= x) g++;
  });
  return { score: sc, g, G: G4[g], rec: d.cu.r4[g] || R4[g], top: g === 3 };
}

export function cutsValid9(d: Ch9Data): boolean {
  const k = d.cu.cut.map(Number);
  return k[0] > 1 && k[0] < k[1] && k[1] < k[2] && k[2] <= maxScore9(d);
}

/** 현재 카드를 이력 한 건으로. 입력이 부족하면 null */
export function record9(d: Ch9Data, date = today()): Ch9History | null {
  const R = evaluate9(d);
  if (!d.task.trim() || !R) return null;
  const L = [labels9(d, "P"), labels9(d, "S"), labels9(d, "F")];
  return {
    d: date, t: d.task.trim(), pl: L[0][d.p], sl: L[1][d.s], fl: L[2][d.f], sc: R.score,
    gl: d.mode ? R.G[1] : R.G[0] + " " + R.G[1], gc: R.G[2], rc: R.rec,
    ag: d.agree >= 0 ? AG9[d.agree] : "-", ct: d.ctrl.trim(), md: d.mode ? "우리 조 척도" : "교재 3×3", top: R.top ? 1 : 0,
  };
}

export function resetCard9(d: Ch9Data): Ch9Data {
  return { ...d, task: "", p: -1, s: -1, f: -1, unsure: 0, agree: -1, ctrl: "", sq: [0, 0, 0, 0, 0] };
}

export function csv9(d: Ch9Data): string {
  const q = (v: unknown) => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
  let t = "날짜,작업,발생 가능성,심각도,빈도,점수,등급,권고 조치,상사 합의,통제 방법,기준\n";
  d.hist.forEach((h) => {
    t += [h.d, h.t, h.pl, h.sl, h.fl, h.sc, h.gl, h.rc, h.ag, h.ct, h.md].map(q).join(",") + "\n";
  });
  return t;
}

function toText(d: Ch9Data): string {
  let t = "■ 제9장 위험 인식 — 카드형 위험 자기평가\n";
  t += `[기준] ${d.mode ? `우리 조 척도(점수=가능성×심각도×빈도, 최대 ${maxScore9(d)}; 중간≥${d.cu.cut[0]}, 높음≥${d.cu.cut[1]}, 매우 높음≥${d.cu.cut[2]})` : "교재 3×3 위험 코드(1 녹색 진행 · 2 황색 주의 · 3 적색 중단)"}\n`;
  (d.mode ? G4.map((g, i) => [g[1], d.cu.r4[i]]) : G3.map((g, i) => ["등급 " + g[0], d.r3[i]])).forEach((x) => {
    t += `- ${x[0]}: ${x[1]}\n`;
  });
  t += "\n[평가 이력 CSV]\n" + csv9(d);
  const ni = d.intro.filter((x) => x.trim()).length;
  if (ni) {
    t += "\n[도입 준비]\n";
    IN9.forEach((q, i) => {
      if (d.intro[i].trim()) t += `- ${q} ${d.intro[i].trim()}\n`;
    });
  }
  return t;
}

function progress(d: Ch9Data): number {
  return Math.min(1, Math.min(0.6, d.hist.length * 0.15) + d.sq.filter(Boolean).length * 0.04 + d.intro.filter((x) => x.trim()).length * 0.0125);
}

function sample(d: Ch9Data): Ch9Data {
  const makeHist = (task: string, p: number, s: number, f: number, ctrl: string, agree: number) =>
    record9({ ...d, task, p, s, f, ctrl, agree })!;
  return {
    ...d,
    mode: 0,
    task: "(예시) 심야 주취자 신고 2인 현장 출동",
    p: 1,
    s: 2,
    f: 1,
    agree: 0,
    ctrl: "(예시) 방검복 착용, 도착 전 상황실 흉기 여부 확인, 2인 동시 진입",
    sq: [1, 1, 1, 1, 0],
    hist: [
      makeHist("(예시) 야간 간선도로 음주단속", 2, 2, 2, "(예시) 전방 100m LED 경광등·라바콘·신호수 배치", 0),
      makeHist("(예시) 피의자 체포영장 집행 및 호송", 1, 2, 1, "(예시) 3인 이상 출동, 신체 검색 및 2인 이상 동승 호송", 0),
      makeHist("(예시) 교대 전 순찰차·보호장구 점검", 0, 1, 2, "(예시) 점검표 확인 및 이상 시 예비 차량 교체", 0),
    ],
  };
}

export const ch09: ChapterModule<Ch9Data> = { no: 9, defaults, normalize, toText, progress, sample };

/* 제6장 안전 프로세스 수립하기 */
import { type ChapterModule, isObj, num, str, strArr } from "./types";

export const ST6 = ["시작 전", "진행 중", "완료", "보류"];
export const PD6 = ["계획(P)", "실행(D)", "점검(C)", "조치(A)"];
export const SW6: [Sw, string, string][] = [
  ["S", "강점", "내부 · 긍정"],
  ["W", "약점", "내부 · 부정"],
  ["O", "기회", "외부 · 긍정"],
  ["T", "위협", "외부 · 부정"],
];
export const CX6: [Cx, Sw, Sw, string][] = [
  ["SO", "S", "O", "강점으로 기회를 살린다"],
  ["ST", "S", "T", "강점으로 위협을 줄인다"],
  ["WO", "W", "O", "약점을 보완해 기회를 잡는다"],
  ["WT", "W", "T", "약점과 위협을 함께 줄인다"],
];
export type Sw = "S" | "W" | "O" | "T";
export type Cx = "SO" | "ST" | "WO" | "WT";

export interface Task6 {
  t: string;
  o: string;
  s: string;
  e: string;
  r: string;
  st: number;
  pd: number;
  ob: string;
}
export interface Strategy6 {
  a: string;
  b: string;
  t: string;
}
export interface Ch6Data {
  pu: string;
  ev: string;
  mt: string;
  cm: { w: string; h: string; f: string };
  tasks: Task6[];
  sw: Record<Sw, string> & { x: Record<Cx, Strategy6[]> };
  fb: { head: string; cats: [string, string][] };
  why: { c: string; w: string[]; fix: string };
}

export const newTask6 = (): Task6 => ({ t: "", o: "", s: "", e: "", r: "", st: 0, pd: 0, ob: "" });
const defaults = (): Ch6Data => ({
  pu: "",
  ev: "",
  mt: "",
  cm: { w: "", h: "", f: "" },
  tasks: [],
  sw: { S: "", W: "", O: "", T: "", x: { SO: [], ST: [], WO: [], WT: [] } },
  fb: { head: "", cats: [["사람", ""], ["절차", ""], ["장비", ""], ["환경", ""], ["관리", ""], ["정보", ""]] },
  why: { c: "", w: ["", "", "", "", ""], fix: "" },
});

function normalize(raw: unknown): Ch6Data {
  const o = isObj(raw) ? raw : {};
  const D = defaults();
  const cm = isObj(o.cm) ? o.cm : {};
  const sw = isObj(o.sw) ? o.sw : {};
  const x = isObj(sw.x) ? sw.x : {};
  const fb = isObj(o.fb) ? o.fb : {};
  const why = isObj(o.why) ? o.why : {};
  const strat = (v: unknown) => (Array.isArray(v) ? v.filter(isObj).map((e) => ({ a: str(e.a), b: str(e.b), t: str(e.t) })) : []);
  return {
    pu: str(o.pu),
    ev: str(o.ev),
    mt: str(o.mt),
    cm: { w: str(cm.w), h: str(cm.h), f: str(cm.f) },
    tasks: Array.isArray(o.tasks) ? o.tasks.filter(isObj).map((t) => ({ t: str(t.t), o: str(t.o), s: str(t.s), e: str(t.e), r: str(t.r), st: num(t.st, 0), pd: num(t.pd, 0), ob: str(t.ob) })) : [],
    sw: { S: str(sw.S), W: str(sw.W), O: str(sw.O), T: str(sw.T), x: { SO: strat(x.SO), ST: strat(x.ST), WO: strat(x.WO), WT: strat(x.WT) } },
    fb: { head: str(fb.head), cats: Array.isArray(fb.cats) ? fb.cats.filter(Array.isArray).map((k) => [str(k[0]), str(k[1])] as [string, string]) : D.fb.cats },
    why: { c: str(why.c), w: strArr(why.w, 5), fix: str(why.fix) },
  };
}

export const lines6 = (t: string) => String(t || "").split("\n").map((x) => x.trim()).filter(Boolean);
export const time6 = (s: string) => (s ? new Date(s + "T00:00:00").getTime() : NaN);

export function analyze6(d: Ch6Data, now = Date.now()) {
  const T = d.tasks.filter((t) => t.t.trim()),
    cnt = [0, 0, 0, 0],
    pd = [0, 0, 0, 0];
  T.forEach((t) => {
    cnt[t.st]++;
    pd[t.pd]++;
  });
  const od = T.filter((t) => t.e && time6(t.e) < now && t.st !== 2);
  const noOwn = T.filter((t) => !t.o.trim()),
    bad = T.filter((t) => t.s && t.e && time6(t.e) < time6(t.s));
  const cx = CX6.reduce((a, k) => a + d.sw.x[k[0]].filter((e) => e.t.trim()).length, 0),
    swn = SW6.map((k) => lines6(d.sw[k[0]]).length);
  const fc = d.fb.cats.map((k) => ({ n: k[0] || "범주", k: lines6(k[1]).length })),
    fbn = fc.reduce((a, x) => a + x.k, 0),
    top = fc.slice().sort((a, b) => b.k - a.k)[0];
  return { T, cnt, pd, od, noOwn, bad, cx, swn, fc, fbn, top };
}

/** 5 Whys 출발 원인 후보 (피쉬본 원인) */
export const whyCandidates = (d: Ch6Data) => d.fb.cats.flatMap((k) => lines6(k[1]).map((x) => (k[0] || "범주") + " · " + x));

export function whyNote(d: Ch6Data): string {
  const n = d.why.w.filter((x) => x.trim()).length;
  if (!d.why.c) return "";
  return n < 5 ? `‘왜’ ${n}/5 — ` + (n < 3 ? "아직 겉으로 드러난 원인에 머물러 있을 수 있습니다." : "조금 더 물어 시스템 쪽 원인까지 내려가 보세요.") : "다섯 번까지 물었습니다. 마지막 답이 사람 탓이 아니라 절차·시스템을 가리키는지 확인하세요.";
}

function toText(d: Ch6Data): string {
  const R = analyze6(d);
  let t = `■ 제6장 안전 프로세스 수립하기\n[조치 계획] 목적: ${d.pu || "-"} / 성공의 증거: ${d.ev || "-"} / 평가 과정: ${d.mt || "-"}\n소통: ${d.cm.w || "-"} · ${d.cm.h || "-"} · ${d.cm.f || "-"}\n`;
  R.T.forEach((k, i) => {
    const od = k.e && time6(k.e) < Date.now() && k.st !== 2;
    t += `  ${i + 1}. [${ST6[k.st]}${od ? "·지연" : ""}/${PD6[k.pd]}] ${k.t} | 담당 ${k.o || "-"} | ${k.s || "?"} ~ ${k.e || "?"} | 자원 ${k.r || "-"} | 장애 ${k.ob || "-"}\n`;
  });
  t += "[SWOT]\n" + SW6.map((k) => `${k[1]}: ${lines6(d.sw[k[0]]).join(", ") || "-"}`).join("\n") + "\n";
  CX6.forEach((k) =>
    d.sw.x[k[0]].forEach((e) => {
      if (e.t.trim() || e.a || e.b) t += `${k[0]} (${e.a || "?"} × ${e.b || "?"}): ${e.t || "(전략 미작성)"}\n`;
    }),
  );
  t += `[피쉬본] 문제: ${d.fb.head || "-"}\n` + d.fb.cats.map((k) => `- ${k[0]}: ${lines6(k[1]).join(", ") || "-"}`).join("\n") + "\n";
  if (d.why.c) t += `[5 Whys] 출발: ${d.why.c}\n` + d.why.w.map((w, i) => (w.trim() ? `  왜${i + 1}: ${w}` : "")).filter(Boolean).join("\n") + `\n  대책: ${d.why.fix || "-"}\n`;
  return t;
}

function progress(d: Ch6Data): number {
  const R = analyze6(d);
  return Math.min(1, Math.min(0.4, R.T.length * 0.1) + (R.T.some((t) => t.s && t.e) ? 0.1 : 0) + Math.min(0.2, R.cx * 0.07) + Math.min(0.2, R.fbn * 0.04) + (d.why.w.filter((x) => x.trim()).length >= 3 ? 0.1 : 0));
}

const rel = (n: number) => {
  const x = new Date();
  x.setDate(x.getDate() + n);
  return x.toISOString().slice(0, 10);
};

function sample(d: Ch6Data): Ch6Data {
  return {
    ...d,
    pu: d.pu || "(예시) 112 출동 작업위험분석을 지구대 현장에서 실제로 쓰이게 한다",
    tasks: [
      { t: "(예시) 분석할 출동 유형 선정", o: "(예시) 경무과 안전 담당", s: rel(-40), e: rel(-20), r: "", st: 2, pd: 0, ob: "" },
      { t: "(예시) 지구대 팀원 면담", o: "(예시) 순찰팀장", s: rel(-25), e: rel(-5), r: "(예시) 2명", st: 1, pd: 1, ob: "(예시) 교대 근무로 면담 시간 확보 어려움" },
      { t: "(예시) 작업위험분석 초안 작성", o: "", s: rel(-3), e: rel(25), r: "", st: 1, pd: 1, ob: "" },
      { t: "(예시) 현장 사용 점검", o: "(예시) 지구대장", s: rel(25), e: rel(45), r: "", st: 0, pd: 2, ob: "" },
    ],
  };
}

export const ch06: ChapterModule<Ch6Data> = { no: 6, defaults, normalize, toText, progress, sample };

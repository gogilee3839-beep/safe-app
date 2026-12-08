/* 제13장 안전 교육 요구 분석 */
import { type ChapterModule, type Tone, isObj, num, str } from "./types";

export type TqKey = "k" | "d" | "o" | "c" | "b";
export const TQ13: [TqKey, string, string][] = [
  ["k", "할 줄 아는데 안 하는가?", "목숨이 걸렸다면 해낼 수 있는가로 생각하세요."],
  ["d", "전에 해 본 적이 있는가?", "예전에 제대로 해낸 적이 있나요?"],
  ["o", "자주 하는 일인가?", "드물게 하는 일은 실력이 녹슬기 쉽습니다."],
  ["c", "결과가 있는가?", "제대로 하면 인정받고, 안 하면 무언가 달라지나요?"],
  ["b", "장애가 있는가?", "시간·도구·인력·절차·환경이 가로막고 있나요?"],
];
export const TY13 = ["신규·전입·계약직 오리엔테이션", "표준 작업 절차(JHA)", "위험 인식·통제", "법정 의무교육", "비상 대응·훈련", "부상·사고 예방"];
export const TG13 = ["신규·계약·임시직", "고위험 구역 근무자", "관리자·감독자", "직무·공정 변경자", "전 직원"];
export const ME13: [string, number][] = [["강의", 5], ["읽기 자료", 10], ["매뉴얼·유인물", 10], ["이러닝", 20], ["영상·시청각", 20], ["시연 보여 주기", 30], ["사례 연구", 50], ["소그룹 토론", 50], ["브레인스토밍", 50], ["질문·답변", 50], ["1:1 대화", 50], ["현장 실습", 75], ["실제 장비·도구로 연습", 75], ["역할극·모의 훈련", 75], ["동료 가르치기", 90], ["그림으로 시연 후 바로 적용", 90]];
const KW13: [RegExp, number][] = [[/신규|신입|전입|오리엔테이션|계약/, 0], [/비상|대피|소방|화재|재난\s*대응|모의\s*훈련|응급/, 4], [/법정|산업안전보건|정기\s*안전|관리감독자|의무/, 3], [/위험성\s*평가|유해|위험\s*인식|보호구/, 2], [/작업|절차|장비|운전|JHA|매뉴얼/, 1], [/사고|부상|재해|근골격/, 5]];
const VG13 = /(이해|알게|안다|알고|인식|숙지|익힌|익히|파악|배운|배우|중요성|느낀|깨닫)/;

export interface Objective13 {
  c: string;
  b: string;
  s: string;
}
export interface Problem13 {
  t: string;
  who: string;
  a: Record<TqKey, number>;
  nt: string;
  ty: number;
  tg: number[];
  me: number[];
  obj: Objective13[];
}
export interface Ch13Data {
  tab: number;
  probs: Problem13[];
  sel: number;
  man: string;
  ml: { n: string; ty: number }[];
}

export const newProblem = (): Problem13 => ({ t: "", who: "", a: { k: -1, d: -1, o: -1, c: -1, b: -1 }, nt: "", ty: -1, tg: [], me: [], obj: [{ c: "", b: "", s: "" }] });
const defaults = (): Ch13Data => ({ tab: 0, probs: [], sel: -1, man: "", ml: [] });

function normalize(raw: unknown): Ch13Data {
  const o = isObj(raw) ? raw : {};
  const probs = Array.isArray(o.probs)
    ? o.probs.filter(isObj).map((p) => {
        const a = isObj(p.a) ? p.a : {};
        return {
          t: str(p.t),
          who: str(p.who),
          a: { k: num(a.k, -1), d: num(a.d, -1), o: num(a.o, -1), c: num(a.c, -1), b: num(a.b, -1) },
          nt: str(p.nt),
          ty: num(p.ty, -1),
          tg: Array.isArray(p.tg) ? p.tg.map((v) => num(v, 0)) : [],
          me: Array.isArray(p.me) ? p.me.map((v) => num(v, 0)) : [],
          obj: Array.isArray(p.obj) ? p.obj.filter(isObj).map((x) => ({ c: str(x.c), b: str(x.b), s: str(x.s) })) : [],
        };
      })
    : [];
  const sel = num(o.sel, -1);
  return { tab: num(o.tab, 0), probs, sel: sel >= probs.length ? -1 : sel, man: str(o.man), ml: Array.isArray(o.ml) ? o.ml.filter(isObj).map((m) => ({ n: str(m.n), ty: num(m.ty, -1) })) : [] };
}

export interface Verdict13 {
  code: string;
  train: boolean;
  cls: Tone;
  lab: string;
  msg: string;
  rec: string[];
}

/** 메이거 의사결정 트리 판정 */
export function verdict13(p: Problem13): Verdict13 | null {
  const a = p.a;
  if (a.k < 0) return null;
  if (a.k === 1) {
    if (a.c < 0 || a.b < 0) return null;
    const r: string[] = [];
    if (a.b === 1) r.push("장애 없애기(시간·도구·인력·절차 확보)");
    if (a.c === 0) r.push("결과 만들기(잘하면 인정, 안 하면 피드백·책임)");
    if (!r.length) r.push("행동 규범·동료 압력·지시 충돌 등 다른 원인 살피기(1:1 대화)");
    return { code: "nt", train: false, cls: "warn", lab: "훈련 대상 아님", msg: "할 줄 아는 일을 다시 가르쳐도 바뀌지 않습니다. 재교육 대신 아래 해결책을 쓰세요.", rec: r };
  }
  if (a.d < 0) return null;
  if (a.d === 0) return { code: "ft", train: true, cls: "bad", lab: "훈련 대상 — 공식 훈련", msg: "해 본 적이 없으니 방법을 가르쳐야 합니다.", rec: ["공식 훈련 설계(수요 유형·대상·방법·학습 목표)"] };
  if (a.o < 0) return null;
  if (a.o === 0) return { code: "pr", train: true, cls: "bad", lab: "훈련 대상 — 연습", msg: "할 줄은 알았지만 드물게 해서 녹슬었습니다. 강의보다 직접 연습이 맞습니다.", rec: ["정기 연습·모의 훈련 계획"] };
  return { code: "fb", train: false, cls: "ok", lab: "훈련보다 피드백", msg: "자주 하는데도 잘 안 된다면 가르치기보다 수행 결과를 바로 알려 주는 피드백이 필요합니다.", rec: ["현장 관찰 후 즉시 피드백, 근무 전 회의에서 짧게 강화"] };
}

/** 이 질문을 보여 줄지 (트리 경로) */
export function showQuestion(p: Problem13, k: TqKey): boolean {
  const a = p.a;
  if (k === "k") return true;
  if (k === "d") return a.k === 0;
  if (k === "o") return a.k === 0 && a.d === 1;
  return a.k === 1;
}

export function objectiveWarnings13(o: Objective13): [Tone, string][] {
  const w: [Tone, string][] = [];
  if (!o.c.trim() && !o.b.trim() && !o.s.trim()) return w;
  if (!o.c.trim()) w.push(["warn", "조건 없음"]);
  if (!o.b.trim()) w.push(["bad", "행동 없음"]);
  else if (VG13.test(o.b)) w.push(["warn", "관찰하기 어려운 동사 — ‘시연한다·작성한다·말한다’처럼 바꾸세요"]);
  if (!o.s.trim()) w.push(["warn", "기준 없음"]);
  else if (!/\d|이내|없이|모두|전부|정확|순서대로|틀림/.test(o.s)) w.push(["warn", "기준이 측정 가능하지 않음 — 시간·횟수·정확도를 넣으세요"]);
  if (!w.length) w.push(["ok", "측정 가능한 목표"]);
  return w;
}

export function guessType(n: string): number {
  for (const [r, t] of KW13) if (r.test(n)) return t;
  return -1;
}

/** 의무교육 목록 불러오기 (기존 배치는 유지) */
export function importMandatory(d: Ch13Data): Ch13Data {
  const L = d.man.split("\n").map((x) => x.split(/\t|\|/)[0].trim()).filter(Boolean);
  const old: Record<string, number> = {};
  d.ml.forEach((m) => (old[m.n] = m.ty));
  return { ...d, ml: [...new Set(L)].map((n) => ({ n, ty: old[n] != null ? old[n] : guessType(n) })) };
}

export const retention13 = (p: Problem13) => ME13.filter((_, k) => p.me[k]).reduce((a, x) => Math.max(a, x[1]), 0);
export const objectiveLine = (o: Objective13) => [o.c, o.b, o.s].map((x) => x.trim()).filter(Boolean).join(", ");

export function doc13(p: Problem13): string {
  const v = verdict13(p);
  let t = `[교육 설계] ${p.t}\n대상 문제: ${p.who || "-"}\n판정: ${v ? v.lab : "미판정"}\n수요 유형: ${p.ty >= 0 ? TY13[p.ty] : "-"}\n대상자: ${TG13.filter((_, k) => p.tg[k]).join(", ") || "-"}\n방법: ${ME13.filter((_, k) => p.me[k]).map((x) => x[0]).join(", ") || "-"}\n학습 목표:\n`;
  p.obj.forEach((o, k) => {
    if (o.b.trim()) t += `  ${k + 1}. ${objectiveLine(o)}\n`;
  });
  return t;
}

export const okObjectives = (d: Ch13Data) => d.probs.reduce((a, p) => a + p.obj.filter((o) => objectiveWarnings13(o).some((w) => w[0] === "ok")).length, 0);

function toText(d: Ch13Data): string {
  let t = "■ 제13장 안전 교육 요구 분석\n[문제 판정]\n";
  d.probs.forEach((p, i) => {
    const v = verdict13(p);
    t += `${i + 1}. ${p.t} — ${v ? v.lab : "미판정"}${v ? " → " + v.rec.join(" / ") : ""}${p.nt.trim() ? " (메모: " + p.nt.trim() + ")" : ""}\n`;
  });
  d.probs.forEach((p) => {
    const v = verdict13(p);
    if (v && v.train) t += "\n" + doc13(p);
  });
  if (d.ml.length) {
    t += "\n[의무교육 수요 유형 배치]\n";
    TY13.forEach((ty, k) => (t += `- ${ty}: ${d.ml.filter((m) => m.ty === k).map((m) => m.n).join(", ") || "(없음)"}\n`));
    const u = d.ml.filter((m) => m.ty < 0);
    if (u.length) t += `- 미배치: ${u.map((m) => m.n).join(", ")}\n`;
  }
  return t;
}

function progress(d: Ch13Data): number {
  const V = d.probs.map(verdict13).filter(Boolean);
  return Math.min(1, Math.min(0.4, V.length * 0.13) + Math.min(0.3, okObjectives(d) * 0.1) + (d.ml.length ? 0.3 : 0));
}

function sample(d: Ch13Data): Ch13Data {
  const P = (t: string, who: string, a: Record<TqKey, number>, nt: string): Problem13 => ({ ...newProblem(), t: "(예시) " + t, who: "(예시) " + who, a, nt });
  const probs = [
    P("신임 경찰관이 근무 전 테이저건 점검 절차를 모른다", "신임 지구대 경찰관", { k: 0, d: 0, o: -1, c: -1, b: -1 }, ""),
    P("모의훈련 때 다중 피해 현장 통제선 설치 순서가 뒤죽박죽이다", "경비 기동대원", { k: 0, d: 1, o: 0, c: -1, b: -1 }, ""),
    P("교통 근무자가 야간에 반사조끼를 입지 않는다", "교통 근무자", { k: 1, d: -1, o: -1, c: 1, b: 1 }, "(예시) 반사조끼 여분·건조대 확보"),
    P("상황실 근무자가 인수인계 확인 복창을 생략한다", "112상황실 교대 근무자", { k: 1, d: -1, o: -1, c: 0, b: 0 }, ""),
  ];
  const q = probs[0];
  q.ty = 1;
  q.tg = [1, 0, 0, 1, 0];
  q.me = [0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 1, 0, 0, 0];
  q.obj = [
    { c: "(예시) 근무 시작 전 장비를 인수할 때", b: "(예시) 점검표 순서대로 테이저건의 작동·잠금 상태를 확인하고 기록한다", s: "(예시) 3분 이내, 점검 항목 누락 없이" },
    { c: "", b: "(예시) 테이저건 안전의 중요성을 이해한다", s: "" },
  ];
  return { ...d, probs, man: "직장교육(정기)\n신임 경찰관 현장 적응 교육\n사격 훈련\n체포·호신술 훈련\n폭력 예방교육\n재난대응 안전한국훈련", ml: [], sel: -1, tab: 0 };
}

export const ch13: ChapterModule<Ch13Data> = { no: 13, defaults, normalize, toText, progress, sample };

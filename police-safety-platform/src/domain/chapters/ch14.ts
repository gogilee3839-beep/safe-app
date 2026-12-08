/* 제14장 안전 관리 시스템 평가 */
import type { Cfg } from "../config";
import { type ChapterModule, isObj, num, str, today } from "./types";

export const PR14 = ["경영진 리더십", "직원 참여", "위험 식별·평가", "위험 예방·통제", "정보·교육", "효과성 평가"];
export const GR14 = ["관리자", "간부", "직원"];
export const SV14 = ["모름", "전혀", "드물게", "가끔", "대체로", "항상"];
export const SQ14: [string, number][] = [["안전 목표가 달성 가능하게 정해져 있다", 0], ["관리자는 안전 문제를 꾸준히 해결한다", 0], ["직원이 안전 결정에 의견을 낼 수 있다", 1], ["위험을 보고해도 불이익이 없다", 1], ["위험 요인이 정기적으로 찾아진다", 2], ["찾은 문제가 제때 분석된다", 2], ["찾은 위험이 빨리 고쳐진다", 3], ["장비·시설이 제대로 정비된다", 3], ["안전 절차를 충분히 교육받았다", 4], ["재교육이 제공된다", 4], ["관리자의 안전 성과도 평가된다", 5], ["안전 결과에 대해 책임을 묻는다", 5]];
export const GI14 = [
  ["안전을 업무의 본질로 보는 방침이 있다", "필요한 예산·인력을 배정한다", "관리자가 스스로 규칙을 지킨다", "경영진이 안전 계획·평가에 직접 참여한다"],
  ["정책·자원 결정에 직원이 참여한다", "위험 찾기·통제 활동에 직원이 참여한다", "동료 교육과 계획 수립에 직원이 참여한다", "안전 성과 평가에 직원이 참여한다"],
  ["최근 5년 안에 기초 유해 요인 조사를 했다", "정기 자체 점검을 한다", "시설·장비·공정 변경 때 위험 분석을 한다", "사고의 근본 원인을 조사한다", "작업 위험 분석(JHA)을 한다"],
  ["공학적 통제를 먼저 검토한다", "안전 규칙·작업 관행이 효과적이다", "비상 상황에 대비돼 있다", "예방 정비를 한다", "위험 시정 현황을 추적한다"],
  ["직원이 필요한 안전 교육을 받는다", "신규 오리엔테이션에 안전 내용이 있다", "감독자가 감독 책임 교육을 받는다", "경영진 교육에 안전이 들어 있다"],
  ["부상·위험 데이터를 분석한다", "목표·세부 목표와 실행 계획이 있다", "연 1회 이상 체계 전체를 검토한다", "책임이 사람에게 배정·전달된다"],
];
export const GS14 = ["0 없음", "1 일부", "2 대체로", "3 완전", "해당 없음"];
export const AS14 = ["미이행", "부분 이행", "경미한 결함", "완전 이행", "해당 없음"];
export const AI14: [string, number][] = [["서면 안전 방침을 만들어 알렸다", 0], ["목표·기대치와 달성 계획이 문서로 있다", 0], ["안전에 쓸 자금과 시간을 배정했다", 0], ["모든 직원이 안전 책임자가 누구인지 안다", 0], ["사업 계획과 예산에 안전이 들어 있다", 0], ["직원의 안전 기여를 인정·포상한다", 0], ["위험 보고 절차가 있고 보고자 보호 장치가 있다", 1], ["직원이 점검·사고 조사에 참여한 기록이 있다", 1], ["안전 위원회 회의록이 공개된다", 1], ["정기 점검 기록이 분기마다 이상 있다", 2], ["JHA 문서와 개정 이력이 있다", 2], ["변경 관리 기록이 있다", 2], ["통제 위계를 적용한 근거가 있다", 3], ["비상 계획과 훈련 기록이 있다", 3], ["시정 조치 추적 대장이 있다", 3], ["교육 이수 기록이 정리돼 있다", 4], ["강사 자격과 교육 평가 기록이 있다", 4], ["연간 체계 검토 보고서가 있다", 5], ["선행 지표를 측정한다", 5], ["실행 계획 진행을 추적한다", 5]];
export const IMP14: Record<number, string> = { 1: "제1장 안전 인식", 2: "제2장 조직 문화", 9: "제9장 위험 인식", 10: "제10장 위험 관리" };
export const PST14 = ["계획", "진행 중", "완료"];

export interface Plan14 {
  p: number;
  t: string;
  who: string;
  due: string;
  m: string;
  st: number;
  src?: string;
}
export interface Ch14Data {
  tab: number;
  items: { t: string; p: number }[];
  resp: { g: number; a: number[] }[];
  cur: { g: number; a: number[] };
  gr: { s: number[]; ev: string; na: string }[];
  au: { s: number; ev: string }[];
  plan: Plan14[];
  imp: { src: string; at: string; ch: Record<string, unknown> } | null;
}

const defaults = (): Ch14Data => ({
  tab: 0,
  items: SQ14.map((x) => ({ t: x[0], p: x[1] })),
  resp: [],
  cur: { g: 2, a: [] },
  gr: GI14.map((g) => ({ s: g.map(() => -1), ev: "", na: "" })),
  au: AI14.map(() => ({ s: -1, ev: "" })),
  plan: [],
  imp: null,
});

const nums = (v: unknown, fill: number) => (Array.isArray(v) ? v.map((x) => num(x, fill)) : []);

function normalize(raw: unknown): Ch14Data {
  const o = isObj(raw) ? raw : {};
  const D = defaults();
  const cur = isObj(o.cur) ? o.cur : {};
  const gr = Array.isArray(o.gr) ? o.gr.filter(isObj).map((g, i) => ({ s: (() => { const s = nums(g.s, -1); while (s.length < GI14[i]?.length) s.push(-1); return s; })(), ev: str(g.ev), na: str(g.na) })) : D.gr;
  while (gr.length < GI14.length) gr.push(D.gr[gr.length]);
  const au = Array.isArray(o.au) ? o.au.filter(isObj).map((a) => ({ s: num(a.s, -1), ev: str(a.ev) })) : D.au;
  while (au.length < AI14.length) au.push({ s: -1, ev: "" });
  const imp0 = isObj(o.imp) ? o.imp : null;
  return {
    tab: num(o.tab, 0),
    items: Array.isArray(o.items) ? o.items.filter(isObj).map((it) => ({ t: str(it.t), p: num(it.p, 0) })) : D.items,
    resp: Array.isArray(o.resp) ? o.resp.filter(isObj).map((r) => ({ g: num(r.g, 2), a: nums(r.a, 0) })) : [],
    cur: { g: num(cur.g, 2), a: nums(cur.a, -1) },
    gr,
    au,
    plan: Array.isArray(o.plan) ? o.plan.filter(isObj).map((x) => ({ p: num(x.p, -1), t: str(x.t), who: str(x.who), due: str(x.due), m: str(x.m), st: num(x.st, 0), src: str(x.src) })) : [],
    imp: imp0 && isObj(imp0.ch) ? { src: str(imp0.src), at: str(imp0.at), ch: imp0.ch as Record<string, unknown> } : null,
  };
}

const avg = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);

/** 설문 원리별 점수(%). g = 직급 필터 */
export function survey14(d: Ch14Data, g?: number) {
  const P: number[][] = PR14.map(() => []);
  d.resp.forEach((r) => {
    if (g != null && r.g !== g) return;
    d.items.forEach((it, i) => {
      const v = r.a[i];
      if (v > 0 && P[it.p]) P[it.p].push(((v - 1) / 4) * 100);
    });
  });
  return P.map(avg);
}
export const grade14 = (d: Ch14Data) =>
  d.gr.map((g) => {
    const v = g.s.filter((x) => x >= 0 && x < 4);
    return v.length ? (avg(v)! / 3) * 100 : null;
  });
export function audit14(d: Ch14Data) {
  const P: number[][] = PR14.map(() => []);
  d.au.forEach((a, i) => {
    if (a.s >= 0 && a.s < 4) P[AI14[i][1]].push((a.s / 3) * 100);
  });
  return P.map(avg);
}

export interface Gap14 {
  i: number;
  k: "low" | "dis" | "pg";
  sev: number;
  t: string;
}
export function gaps14(d: Ch14Data, cfg: Cfg): Gap14[] {
  const s = survey14(d),
    g = grade14(d),
    a = audit14(d),
    m = survey14(d, 0),
    e = survey14(d, 2),
    out: Gap14[] = [];
  PR14.forEach((n, i) => {
    const v = ([["설문", s[i]], ["등급", g[i]], ["감사", a[i]]] as [string, number | null][]).filter((x): x is [string, number] => x[1] != null);
    if (!v.length) return;
    const mn = Math.min(...v.map((x) => x[1])),
      mx = Math.max(...v.map((x) => x[1]));
    if (mn < cfg.low14) out.push({ i, k: "low", sev: cfg.low14 - mn, t: `${n}: ${v.find((x) => x[1] === mn)![0]} ${Math.round(mn)}% — 기준 ${cfg.low14}% 미만` });
    if (v.length > 1 && mx - mn >= cfg.dis14) out.push({ i, k: "dis", sev: (mx - mn) / 2, t: `${n}: 출처 간 차이 ${Math.round(mx - mn)}%p (${v.map((x) => x[0] + " " + Math.round(x[1])).join(" · ")}) — 문서와 현장 인식이 다를 수 있음` });
    if (m[i] != null && e[i] != null && Math.abs(m[i]! - e[i]!) >= cfg.pg14) out.push({ i, k: "pg", sev: Math.abs(m[i]! - e[i]!) / 2, t: `${n}: 관리자 ${Math.round(m[i]!)}% vs 직원 ${Math.round(e[i]!)}% — 인식 차이 ${Math.round(Math.abs(m[i]! - e[i]!))}%p` });
  });
  return out.sort((x, y) => y.sev - x.sev);
}

export function gapToPlan(x: Gap14): Plan14 {
  const t = x.k === "pg" ? `${PR14[x.i]} 인식 차이 원인 확인(직원 소그룹 면담)` : x.k === "dis" ? `${PR14[x.i]} 문서와 현장 차이 확인(현장 순회·면담)` : `${PR14[x.i]} 개선 조치`;
  return { p: x.i, t, who: "", due: "", m: "", st: 0, src: x.t };
}

export function planWarnings(x: Plan14, T = today()): ["warn" | "bad", string][] {
  const w: ["warn" | "bad", string][] = [];
  if (!x.who.trim()) w.push(["warn", "책임자 없음"]);
  if (!x.due) w.push(["warn", "완료일 없음"]);
  else if (x.st !== 2 && x.due < T) w.push(["bad", "기한 지남"]);
  if (!x.m.trim()) w.push(["warn", "측정 방법 없음"]);
  return w;
}

export function overall14(d: Ch14Data) {
  const s = survey14(d),
    g = grade14(d),
    a = audit14(d);
  const all = PR14.map((_, i) => avg([s[i], g[i], a[i]].filter((x): x is number => x != null)));
  return { s, g, a, all, total: avg(all.filter((x): x is number => x != null)) };
}

/** 저장할 응답 (답이 하나도 없으면 null) */
export function takeResponse(d: Ch14Data): Ch14Data | null {
  const n = d.items.filter((_, i) => d.cur.a[i] != null && d.cur.a[i] >= 0).length;
  if (!n) return null;
  return { ...d, resp: [...d.resp, { g: d.cur.g, a: d.items.map((_, i) => (d.cur.a[i] >= 0 ? d.cur.a[i] : 0)) }], cur: { ...d.cur, a: [] } };
}

export function deleteItem14(d: Ch14Data, i: number): Ch14Data {
  return { ...d, items: d.items.filter((_, k) => k !== i), resp: d.resp.map((r) => ({ ...r, a: r.a.filter((_, k) => k !== i) })), cur: { ...d.cur, a: d.cur.a.filter((_, k) => k !== i) } };
}

const pct = (x: number | null) => (x == null ? "-" : Math.round(x) + "%");

function toText(d: Ch14Data, cfg: Cfg): string {
  const { s, g, a } = overall14(d),
    G = gaps14(d, cfg);
  let t = "■ 제14장 안전 관리 시스템 평가\n[6대 원리 점수]\n원리\t설문\t등급\t감사\n";
  PR14.forEach((p, i) => (t += `${p}\t${pct(s[i])}\t${pct(g[i])}\t${pct(a[i])}\n`));
  t += `(설문 응답 ${d.resp.length}명)\n\n[갭 목록]\n`;
  G.forEach((x) => (t += `- ${x.t}\n`));
  if (!G.length) t += "- 없음\n";
  t += "\n[실행 계획]\n원리\t조치\t책임자\t완료일\t측정\t상태\n";
  d.plan.forEach((x) => (t += `${PR14[x.p] || "기타"}\t${x.t}\t${x.who}\t${x.due}\t${x.m}\t${PST14[x.st]}\n`));
  if (!d.plan.length) t += "(없음)\n";
  const ev = d.gr.map((x, i) => (x.ev.trim() ? `- ${PR14[i]}: ${x.ev.trim()}` : "")).filter(Boolean);
  if (ev.length) t += "\n[등급 근거]\n" + ev.join("\n") + "\n";
  return t;
}

function progress(d: Ch14Data): number {
  const n = [survey14(d), grade14(d), audit14(d)].filter((v) => v.some((x) => x != null)).length;
  return Math.min(1, n * 0.25 + Math.min(0.25, d.plan.length * 0.08));
}

function sample(d: Ch14Data): Ch14Data {
  const R = (g: number, a: number[]) => ({ g, a });
  const G = [[2, 2, 3, 2], [1, 1, 0, 1], [2, 2, 1, 2, 2], [2, 2, 3, 1, 2], [2, 2, 1, 1], [1, 2, 1, 2]];
  const AU = [3, 2, 2, 1, 1, 0, 1, 0, 2, 3, 2, 1, 2, 3, 2, 3, 1, 1, 0, 2];
  return {
    ...d,
    resp: [R(0, [5, 4, 4, 4, 4, 4, 4, 5, 4, 4, 4, 4]), R(0, [4, 4, 5, 4, 4, 4, 4, 4, 4, 3, 4, 4]), R(2, [3, 2, 2, 1, 3, 2, 2, 3, 3, 2, 2, 2]), R(2, [4, 2, 3, 2, 3, 3, 2, 3, 3, 1, 2, 3]), R(2, [3, 2, 2, 1, 0, 2, 3, 3, 2, 2, 1, 2]), R(1, [4, 3, 3, 3, 4, 3, 3, 4, 3, 3, 3, 3])],
    gr: GI14.map((g, i) => ({ s: g.map((_, k) => G[i][k]), ev: i === 1 ? "(예시) 직원 소그룹 면담 6명" : "", na: "" })),
    au: AI14.map((_, k) => ({ s: AU[k], ev: k < 3 ? "(예시) 경무과 보건안전 계획 문서" : "" })),
  };
}

export const ch14: ChapterModule<Ch14Data> = { no: 14, defaults, normalize, toText, progress, sample };

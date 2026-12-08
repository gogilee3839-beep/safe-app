/* 제11장 활동 기반 안전 시스템(ABSS) — 일일·주간 활동 기록 */
import type { Cfg } from "../config";
import { type ChapterModule, type Tone, isObj, num, str, today } from "./types";

export const LV11 = ["팀장·감독자", "과장·중간 관리자", "국장·고위 관리자", "안전 담당"];
export const NM11 = [
  { br: "근무 전 검토", wk: "구역 순회" },
  { br: "상황실 교대 인수인계", wk: "시설 점검" },
];
export const AK11 = ["br", "oo", "wk", "eq", "mt"] as const;
export type Act11 = (typeof AK11)[number];
export const PD11: Record<string, string> = { w: "주", m: "월", q: "분기" };
/** 계층별 기준: [활동, 기간(w/m/q), 필요 횟수(0=근무일마다), 설명] */
export const STD11: [Act11, string, number, string][][] = [
  [["br", "w", 0, "근무일마다 진행"], ["oo", "w", 10, "근무일마다 2명 이상"], ["eq", "w", 1, "점검표 검토 주 1회 이상"], ["wk", "m", 1, "월 1회 참여"]],
  [["br", "m", 1, "월 1회 이상 참석"], ["oo", "m", 5, "월 5명 이상"], ["eq", "q", 1, "분기 1회 작업자와 검토"], ["wk", "q", 1, "분기 1회"]],
  [["br", "m", 1, "월 1회 이상 참석"], ["oo", "m", 5, "월 5명 이상"], ["wk", "q", 1, "분기 1회 이상 참여·주관"], ["eq", "q", 1, "분기 1회 작업자와 검토"]],
  [["oo", "w", 5, "주 5명 무작위"], ["eq", "w", 5, "주 5건 무작위"], ["wk", "m", 1, "월 1회 보조"]],
];
export const EQ11 = ["이전 교대에서 이상 사항을 전달받았다", "보호장구(방검복·장갑)가 제자리에 있고 상태가 좋다", "무전기·바디캠이 정상 작동한다", "순찰차 경광등·사이렌·제동이 정상이다", "응급키트와 소화기가 비치돼 있다", "근무에 맞는 장비(테이저건·수갑 등)를 점검하고 인수했다", "장비실·차량 주변 정리 정돈을 확인했다"];
export const FS11 = ["접수", "진행 중", "완료"];
export const SRC11 = ["근무 전 검토", "1:1 면담", "순회", "장비 점검", "기타"];

export interface Day11 {
  br: { att: number; tot: number; msg: string; hand: string; q: string };
  oo: { w: string; t: string }[];
  pos: number;
  neg: number;
  wk: { area: string; min: number; find: string; act: string };
  eq: { n: string; r: number[] }[];
  mt: string;
}
export interface Followup11 {
  t: string;
  src: number;
  req: string;
  who: string;
  due: string;
  st: number;
  sign: number;
  d: string;
}
export interface Ch11Data {
  tab: number;
  ver: number;
  nm: { br: string; wk: string };
  lv: number;
  date: string;
  wkend: number;
  eqL: string;
  days: Record<string, Day11>;
  fu: Followup11[];
}

export const emptyDay = (): Day11 => ({ br: { att: 0, tot: 0, msg: "", hand: "", q: "" }, oo: [], pos: 0, neg: 0, wk: { area: "", min: 0, find: "", act: "" }, eq: [], mt: "" });
export const newFollowup = (t: string, src: number, d: string): Followup11 => ({ t, src, req: "", who: "", due: "", st: 0, sign: 0, d });

const defaults = (): Ch11Data => ({ tab: 0, ver: 0, nm: { br: "", wk: "" }, lv: 0, date: today(), wkend: 0, eqL: EQ11.join("\n"), days: {}, fu: [] });

function normDay(x: unknown): Day11 {
  const o = isObj(x) ? x : {};
  const br = isObj(o.br) ? o.br : {};
  const wk = isObj(o.wk) ? o.wk : {};
  return {
    br: { att: num(br.att, 0), tot: num(br.tot, 0), msg: str(br.msg), hand: str(br.hand), q: str(br.q) },
    oo: Array.isArray(o.oo) ? o.oo.filter(isObj).map((v) => ({ w: str(v.w), t: str(v.t) })) : [],
    pos: num(o.pos, 0),
    neg: num(o.neg, 0),
    wk: { area: str(wk.area), min: num(wk.min, 0), find: str(wk.find), act: str(wk.act) },
    eq: Array.isArray(o.eq) ? o.eq.filter(isObj).map((e) => ({ n: str(e.n), r: Array.isArray(e.r) ? e.r.map((v) => num(v, 0)) : [] })) : [],
    mt: str(o.mt),
  };
}

function normalize(raw: unknown): Ch11Data {
  const o = isObj(raw) ? raw : {};
  const nm = isObj(o.nm) ? o.nm : {};
  const days: Record<string, Day11> = {};
  if (isObj(o.days)) for (const [k, v] of Object.entries(o.days)) if (/^\d{4}-\d{2}-\d{2}$/.test(k)) days[k] = normDay(v);
  return {
    tab: num(o.tab, 0),
    ver: num(o.ver, 0) ? 1 : 0,
    nm: { br: str(nm.br), wk: str(nm.wk) },
    lv: Math.min(3, Math.max(0, num(o.lv, 0))),
    date: /^\d{4}-\d{2}-\d{2}$/.test(str(o.date)) ? str(o.date) : today(),
    wkend: num(o.wkend, 0),
    eqL: typeof o.eqL === "string" ? o.eqL : EQ11.join("\n"),
    days,
    fu: Array.isArray(o.fu) ? o.fu.filter(isObj).map((f) => ({ t: str(f.t), src: num(f.src, 4), req: str(f.req), who: str(f.who), due: str(f.due), st: num(f.st, 0), sign: num(f.sign, 0), d: str(f.d) })) : [],
  };
}

export const actName = (d: Ch11Data, k: "br" | "wk") => d.nm[k].trim() || NM11[d.ver][k];
export const actLabel = (d: Ch11Data, k: Act11) => (k === "br" ? actName(d, "br") : k === "wk" ? actName(d, "wk") : k === "oo" ? "1:1 면담" : k === "eq" ? "장비 점검" : "회의·교육");
export const eqItems = (d: Ch11Data) => d.eqL.split("\n").map((x) => x.trim()).filter(Boolean);

export function doneCount(dd: Day11 | undefined, k: Act11): number {
  if (!dd) return 0;
  if (k === "br") return dd.br.msg.trim() || dd.br.hand.trim() || dd.br.att > 0 ? 1 : 0;
  if (k === "oo") return dd.oo.filter((x) => x.w.trim()).length;
  if (k === "wk") return dd.wk.area.trim() ? 1 : 0;
  if (k === "eq") return dd.eq.filter((x) => x.n.trim()).length;
  return dd.mt.trim() ? 1 : 0;
}

const parse = (d: string) => new Date(d + "T00:00");
const fmt = (x: Date) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`;

export function week11(d: string): string[] {
  const x = parse(d),
    w = (x.getDay() + 6) % 7;
  x.setDate(x.getDate() - w);
  return Array.from({ length: 7 }, (_, i) => {
    const y = new Date(x);
    y.setDate(x.getDate() + i);
    return fmt(y);
  });
}

function period(d: Ch11Data, p: string, date: string): string[] {
  if (p === "w") return week11(date);
  const x = parse(date);
  return Object.keys(d.days).filter((k) => {
    const y = parse(k);
    return y.getFullYear() === x.getFullYear() && (p === "m" ? y.getMonth() === x.getMonth() : Math.floor(y.getMonth() / 3) === Math.floor(x.getMonth() / 3));
  });
}

export function standards11(d: Ch11Data, T = today()) {
  const wd = d.wkend ? 7 : 5;
  return STD11[d.lv].map(([k, p, n, t]) => {
    let cnt = 0;
    period(d, p, d.date).forEach((day) => {
      const v = doneCount(d.days[day], k);
      cnt += k === "br" || k === "wk" ? (v ? 1 : 0) : v;
    });
    const need = k === "br" && p === "w" && !n ? week11(d.date).filter((day, i) => (d.wkend || i < 5) && day <= T).length || wd : n;
    return { k, p, need, cnt, t, ok: cnt >= need };
  });
}

export function analyze11(d: Ch11Data, T = today()) {
  const W = week11(d.date),
    wd = W.map((_, i) => !!d.wkend || i < 5);
  const grid = AK11.map((k) => W.map((day) => doneCount(d.days[day], k)));
  const miss: [string, Act11][] = [];
  W.forEach((day, i) => {
    if (!wd[i] || day > T) return;
    (["br", "oo"] as const).forEach((k) => {
      if (!grid[AK11.indexOf(k)][i] && (k === "br" || d.lv === 0)) miss.push([day, k]);
    });
  });
  const fu = d.fu.map((f, i) => {
    const g: [Tone, string][] = [];
    let late = 0;
    if (f.st !== 2 && f.due && f.due < T) {
      late = Math.round((parse(T).getTime() - parse(f.due).getTime()) / 864e5);
      g.push(["bad", `지연 ${late}일`]);
    }
    if (f.st === 2 && !f.sign) g.push(["warn", "요청자 확인 서명 전"]);
    if (f.st === 2 && f.sign) g.push(["ok", "종결"]);
    if (f.st !== 2 && (!f.who.trim() || !f.due)) g.push(["warn", "담당·기한 없음"]);
    return { f, i, g, late };
  });
  let pos = 0,
    neg = 0;
  const r3: [string, string, string][] = [];
  const L = eqItems(d);
  W.forEach((day) => {
    const x = d.days[day];
    if (!x) return;
    pos += +x.pos || 0;
    neg += +x.neg || 0;
    x.eq.forEach((e) => e.r.forEach((v, j) => v === 3 && r3.push([day, e.n, L[j] || `${j + 1}번 항목`])));
  });
  return { W, wd, grid, miss, fu, pos, neg, r3, open: fu.filter((x) => x.f.st !== 2).length, late: fu.filter((x) => x.late).length };
}

export function weekDoc11(d: Ch11Data): string {
  const A = analyze11(d),
    W = A.W;
  let t = `[주간 안전 활동 요약] ${W[0]} ~ ${W[6]} · ${LV11[d.lv]}\n\n`;
  const wdn = W.filter((_, i) => A.wd[i]).length,
    brd = W.filter((day, i) => A.wd[i] && doneCount(d.days[day], "br")).length;
  t += `1. ${actName(d, "br")}: ${brd}/${wdn}일 (${wdn ? Math.round((brd / wdn) * 100) : 0}%)\n`;
  W.forEach((day) => {
    const x = d.days[day];
    if (x && x.br.msg.trim()) t += `   - ${day.slice(5)} ${x.br.msg.trim().split("\n")[0]}${x.br.att ? ` (참석 ${x.br.att}${x.br.tot ? "/" + x.br.tot : ""})` : ""}\n`;
  });
  const oo: string[] = [];
  W.forEach((day) => d.days[day]?.oo.forEach((o) => o.w.trim() && oo.push(o.w.trim())));
  t += `2. 1:1 면담: ${oo.length}명${oo.length ? " — " + oo.join(", ") : ""}\n`;
  t += `3. ${actName(d, "wk")}:\n`;
  let wkn = 0;
  W.forEach((day) => {
    const x = d.days[day];
    if (x && x.wk.area.trim()) {
      wkn++;
      t += `   - ${day.slice(5)} ${x.wk.area}${x.wk.find.trim() ? " / 발견: " + x.wk.find.trim().replace(/\n/g, "; ") : ""}${x.wk.act.trim() ? " / 조치: " + x.wk.act.trim().replace(/\n/g, "; ") : ""}\n`;
    }
  });
  if (!wkn) t += "   - 없음\n";
  let eqn = 0;
  W.forEach((day) => (eqn += d.days[day]?.eq.filter((e) => e.n.trim()).length ?? 0));
  t += `4. 장비 점검: ${eqn}건${A.r3.length ? ` · 가동 중단(3등급) ${A.r3.length}개 항목` : ""}\n`;
  A.r3.forEach((r) => (t += `   - ${r[0].slice(5)} ${r[1]}: ${r[2]}\n`));
  const mt: string[] = [];
  W.forEach((day) => {
    const x = d.days[day];
    if (x && x.mt.trim()) mt.push(day.slice(5) + " " + x.mt.trim());
  });
  t += `5. 회의·교육: ${mt.length ? mt.join(" / ") : "없음"}\n`;
  const nw = d.fu.filter((f) => f.d && W.includes(f.d)).length,
    cl = A.fu.filter((x) => x.f.st === 2 && x.f.sign).length;
  t += `6. 후속 조치: 이번 주 신규 ${nw}건 · 진행 ${A.open}건 · 지연 ${A.late}건 · 서명 종결 누계 ${cl}건\n`;
  A.fu.filter((x) => x.late).forEach((x) => (t += `   - 지연: ${x.f.t} (${x.f.who || "담당 없음"}, 기한 ${x.f.due})\n`));
  t += `7. 긍정적 접촉 ${A.pos} : 징계·지적 ${A.neg}${A.neg > A.pos ? " — 긍정적 접촉을 늘릴 것" : ""}\n`;
  if (A.miss.length) {
    const ds = [...new Set(A.miss.map((m) => m[0].slice(5)))];
    t += "8. 빠진 활동: " + ds.map((day) => day + "(" + A.miss.filter((m) => m[0].slice(5) === day).map((m) => (m[1] === "br" ? actName(d, "br") : "1:1 면담")).join("·") + ")").join(", ") + "\n";
  }
  t += `\n[${LV11[d.lv]} 기준 대비]\n`;
  standards11(d).forEach((s) => (t += `- ${actLabel(d, s.k)}: 이번 ${PD11[s.p]} ${s.cnt}/${s.need} ${s.ok ? "달성" : "미달"}\n`));
  return t;
}

/** 순회 시간·장비 항목 수 경고에 쓰는 기준 */
export const walkTooLong = (min: number, cfg: Cfg) => min > cfg.walk11;

function toText(d: Ch11Data): string {
  return "■ 제11장 활동 기반 안전 시스템(ABSS)\n" + weekDoc11(d);
}

function progress(d: Ch11Data): number {
  const A = analyze11(d),
    n = Object.keys(d.days).filter((day) => AK11.some((k) => doneCount(d.days[day], k))).length;
  return Math.min(1, Math.min(0.6, n * 0.12) + (d.fu.length ? 0.2 : 0) + (A.miss.length ? 0 : 0.2 * (n ? 1 : 0)));
}

function sample(d: Ch11Data): Ch11Data {
  const T = today(),
    W = week11(T);
  const days = { ...d.days };
  W.slice(0, 5).forEach((day, i) => {
    if (day > T) return;
    const x = days[day] ? { ...days[day] } : emptyDay();
    if (i !== 2)
      x.br = {
        att: 6,
        tot: 7,
        msg: ["(예시) 심야 주취자 신고 출동 시 2인 1조 원칙", "(예시) 순찰차 응급키트 점검 일정 공유", "", "(예시) 폭염 교통 근무 휴식 주기", "(예시) 피의자 호송 전 차량 잠금 확인"][i],
        hand: "(예시) 3호 순찰차 제동 시 소음, 점검 요청",
        q: i === 0 ? "(예시) 무전기 배터리 예비분 부족" : "",
      };
    x.oo = i % 2 ? [] : [{ w: "(예시) 김○○", t: "(예시) 심야 단독 출동 요구가 잦음" }, { w: "(예시) 이○○", t: "(예시) 방검복 치수 교체 요청" }];
    x.pos = i % 2 ? 1 : 3;
    x.neg = i === 3 ? 2 : 0;
    if (i === 1) {
      x.wk = { area: "(예시) 지구대 장비실·무기고 주변", min: 50, find: "(예시) 비상조명 1개 미점등", act: "" };
      x.eq = [{ n: "(예시) 3호 순찰차", r: [1, 1, 3, 1, 2, 1, 1] }];
    }
    days[day] = x;
  });
  return {
    ...d,
    ver: 1,
    date: T,
    tab: 1,
    days,
    fu: [
      { t: "(예시) 무전기 예비 배터리 확보", src: 0, req: "(예시) 김○○", who: "(예시) 장비 담당", due: W[1], st: 1, sign: 0, d: W[0] },
      { t: "(예시) 방검복 치수 교체", src: 1, req: "(예시) 이○○", who: "(예시) 경무계", due: W[3], st: 2, sign: 0, d: W[0] },
    ],
  };
}

export const ch11: ChapterModule<Ch11Data> = { no: 11, defaults, normalize, toText, progress, sample };

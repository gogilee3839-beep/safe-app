/* 제8장 직원 참여와 안전 위원회 */
import type { Cfg } from "../config";
import { type ChapterModule, type Tone, isObj, num, numArr, str, today } from "./types";

export const FQ8 = ["매주", "격주", "매월", "분기"];
export const FQD8 = [7, 14, 31, 92];
export const VT8 = ["합의", "과반수", "위원장 결정"];
export const ST8 = ["시작 전", "진행 중", "완료", "보류"];
export const SUB8 = ["홍보", "점검·현장 순시", "사고 보고 분석", "작업 위험 분석", "규칙·절차·기준", "교육·훈련", "정리 정돈", "후속 조치"];
/** [키, 라벨, 질문, 예시] */
export const Q8: [string, string, string, string][] = [
  ["pu", "목적", "이 위원회는 무엇을 위해 있나", "예: 현장 직원의 위험 정보를 모아 경영진 결정에 반영한다"],
  ["au", "권한·책임·의무", "무엇을 결정·권고할 수 있고, 어디까지인가", "예: 시정 권고와 우선순위 제안까지. 예산 집행은 하지 않는다"],
  ["ms", "성공 측정", "잘하고 있는지 무엇으로 아나", "예: 권고 이행률, 후속 조치 기한 준수율"],
  ["sp", "후원자", "누가 이 위원회를 밀어주나", "예: 경무과장"],
  ["mem", "구성", "누가 위원인가(계층·부서)", "예: 상황실·복구·시설·현장 담당 각 1명, 팀장 2명"],
  ["term", "임기", "위원은 얼마나 활동하나", "예: 1년, 절반씩 교체"],
  ["lead", "지도부 선정·순환", "위원장은 어떻게 뽑고 돌아가며 맡나", "예: 위원 중 호선, 6개월마다 교체"],
  ["dl", "기한", "꼭 지켜야 할 날짜", "예: 우기 전 6월 점검 완료"],
  ["dur", "회의 시간 투입", "한 번에 얼마나, 위원 1명이 한 달에 얼마나", "예: 회당 60분"],
  ["time", "회의 시각", "언제 모이기 좋은가", "예: 교대 겹치는 오후 2시"],
  ["place", "회의 장소", "어디서 모이나", "예: 상황실 옆 회의실, 화상 병행"],
  ["bud", "예산", "쓸 수 있는 돈", "예: 연 300만 원"],
  ["rsc", "자원·자문", "필요한 도움과 전문성", "예: 시설 안전 진단 자문"],
  ["rep", "보고·소통", "결과를 누구에게 어떤 매체로 알리나", "예: 회의록을 3일 안에 게시판과 메신저로 공유"],
];
/** 헌장 13개 질문 → Q8 인덱스 (배열은 모두 채워야 답한 것) */
const QN8: (number | (number | "freq")[])[] = [0, 1, 2, 3, [4, 5], 6, 7, ["freq", 8], 9, 10, 11, 12, 13];
export const QL8 = ["목적", "권한", "성공 측정", "후원자", "구성·임기", "지도부", "기한", "회의 주기·시간", "회의 시각", "장소", "예산", "자원·자문", "보고"];
export const FAIL8 = ["방향·존재 이유가 없고 계획·일정이 없다", "리더십이 바빠 정기적으로 오지 않는다", "의제로 주제와 시간을 안내하지 않는다", "회의가 단조롭고 배울 것이 없다", "논의가 결론이나 실행 계획으로 이어지지 않는다", "관심·팀 경험이 없는 사람이 위원이 된다", "일부 위원이 빠지거나 소극적이다", "위원장이 회의를 이끌 역량이 부족하다", "안건과 후속 조치가 조직에 빨리 전해지지 않는다"];
export const DF8: [string, string][] = [["목적", "pu"], ["권한 범위", "au"], ["구성", "mem"], ["임기", "term"], ["위원장 선정", "lead"], ["회의 주기", "freq"], ["의결 방식", "vote"], ["소위원회", "subs"], ["보고·소통", "rep"]];

type TextKey = "pu" | "au" | "ms" | "sp" | "mem" | "term" | "lead" | "dl" | "dur" | "time" | "place" | "bud" | "rsc" | "rep" | "chair" | "rec" | "tk" | "adhoc" | "name";
export type Charter8 = Record<TextKey, string> & {
  freq: number;
  vote: number;
  multi: number;
  abs: number;
  emer: number;
  subs: number[];
};
/** 헌장의 글 칸 값 */
export const ctText = (t: Charter8, k: string): string => {
  const v = (t as unknown as Record<string, unknown>)[k];
  return typeof v === "string" ? v : "";
};
export interface Action8 {
  a: string;
  dec: string;
  who: string;
  due: string;
  st: number;
}
export interface Meeting8 {
  d: string;
  att: number;
  tot: number;
  pub: number;
  items: Action8[];
}
export interface Ch8Data {
  ct: Charter8;
  mt: Meeting8[];
  fail: number[];
  diff: { k: number; o: string; m: string }[];
  memo: string;
}

const TEXT_KEYS = [...Q8.map((q) => q[0]), "chair", "rec", "tk", "adhoc", "name"];
const emptyCharter = (): Charter8 => {
  const o: Record<string, unknown> = { freq: -1, vote: -1, multi: 0, abs: 0, emer: 0, subs: Array(8).fill(0) };
  TEXT_KEYS.forEach((k) => (o[k] = ""));
  return o as unknown as Charter8;
};
export const newAction8 = (): Action8 => ({ a: "", dec: "", who: "", due: "", st: 0 });

const defaults = (): Ch8Data => ({ ct: emptyCharter(), mt: [], fail: Array(9).fill(0), diff: [], memo: "" });

function normalize(raw: unknown): Ch8Data {
  const o = isObj(raw) ? raw : {};
  const c0 = isObj(o.ct) ? o.ct : {};
  const ct = emptyCharter();
  TEXT_KEYS.forEach((k) => ((ct as unknown as Record<string, unknown>)[k] = str(c0[k])));
  Object.assign(ct, { freq: num(c0.freq, -1), vote: num(c0.vote, -1), multi: num(c0.multi, 0), abs: num(c0.abs, 0), emer: num(c0.emer, 0), subs: numArr(c0.subs, 8, 0) });
  return {
    ct,
    mt: Array.isArray(o.mt)
      ? o.mt.filter(isObj).map((m) => ({
          d: str(m.d),
          att: num(m.att, 0),
          tot: num(m.tot, 0),
          pub: num(m.pub, 0),
          items: Array.isArray(m.items) ? m.items.filter(isObj).map((x) => ({ a: str(x.a), dec: str(x.dec), who: str(x.who), due: str(x.due), st: num(x.st, 0) })) : [],
        }))
      : [],
    fail: numArr(o.fail, 9, 0),
    diff: Array.isArray(o.diff) ? o.diff.filter(isObj).map((r) => ({ k: num(r.k, 0), o: str(r.o), m: str(r.m) })) : [],
    memo: str(o.memo),
  };
}

/** 헌장 칸 값 (차이 비교용) */
export function charterValue(t: Charter8, k: string): string {
  if (k === "freq") return t.freq >= 0 ? FQ8[t.freq] : "";
  if (k === "vote") return t.vote >= 0 ? VT8[t.vote] : "";
  if (k === "subs") return SUB8.filter((_, i) => t.subs[i]).join(", ");
  return ctText(t, k).trim();
}
const days = (a: string, b: string) => Math.round((new Date(b).getTime() - new Date(a).getTime()) / 864e5);

export function analyze8(d: Ch8Data, cfg: Cfg, T = today()) {
  const t = d.ct;
  const qok = QN8.map((q) => (Array.isArray(q) ? q.every((x) => (x === "freq" ? t.freq >= 0 : !!ctText(t, Q8[x][0]).trim())) : !!ctText(t, Q8[q][0]).trim()));
  const acts: { mi: number; ii: number; m: Meeting8; x: Action8; g: [Tone, string][]; late: number }[] = [];
  const mf: [Tone, string][][] = [];
  const ms = d.mt.filter((m) => m.d).sort((a, b) => (a.d < b.d ? -1 : 1));
  d.mt.forEach((m, mi) => {
    const f: [Tone, string][] = [];
    if (m.tot > 0 && (m.att / m.tot) * 100 < cfg.att8) f.push(["warn", `참석 ${Math.round((m.att / m.tot) * 100)}%`]);
    if (!m.pub) f.push(["warn", "회의록 미공유"]);
    if (!m.items.some((x) => x.a.trim())) f.push(["warn", "안건 없음"]);
    mf[mi] = f;
    m.items.forEach((x, ii) => {
      if (!x.a.trim() && !x.dec.trim()) return;
      const g: [Tone, string][] = [];
      let late = 0;
      if (!x.dec.trim()) g.push(["warn", "결론 없음"]);
      else if (!x.who.trim() || !x.due) g.push(["warn", "담당·기한 없음"]);
      if (x.due && x.st !== 2 && x.st !== 3 && x.due < T) {
        late = days(x.due, T);
        g.push(["bad", `지연 ${late}일`]);
      }
      if (x.st === 2) g.push(["ok", "완료"]);
      acts.push({ mi, ii, m, x, g, late });
    });
  });
  let gap = 0;
  if (t.freq >= 0) {
    const lim = FQD8[t.freq] * cfg.gap8;
    for (let i = 1; i < ms.length; i++) {
      const dd = days(ms[i - 1].d, ms[i].d);
      if (dd > lim) gap = Math.max(gap, dd);
    }
    if (ms.length) {
      const dd = days(ms[ms.length - 1].d, T);
      if (dd > lim) gap = Math.max(gap, dd);
    }
  }
  const done = acts.filter((a) => a.x.st === 2).length,
    late = acts.filter((a) => a.late).length,
    nodec = acts.filter((a) => !a.x.dec.trim()).length;
  const lowAtt = d.mt.filter((m) => m.tot > 0 && (m.att / m.tot) * 100 < cfg.att8).length,
    nopub = d.mt.filter((m) => !m.pub).length;
  const wi: [boolean, string][] = [
    [!!(t.pu.trim() && t.au.trim()), "서면 목적과 헌장이 있다"],
    [!!(t.chair.trim() && t.rec.trim() && t.tk.trim()), "의장·서기·시간 관리자의 역할이 정해져 있다"],
    [!!(t.ms.trim() && acts.some((a) => a.x.who.trim() && a.x.due)), "목표와 실행 계획(담당·기한)이 있다"],
    [!!t.multi, "여러 계층·부서의 대표가 들어 있다"],
    [t.freq >= 0 && !gap, "분기 1회 이상 정해진 주기대로 모인다"],
    [!!d.mt.length && !nopub, "회의록(출석·문제·조치)을 남기고 배포한다"],
    [!!t.abs, "출석 의무와 반복 결석 시 교체 규정이 있다"],
  ];
  const ev = [!t.pu.trim() ? "목적이 비어 있음" : "", !d.mt.length ? "회의 기록 없음" : "", "", "", nodec ? `결론 없는 안건 ${nodec}건` : "", !t.multi ? "계층·부서 대표 미확인" : "", lowAtt ? `참석률 낮은 회의 ${lowAtt}회` : "", !t.lead.trim() ? "위원장 선정 방식 없음" : "", nopub ? `회의록 미공유 ${nopub}회` : ""];
  return { qok, q: qok.filter(Boolean).length, acts, mf, gap, done, late, nodec, wi, ev };
}

export function charterDoc(t: Charter8): string {
  const v = (k: string) => charterValue(t, k) || "(작성 필요)";
  const ad = t.adhoc.split("\n").map((x) => x.trim()).filter(Boolean);
  return `${t.name.trim() || "안전 위원회"} 헌장(초안)

1. 목적: ${v("pu")}
2. 성격과 권한: ${v("au")}
   - 이 위원회는 자문 팀이며 경영진의 안전 책임을 대신하지 않는다.
   - 생명·건강에 즉시 위험한 상황은 위원회 결정을 기다리지 않고 바로 시정하며, 위원회는 그 뒤에 원인과 관리 체계의 빈틈을 검토한다.${t.emer ? "" : " (← 이 조항을 기관 규정과 대조해 확인하세요)"}
3. 성공 측정: ${v("ms")}
4. 후원자: ${v("sp")}
5. 구성: ${v("mem")}${t.multi ? " — 여러 계층·부서 대표 포함" : ""}
6. 임기: ${v("term")}
7. 지도부: ${v("lead")}
   - 의장 ${t.chair.trim() || "(미정)"} · 서기 ${t.rec.trim() || "(미정)"} · 시간 관리자 ${t.tk.trim() || "(미정)"}
8. 회의: ${v("freq")} · ${v("time")} · ${v("place")} · ${v("dur")}
9. 의결 방식: ${v("vote")}
10. 주요 기한: ${v("dl")}
11. 예산: ${v("bud")} / 자원·자문: ${v("rsc")}
12. 소위원회: 상설 — ${charterValue(t, "subs") || "(없음)"}${ad.length ? ` / 임시 — ${ad.join(", ")}` : ""}
13. 보고·소통: ${v("rep")}
14. 출석: ${t.abs ? "출석을 의무로 하고, 반복해서 빠지면 위원을 교체한다." : "(출석 규정 작성 필요)"}
15. 이 헌장은 살아 있는 문서로, 첫 회의에서 위원과 경영진이 함께 검토·합의해 확정하고 필요할 때 고친다.`;
}

function toText(d: Ch8Data, cfg: Cfg): string {
  const A = analyze8(d, cfg);
  let t = "■ 제8장 직원 참여와 안전 위원회\n" + charterDoc(d.ct) + "\n\n[후속 조치 추적]\n회의일\t안건\t결정\t담당\t기한\t상태\t표시\n";
  A.acts.forEach((a) => {
    t += `${a.m.d}\t${a.x.a}\t${a.x.dec}\t${a.x.who}\t${a.x.due}\t${ST8[a.x.st]}\t${a.g.filter((g) => g[0] !== "ok").map((g) => g[1]).join(", ")}\n`;
  });
  if (!A.acts.length) t += "(없음)\n";
  t += `\n[운영 점검] 7가지 기능 ${A.wi.filter((x) => x[0]).length}/7 · 실패 요인 해당 ${d.fail.filter(Boolean).length}/9\n`;
  A.wi.forEach((x) => {
    if (!x[0]) t += `- 미충족: ${x[1]}\n`;
  });
  if (d.diff.length || d.memo.trim()) {
    t += "\n[기존 위원회 규정과의 차이]\n항목\t새 헌장\t기존 규정\t차이·조치\n";
    d.diff.forEach((r) => {
      t += `${DF8[r.k][0]}\t${charterValue(d.ct, DF8[r.k][1])}\t${r.o}\t${r.m}\n`;
    });
    if (d.memo.trim()) t += "메모: " + d.memo.trim() + "\n";
  }
  return t;
}

function progress(d: Ch8Data, cfg: Cfg): number {
  const A = analyze8(d, cfg);
  return Math.min(1, (A.q / 13) * 0.5 + Math.min(0.3, d.mt.length * 0.1) + (A.acts.length && !A.late ? 0.1 : 0) + (d.diff.length || d.memo.trim() ? 0.1 : 0));
}

const rel = (n: number) => {
  const x = new Date();
  x.setDate(x.getDate() + n);
  return x.toISOString().slice(0, 10);
};

function sample(d: Ch8Data): Ch8Data {
  const ct = {
    ...d.ct,
    name: "(예시) ○○경찰서 보건안전 협의회",
    pu: "(예시) 지구대·상황실·교통 현장 직원이 아는 위험을 모아 관서 운영 결정에 반영한다",
    au: "(예시) 시정 권고와 우선순위 제안까지 한다. 예산 집행과 인사는 하지 않는다",
    ms: "(예시) 권고 이행률, 후속 조치 기한 준수율",
    sp: "(예시) 경무과장",
    mem: "(예시) 지구대·112상황실·교통·경비 현장 직원 각 1명, 계장 2명",
    term: "(예시) 1년, 절반씩 교체",
    lead: "(예시) 위원 중 호선, 6개월마다 순환",
    freq: 2,
    time: "(예시) 매월 둘째 주 화요일 14시",
    place: "(예시) 경찰서 소회의실, 화상 병행",
    dur: "(예시) 회당 60분",
    vote: 0,
    chair: "(예시) 김○○",
    rec: "(예시) 이○○",
    tk: "(예시) 박○○",
    multi: 1,
    subs: [1, 1, 1, 0, 0, 1, 0, 1],
    adhoc: "(예시) 폭염 대비 교통 근무 휴게 개선 · 7월 말",
  } as Charter8;
  return {
    ...d,
    ct,
    mt: [
      {
        d: rel(-50),
        att: 6,
        tot: 8,
        pub: 1,
        items: [
          { a: "(예시) 순찰차 응급키트 점검표 개정", dec: "(예시) 지구대 의견 반영해 항목 추가", who: "(예시) 장비 담당", due: rel(-20), st: 1 },
          { a: "(예시) 야간 상황실 근무자 의견 수렴", dec: "(예시) 익명 설문 실시", who: "(예시) 서기", due: rel(-30), st: 2 },
        ],
      },
      {
        d: rel(-15),
        att: 4,
        tot: 8,
        pub: 0,
        items: [
          { a: "(예시) 방검복 점검 기록 누락", dec: "", who: "", due: "", st: 0 },
          { a: "(예시) 신규 전입자 안전 교육 일정", dec: "(예시) 다음 달 첫 주 실시", who: "(예시) 교육 담당", due: rel(10), st: 0 },
        ],
      },
    ],
  };
}

export const ch08: ChapterModule<Ch8Data> = { no: 8, defaults, normalize, toText, progress, sample };

/* 제4장 안전 문화의 방향 설정 */
import type { Cfg } from "../config";
import { type ChapterModule, type Tone, isObj, num, numArr, str } from "./types";

export const SM4: [string, string, string][] = [
  ["S", "구체성", "왜·누가·무엇을·언제·어디서·어떻게가 드러나게 다시 쓰세요."],
  ["M", "측정", "완료를 어떻게 알 수 있는지(횟수·비율·산출물)를 넣으세요. 사고율 하나로만 재지 마세요."],
  ["A", "달성 가능", "사고 뒤 결과보다 사고 전 위험 통제 활동에 연결하세요. 너무 높으면 포기하거나 서류만 꾸미게 됩니다."],
  ["R", "현실성", "인력·예산·시간·기술 제약 안에서 해낼 수 있게 범위를 조정하세요."],
  ["T", "기한", "완료 기한을 정하고 다른 부서 일정과 겹치지 않는지 확인하세요."],
];
export const DRIFT4 = ["목표와 세부 목표를 글로 적은 계획 없이 일을 시작했다", "비전·사명과 관계없는 ‘멋진’ 프로젝트에 시간을 쓰고 있다", "두 곳 이상에서 내려온 지시가 우리 계획과 부딪힌다"];
export const DIR4: [string, string][] = [["규제 준수에 한정", "법정 최소 요건을 맞추는 데 집중한다"], ["장기 안전 문화", "규제를 넘어 기관을 오래 지탱할 안전 문화를 만든다"]];
export const GK4 = ["수치적 목표", "설명적 목표"];
export const DOWN4 = /사고율|사고\s*건수|부상률|부상\s*건수|재해율|무사고|무재해|제로|0\s*건/;
export const PC4 = ["경영진의 헌신이 글로 들어 있다", "안전관리시스템의 목표가 들어 있다", "리더십의 실제 행동과 어긋나지 않는다"];

export interface Objective4 {
  t: string;
  o: string;
  r: string;
  d: string;
  s: number[];
  lk: number;
}
export interface Goal4 {
  t: string;
  k: number;
  keep: string;
  objs: Objective4[];
}
export interface Ch4Data {
  vision: string;
  mission: string;
  policy: string;
  pc: number[];
  dir: number;
  drift: number[];
  goals: Goal4[];
}

export const newObjective = (): Objective4 => ({ t: "", o: "", r: "", d: "", s: [0, 0, 0, 0, 0], lk: 0 });
export const newGoal = (): Goal4 => ({ t: "", k: 1, keep: "", objs: [newObjective()] });

const defaults = (): Ch4Data => ({ vision: "", mission: "", policy: "", pc: [0, 0, 0], dir: -1, drift: [0, 0, 0], goals: [newGoal()] });

function normalize(raw: unknown): Ch4Data {
  const o = isObj(raw) ? raw : {};
  const goals = Array.isArray(o.goals)
    ? o.goals.filter(isObj).map((g) => ({
        t: str(g.t),
        k: num(g.k, 1),
        keep: str(g.keep),
        objs: Array.isArray(g.objs) ? g.objs.filter(isObj).map((x) => ({ t: str(x.t), o: str(x.o), r: str(x.r), d: str(x.d), s: numArr(x.s, 5, 0), lk: num(x.lk, 0) })) : [newObjective()],
      }))
    : [newGoal()];
  goals.forEach((g) => {
    if (!g.objs.length) g.objs.push(newObjective());
  });
  if (!goals.length) goals.push(newGoal());
  return { vision: str(o.vision), mission: str(o.mission), policy: str(o.policy), pc: numArr(o.pc, 3, 0), dir: num(o.dir, -1), drift: numArr(o.drift, 3, 0), goals };
}

export function objectiveWarnings(o: Objective4): string[] {
  const w: string[] = [];
  if (!/\d/.test(o.t)) w.push("숫자 없음");
  if (!o.d) w.push("기한 없음");
  if (!o.o.trim()) w.push("책임자 없음");
  if (!o.r.trim()) w.push("자원 없음");
  if (DOWN4.test(o.t)) w.push("사고 결과 지표");
  return w;
}
export const smartScore = (o: Objective4) => o.s.reduce((a, b) => a + b, 0);
export function smartGrade(n: number): [Tone, string] {
  return n === 5 ? ["ok", "실행 가능"] : n >= 3 ? ["warn", "보완 필요"] : ["bad", "다시 쓰기"];
}

export function analyze4(d: Ch4Data) {
  const O: { gi: number; oi: number; o: Objective4; n: number }[] = [];
  d.goals.forEach((g, gi) =>
    g.objs.forEach((o, oi) => {
      if (o.t.trim()) O.push({ gi, oi, o, n: smartScore(o) });
    }),
  );
  return {
    O,
    avg: O.length ? O.reduce((a, x) => a + x.n, 0) / O.length : null,
    noOwn: O.filter((x) => !x.o.o.trim()).length,
    noDate: O.filter((x) => !x.o.d).length,
    noLink: O.filter((x) => !x.o.lk).length,
    down: O.filter((x) => DOWN4.test(x.o.t)).length,
    words: d.vision.trim() ? d.vision.trim().split(/\s+/).length : 0,
    dr: d.drift.filter(Boolean).length,
    noKeep: d.goals.filter((g) => g.t.trim() && !g.keep.trim()).length,
  };
}

export const visionNote = (words: number, cfg: Cfg) => (words ? `${words}어절 · ` + (words > cfg.visMax ? "길면 기억되지 않습니다. 한 문장으로 줄여 보세요." : "간결합니다.") : "");

function toText(d: Ch4Data): string {
  const R = analyze4(d);
  let t = `■ 제4장 안전 문화의 방향 설정\n비전: ${d.vision || "미입력"}\n사명: ${d.mission || "미입력"}\n안전 정책: ${d.policy || "미입력"} [요소 ${d.pc.filter(Boolean).length}/3]\n방향: ${d.dir >= 0 ? DIR4[d.dir][0] : "미선택"}\n`;
  d.goals.forEach((g, gi) => {
    if (!g.t.trim()) return;
    t += `\n목표 ${gi + 1}: ${g.t} (${GK4[g.k]})\n  유지 방안: ${g.keep || "미입력"}\n`;
    g.objs.forEach((o, oi) => {
      if (!o.t.trim()) return;
      const n = smartScore(o),
        w = objectiveWarnings(o);
      t += `  ${gi + 1}-${oi + 1} ${o.t}\n      책임 ${o.o || "-"} | 자원 ${o.r || "-"} | 기한 ${o.d || "-"} | SMART ${n}/5 (${SM4.map((m, k) => (o.s[k] ? m[0] : "·")).join("")}) ${smartGrade(n)[1]}${o.lk ? "" : " | 비전·사명 연결 미확인"}${w.length ? " | 점검: " + w.join(", ") : ""}\n`;
    });
  });
  t += `\n[범위 이탈 신호] ${R.dr}/3` + (R.dr ? "\n" + d.drift.map((v, i) => (v ? "- " + DRIFT4[i] : "")).filter(Boolean).join("\n") : "") + "\n";
  return t;
}

function progress(d: Ch4Data): number {
  const R = analyze4(d);
  return Math.min(1, (d.vision.trim() ? 0.15 : 0) + (d.mission.trim() ? 0.1 : 0) + (d.policy.trim() ? 0.1 : 0) + (d.dir >= 0 ? 0.05 : 0) + Math.min(0.6, R.O.length * 0.12 + R.O.filter((x) => x.n === 5).length * 0.05));
}

function sample(d: Ch4Data): Ch4Data {
  return {
    ...d,
    vision: d.vision || "(예시) 모든 경찰관이 안전하게 출동하고 안전하게 돌아오는 관서",
    goals: [
      {
        t: "(예시) 출동·순찰 중 공상을 현장 위험 정보 중심으로 줄인다",
        k: 1,
        keep: "(예시) 월례 간부 회의에 진행 상황을 고정 안건으로 올린다",
        objs: [
          { t: "(예시) 6월 30일까지 지구대 112 출동 유형 5개의 작업위험분석을 마친다", o: "(예시) 경무과 안전 담당", r: "(예시) 2명, 현장 면담 시간", d: "", s: [1, 1, 1, 1, 0], lk: 1 },
          { t: "(예시) 무사고를 달성한다", o: "", r: "", d: "", s: [0, 0, 0, 0, 0], lk: 0 },
        ],
      },
    ],
  };
}

export const ch04: ChapterModule<Ch4Data> = { no: 4, defaults, normalize, toText, progress, sample };

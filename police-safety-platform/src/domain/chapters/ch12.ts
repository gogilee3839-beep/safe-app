/* 제12장 작업 위험 분석(JHA) 작성 도우미 */
import type { Cfg } from "../config";
import { type ChapterModule, type Tone, isObj, num, numArr, str, today } from "./types";

export const HI12 = ["없음", "아차사고", "부상·손상", "중대 사고"];
export const HIP12 = [0, 2, 4, 6];
export const EX12 = ["드물지만 위험한 비정형 업무", "최근 공정·장비·절차 변경", "주민·외부인 노출", "잦은 인사이동·순환 배치", "강한 힘·불편한 자세·진동"];
export type W5Key = "who" | "what" | "where" | "when" | "why" | "how";
export const W5: [W5Key, string, string][] = [
  ["who", "누가", "누가 하나, 누구에게 영향이 가나"],
  ["what", "무엇을", "어떤 도구·자재·장비를 쓰나"],
  ["where", "어디서", "어떤 장소·환경인가"],
  ["when", "언제", "언제·얼마나 오래, 교육은 받았나"],
  ["why", "왜", "왜 이 단계가 필요한가, 절차가 지켜지나"],
  ["how", "어떻게", "어떤 동작·순서로 하나"],
];
export const CL12 = ["제거·대체", "공학적 통제", "관리적 통제", "보호구"];
export const PR12: [string, string[]][] = [
  ["과업 요구", ["시간 압박·서두름", "기억할 것이 많음", "여러 일 동시 수행", "반복·단조로움", "되돌릴 수 없는 동작", "해석이 필요한 정보", "목표·역할 불명확", "기준 없음·불명확"]],
  ["개인 역량", ["처음 해 보는 일", "지식 부족·잘못된 이해", "새 기법·장비", "부정확한 소통 습관", "숙련 부족", "문제 해결 미숙", "안전에 둔감한 태도", "피로·질병"]],
  ["작업 환경", ["방해·주의 산만", "평소와 다른 변경", "헷갈리는 표시·조작부", "임시 조치·고장 계기", "숨은 장비 반응", "예상 밖 장비 상태", "확인할 다른 표시 없음", "동료 간 갈등"]],
  ["인간 본성", ["스트레스", "습관대로 하기", "확인 없는 가정", "과신·안일함", "지름길 생각", "위험 과소평가", "인지 편향", "짧은 기억"]],
];

export interface Step12 {
  t: string;
  w: Record<W5Key, string>;
  hz: string;
  ctl: string;
  cl: number;
  pr: number[][];
}
export interface Job12 {
  n: string;
  fq: number;
  hi: number;
  nw: number;
  ex: number[];
  steps: Step12[];
  team: string;
  dt: string;
  rv: string;
  wk: number;
  ok: number;
}
export interface Ch12Data {
  tab: number;
  jobs: Job12[];
  sel: number;
}

export const newStep = (): Step12 => ({ t: "", w: { who: "", what: "", where: "", when: "", why: "", how: "" }, hz: "", ctl: "", cl: -1, pr: [[], [], [], []] });
export const newJob = (): Job12 => ({ n: "", fq: 3, hi: 0, nw: 0, ex: [0, 0, 0, 0, 0], steps: [], team: "", dt: "", rv: "", wk: 0, ok: 0 });

const defaults = (): Ch12Data => ({ tab: 0, jobs: [], sel: -1 });

function normStep(x: unknown): Step12 {
  const s = isObj(x) ? x : {};
  const w = isObj(s.w) ? s.w : {};
  const pr = Array.isArray(s.pr) ? s.pr.map((g) => (Array.isArray(g) ? g.map((v) => num(v, 0)) : [])) : [];
  while (pr.length < 4) pr.push([]);
  return { t: str(s.t), w: { who: str(w.who), what: str(w.what), where: str(w.where), when: str(w.when), why: str(w.why), how: str(w.how) }, hz: str(s.hz), ctl: str(s.ctl), cl: num(s.cl, -1), pr };
}

function normalize(raw: unknown): Ch12Data {
  const o = isObj(raw) ? raw : {};
  const jobs = Array.isArray(o.jobs)
    ? o.jobs.filter(isObj).map((j) => ({
        n: str(j.n),
        fq: num(j.fq, 3),
        hi: num(j.hi, 0),
        nw: num(j.nw, 0),
        ex: numArr(j.ex, 5, 0),
        steps: Array.isArray(j.steps) ? j.steps.map(normStep) : [],
        team: str(j.team),
        dt: str(j.dt),
        rv: str(j.rv),
        wk: num(j.wk, 0),
        ok: num(j.ok, 0),
      }))
    : [];
  const sel = num(o.sel, -1);
  return { tab: num(o.tab, 0), jobs, sel: sel >= jobs.length ? -1 : sel };
}

export const score12 = (j: Job12, cfg: Cfg) => (+j.fq || 0) + HIP12[j.hi || 0] + (j.nw ? cfg.new12 : 0) + j.ex.filter(Boolean).length;
export function rank12(d: Ch12Data, cfg: Cfg) {
  return d.jobs
    .map((j, i) => ({ j, i, s: score12(j, cfg) }))
    .filter((o) => o.j.n.trim())
    .sort((a, b) => b.s - a.s || b.j.hi - a.j.hi || b.j.fq - a.j.fq);
}
export const precursorCount = (s: Step12) => s.pr.reduce((a, g) => a + g.filter(Boolean).length, 0);

export function stepWarnings(s: Step12, cfg: Cfg): [Tone, string][] {
  const w: [Tone, string][] = [];
  if (!s.t.trim()) return w;
  if (s.hz.trim() && !s.ctl.trim()) w.push(["bad", "통제 수단 없음"]);
  if (!s.hz.trim()) w.push(["warn", "위해 미식별 — 단순해 보여도 위험이 없다고 가정하지 마세요"]);
  if (s.ctl.trim() && s.cl === 3) w.push(["warn", "보호구는 마지막 수단 — 더 위 단계 통제를 먼저 검토"]);
  if (s.ctl.trim() && s.cl < 0) w.push(["warn", "통제 단계 미선택"]);
  const n = precursorCount(s);
  if (n >= cfg.pre12) w.push(["bad", `오류 전조 ${n}개 — 오류가 나기 쉬운 단계`]);
  const nw = W5.filter((q) => !s.w[q[0]].trim()).length;
  if (nw >= 4) w.push(["warn", `육하원칙 ${6 - nw}/6만 답함`]);
  return w;
}

export function table12(j: Job12) {
  return j.steps
    .filter((s) => s.t.trim())
    .map((s, k) => ({ k: k + 1, t: s.t, hz: s.hz.trim(), ctl: s.ctl.trim(), cl: s.cl >= 0 ? CL12[s.cl] : "", pr: PR12.flatMap((g, gi) => g[1].filter((_, xi) => s.pr[gi][xi])) }));
}

export const reviewOverdue = (j: Job12, cfg: Cfg, T = today()) => !!j.rv && (new Date(T + "T00:00").getTime() - new Date(j.rv + "T00:00").getTime()) / 864e5 > cfg.rev12;

export function tsv12(J: Job12): string {
  let t = `[작업 위험 분석] ${J.n}\n작성 팀: ${J.team || "-"} / 작성일: ${J.dt || "-"} / 검토일: ${J.rv || "-"} / ${J.ok ? "확정" : "초안"}\n단계\t위해\t통제 수단\t통제 단계\t주의할 오류 전조\n`;
  table12(J).forEach((r) => (t += `${r.k}. ${r.t}\t${r.hz.replace(/\n/g, " / ")}\t${r.ctl.replace(/\n/g, " / ") || "(없음)"}\t${r.cl}\t${r.pr.join(", ")}\n`));
  return t;
}

export function summary12(d: Ch12Data, cfg: Cfg) {
  const R = rank12(d, cfg),
    top = R.slice(0, cfg.top12);
  const done = top.filter((o) => o.j.steps.some((s) => s.t.trim()) && table12(o.j).every((r) => !r.hz || r.ctl)).length;
  const all = d.jobs.reduce((a, x) => a + x.steps.filter((s) => s.t.trim()).length, 0);
  const nc = d.jobs.reduce((a, x) => a + table12(x).filter((r) => r.hz && !r.ctl).length, 0);
  return { R, top, done, all, nc };
}

function toText(d: Ch12Data, cfg: Cfg): string {
  const R = rank12(d, cfg);
  let t = "■ 제12장 작업 위험 분석(JHA)\n[직무 우선순위]\n순위\t직무\t점수\t빈도\t사고 이력\t신규\n";
  R.forEach((o, k) => (t += `${k + 1}\t${o.j.n}\t${o.s}\t${o.j.fq}\t${HI12[o.j.hi]}\t${o.j.nw ? "신규" : ""}\n`));
  d.jobs.forEach((J) => {
    if (J.n.trim() && J.steps.some((s) => s.t.trim())) t += "\n" + tsv12(J);
  });
  return t;
}

function progress(d: Ch12Data, cfg: Cfg): number {
  const R = rank12(d, cfg);
  return Math.min(1, Math.min(0.3, R.length * 0.06) + Math.min(0.5, d.jobs.reduce((a, x) => a + table12(x).filter((r) => r.hz && r.ctl).length, 0) * 0.08) + (d.jobs.some((j) => j.ok) ? 0.2 : 0));
}

function sample(d: Ch12Data): Ch12Data {
  const J = (n: string, fq: number, hi: number, nw: number, ex: number[]): Job12 => ({ ...newJob(), n: "(예시) " + n, fq, hi, nw, ex });
  const jobs = [J("심야 주취자 신고 현장 출동", 5, 2, 0, [1, 0, 1, 0, 1]), J("교통사고 현장 처리", 4, 2, 0, [1, 1, 0, 0, 0]), J("피의자 호송", 3, 1, 0, [0, 0, 0, 1, 1]), J("112상황실 야간 교대 근무", 5, 0, 0, [0, 0, 0, 0, 0]), J("드론 활용 실종자 수색", 2, 0, 1, [0, 1, 1, 1, 0])];
  const st = (t: string, w: Record<W5Key, string>, hz: string, ctl: string, cl: number, pr: number[][]): Step12 => ({ t: "(예시) " + t, w, hz, ctl, cl, pr });
  const j = jobs[0];
  j.team = "(예시) 지구대 순찰팀 2명, 순찰팀장, 경무과 안전 담당";
  j.dt = today();
  j.wk = 1;
  j.steps = [
    st("현장에 도착해 순찰차를 세운다", { who: "순찰팀 2인", what: "순찰차, 경광등, 무전기", where: "주택가 골목", when: "심야 신고 직후", why: "안전하게 접근할 위치 확보", how: "출입구가 보이는 곳에 정차, 도착 보고" }, "(예시) 어두운 골목에서 대상자 위치 파악 지연", "(예시) 도착 전 상황실과 신고 내용·흉기 여부 확인", 1, [[1], [], [0, 0, 0, 0, 0, 1], [0, 0, 1]]),
    st("대상자에게 다가가 상태를 확인한다", { who: "2인", what: "방검복, 손전등, 바디캠", where: "현장", when: "", why: "", how: "" }, "(예시) 갑작스러운 폭행·흉기 공격", "(예시) 2인 대형 유지, 거리 확보, 바디캠 작동", 2, [[1, 0, 1], [0, 0, 0, 0, 1], [1], [0, 1, 0, 1]]),
    st("상황을 판단하고 상황실에 보고한다", { who: "", what: "", where: "", when: "", why: "", how: "" }, "", "", -1, [[], [], [], []]),
  ];
  return { ...d, jobs, sel: -1, tab: 0 };
}

export const ch12: ChapterModule<Ch12Data> = { no: 12, defaults, normalize, toText, progress, sample };

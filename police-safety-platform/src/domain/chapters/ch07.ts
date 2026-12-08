/* 제7장 리더십과 안전 문화 평가 */
import type { Cfg } from "../config";
import { type ChapterModule, type Tone, isObj, num, numArr, str } from "./types";

export const RK7 = ["책임", "권한", "책임성"];
export const RKD7 = ["맡은 일을 해낼 의무 · 아래에서 위로", "일을 해낼 수 있게 위에서 내려 주는 힘 · 위에서 아래로", "결과를 설명할 의무 · 위임할 수 없음"];
export const IND7 = ["손실 전(선행)", "손실 후(후행)"];
export const SYS7 = ["행동·성과 기준이 정책·절차·규칙으로 정해져 있다", "기준을 지킬 자원(안전한 작업장·교육·감독)을 제공한다", "성과를 재는 측정 체계가 있다", "좋은 결과와 나쁜 결과를 알맞게 적용한다", "조직 전체에 같은 방식으로 적용한다"];
export const CON7 = ["새 제도를 도입할 때 처벌 없이 익히는 학습 기간을 둔다", "부정적 조치보다 긍정적 피드백을 중심으로 한다"];
export const EX7: [string, number][][] = [
  [["안전과 일정이 부딪힐 때 우선순위를 결정한다", 0], ["안전 프로세스에 필요한 예산·인력·장비를 배정한다", 1], ["관리자·감독자의 안전 업무 수행을 평가한다", 2], ["직원의 위험 보고에 제때 답하는 체계를 마련한다", 0]],
  [["담당 구역의 정기 점검에 참여하고 위험 시정을 요구한다", 0], ["안전 위원회·직원 권고에 후속 조치를 결정한다", 1], ["감독자의 안전 성과를 선행 활동 기준으로 평가한다", 2], ["새 시설·장비·공정의 위험 검토를 거치게 한다", 0]],
  [["체크리스트로 작업 구역을 자주 점검한다", 0], ["위험한 작업을 멈추게 한다", 1], ["손실 사건의 근본 원인을 조사한다", 0], ["스스로 해결할 수 없는 자원 문제를 위로 보고한다", 2]],
  [["발견한 위험과 불안전 상황을 보고한다", 0], ["안전이 의심되면 작업을 멈추고 지시를 받는다", 1], ["작업위험분석과 주간 점검에 함께한다", 0], ["근무 전 회의에 참석한다", 2]],
];

/** k: 구분(0 책임·1 권한·2 책임성), l: 뒷받침하는 책임 인덱스, ind: 지표 성격 */
export interface Item7 {
  t: string;
  k: number;
  l: number;
  ind: number;
}
export interface Level7 {
  n: string;
  items: Item7[];
  stop: number;
  res: number;
}
export interface Ch7Data {
  lv: Level7[];
  cur: number;
  sys: number[];
  con: number[];
}

export const newLevel = (n: string): Level7 => ({ n, items: [], stop: 0, res: 0 });
const defaults = (): Ch7Data => ({ lv: [newLevel("기관장·리더십 팀"), newLevel("부서장·관리자"), newLevel("팀장·감독자"), newLevel("담당자·직원")], cur: 0, sys: [0, 0, 0, 0, 0], con: [0, 0] });

function normalize(raw: unknown): Ch7Data {
  const o = isObj(raw) ? raw : {};
  const lv = Array.isArray(o.lv)
    ? o.lv.filter(isObj).map((l) => ({
        n: str(l.n),
        items: Array.isArray(l.items) ? l.items.filter(isObj).map((x) => ({ t: str(x.t), k: num(x.k, 0), l: num(x.l, -1), ind: num(x.ind, 0) })) : [],
        stop: num(l.stop, 0),
        res: num(l.res, 0),
      }))
    : defaults().lv;
  if (!lv.length) lv.push(newLevel("계층"));
  const cur = num(o.cur, 0);
  return { lv, cur: cur >= lv.length || cur < 0 ? 0 : cur, sys: numArr(o.sys, 5, 0), con: numArr(o.con, 2, 0) };
}

/** 항목 i 삭제 (연결도 정리) */
export function deleteItem7(l: Level7, i: number): Level7 {
  return { ...l, items: l.items.filter((_, k) => k !== i).map((x) => ({ ...x, l: x.l === i ? -1 : x.l > i ? x.l - 1 : x.l })) };
}

/** 부록 예시 항목 넣기: 권한·책임성은 새로 넣은 첫 책임에 연결 */
export function addExamples7(l: Level7, levelIndex: number): Level7 {
  const E = EX7[levelIndex];
  if (!E) return l;
  const base = l.items.length;
  const added = E.map(([t, k]) => ({ t: "(예시) " + t, k, l: -1, ind: 0 }));
  const first = added.findIndex((x) => x.k === 0);
  const r = first < 0 ? -1 : base + first;
  return { ...l, items: [...l.items, ...added.map((x) => (x.k && r >= 0 ? { ...x, l: r } : x))] };
}

export type Warn7 = [Tone, string, string, string];

export function analyze7(d: Ch7Data) {
  return d.lv.map((l, li) => {
    const I = l.items.filter((x) => x.t.trim()),
      cnt = [0, 0, 0];
    I.forEach((x) => cnt[x.k]++);
    const w: Warn7[] = [];
    l.items.forEach((x, i) => {
      if (x.k !== 0 || !x.t.trim()) return;
      const has = (k: number) => l.items.some((y) => y.k === k && y.l === i && y.t.trim());
      if (!has(1)) w.push(["bad", "권한 없는 책임", x.t, "이 책임을 해낼 권한(자원·지출 한도·위험 처리·작업 중단)을 문서로 내려 주세요. 권한 없는 책임은 불만과 좌절을 낳습니다."]);
      if (!has(2)) w.push(["warn", "책임성 미배정", x.t, "결과를 누구에게, 언제, 무엇으로 설명할지 정하세요."]);
    });
    if (cnt[1] && !cnt[0]) w.push(["warn", "권한 과다 가능성", "", "권한만 있고 책임이 없습니다. 권한에 맞는 책임과 설명 의무를 함께 정하세요."]);
    const acc = I.filter((x) => x.k === 2);
    if (acc.length && acc.every((x) => x.ind === 1)) w.push(["warn", "후행 지표로만 책임을 물음", "", "부상률처럼 직접 통제하기 어려운 결과로만 묻고 있습니다. 근무 전 회의, 일대일 대화, 위험 시정 추적 같은 손실 전 활동으로 바꾸세요."]);
    if (cnt[0] && !l.stop) w.push(["warn", "작업 중단 권한 미확인", "", "위험한 작업을 멈출 권한이 직무 설명서에 있는지 확인하세요. 모든 직무에 들어가야 할 권한입니다."]);
    if (cnt[0] && !l.res) w.push(["warn", "자원 문서화 미확인", "", "배정된 인력·장비·교육·예산을 문서로 남기세요."]);
    if (li === 0 && I.length && !cnt[2]) w.push(["bad", "최고 리더십의 책임성 없음", "", "책임성은 위임되지 않습니다. 업무를 아래로 위임해도 최종 설명 책임은 최고 리더십에 남습니다."]);
    return { l, li, cnt, w, n: I.length };
  });
}

export function tsv7(d: Ch7Data): string {
  let t = "계층\t구분\t내용\t뒷받침하는 책임\t지표\t비고\n";
  d.lv.forEach((l) =>
    l.items.forEach((x, i) => {
      if (!x.t.trim()) return;
      let nt = "";
      if (x.k === 0) {
        const h = (k: number) => l.items.some((y) => y.k === k && y.l === i && y.t.trim());
        nt = (h(1) ? "" : "[권한 없음]") + (h(2) ? "" : "[책임성 없음]");
      }
      t += `${l.n}\t${RK7[x.k]}\t${x.t}\t${x.k && l.items[x.l] ? l.items[x.l].t : ""}\t${x.k === 2 ? IND7[x.ind] : ""}\t${nt}\n`;
    }),
  );
  return t;
}

export const systemOk = (d: Ch7Data, cfg: Cfg) => d.sys.filter(Boolean).length >= cfg.sysMin;

function toText(d: Ch7Data): string {
  const A = analyze7(d);
  let t = "■ 제7장 리더십과 안전 문화 평가 — 계층별 안전 책임 배정표\n" + tsv7(d) + "\n[경고]\n";
  let any = 0;
  A.forEach((a) =>
    a.w.forEach((w) => {
      any = 1;
      t += `- ${a.l.n}: ${w[1]}${w[2] ? " — " + w[2] : ""}\n`;
    }),
  );
  if (!any) t += "- 없음\n";
  t += `[책임 체계] ${d.sys.filter(Boolean).length}/5 · 학습 기간 ${d.con[0] ? "있음" : "없음"} · 긍정 피드백 중심 ${d.con[1] ? "예" : "아니오"}\n`;
  return t;
}

function progress(d: Ch7Data): number {
  const A = analyze7(d);
  return Math.min(1, Math.min(0.6, A.filter((a) => a.n).length * 0.15) + d.sys.filter(Boolean).length * 0.06 + (A.every((a) => !a.w.some((w) => w[0] === "bad")) && A.some((a) => a.n) ? 0.1 : 0));
}

/** 앞 4개 계층에 부록 예시 항목 */
function sample(d: Ch7Data): Ch7Data {
  return { ...d, lv: d.lv.map((l, i) => (i < 4 && !l.items.length ? addExamples7(l, i) : l)) };
}

export const ch07: ChapterModule<Ch7Data> = { no: 7, defaults, normalize, toText, progress, sample };

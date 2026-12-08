/* 제10장 위험 관리 기본 원칙 — 기관 위험 지도 */
import type { Cfg } from "../config";
import { type ChapterModule, type Tone, isObj, num, numArr, str } from "./types";

export const RS10 = ["회피", "통제", "이전", "수용"];
export const SP10 = ["1 기관 신뢰·이미지", "2 운영·서비스 중단", "3 주민·제3자 피해", "4 직원 피해", "5 법규·감사 지적"];
export const ST10: [string, string][] = [
  ["목적 정의", "무엇을 위해 평가하나 — 우선순위와 기관에 미칠 영향"],
  ["대상 범위 정의", "사람·장비·자재·환경·정책이 어떻게 맞물려 위험을 만드나"],
  ["유해 요인 식별", "우리는 무엇을, 어떻게 하나 — 빠짐없이 훑기"],
  ["위험 분석", "발생 확률과 심각도를 수치·서술로 추정"],
  ["우선순위 정하기", "허용 기준과 비교해 순서 매기기"],
  ["실행 계획", "가장 높은 위험부터 대응 계획 세우기"],
  ["통제 이행·잔여 위험 평가", "통제가 효과 있는지 확인하고 남은 위험 평가"],
  ["체계 수정", "결과를 안전 관리 체계에 반영하고 다시 돌기"],
];
export const IQ10 = ["기관이 전사적 위험 관리(예: ISO 31000) 방식을 쓰는지 확인했다", "현재 위험 관리 절차의 성격과 범위, 의무 사항을 안다", "위험 관리 담당 부서와 신뢰 관계를 만들었다", "그 절차에 안전 기준이 들어 있는지 확인했다", "그 부서가 위험을 어떻게 평가하고 어떤 지표를 쓰는지 안다", "그 부서의 자원 중 안전 관리에 보탬이 될 것을 찾았다", "위험 관리 기준이 전달되는 경로를 알고 함께 쓸 수 있는지 봤다", "위험·유해 요인·사고·우려 정보를 서로 나누는 체계가 있다"];

export interface RiskItem {
  n: string;
  p: number;
  i: number;
  dep: string;
  ctl: string;
  /** 잔여 확률·영향 (0 = 미평가) */
  rp: number;
  ri: number;
  /** 대응 RS10 인덱스, -1 미선택 */
  rs: number;
  /** 영향 범위 SP10 인덱스 */
  lv: number;
  note: string;
}
export interface Ch10Data {
  items: RiskItem[];
  sel: number;
  showR: number;
  steps: { ok: number; m: string }[];
  iq: number[];
}

export const newRiskItem = (): RiskItem => ({ n: "", p: 3, i: 3, dep: "", ctl: "", rp: 0, ri: 0, rs: -1, lv: -1, note: "" });

const defaults = (): Ch10Data => ({ items: [], sel: -1, showR: 0, steps: ST10.map(() => ({ ok: 0, m: "" })), iq: IQ10.map(() => 0) });

function normalize(raw: unknown): Ch10Data {
  const o = isObj(raw) ? raw : {};
  const items: RiskItem[] = Array.isArray(o.items)
    ? o.items.filter(isObj).map((x) => ({
        n: str(x.n), p: num(x.p, 3), i: num(x.i, 3), dep: str(x.dep), ctl: str(x.ctl),
        rp: num(x.rp, 0), ri: num(x.ri, 0), rs: num(x.rs, -1), lv: num(x.lv, -1), note: str(x.note),
      }))
    : [];
  const steps = Array.isArray(o.steps) ? o.steps.filter(isObj).map((s) => ({ ok: num(s.ok, 0), m: str(s.m) })) : [];
  while (steps.length < ST10.length) steps.push({ ok: 0, m: "" });
  const sel = num(o.sel, -1);
  return { items, sel: sel >= items.length ? -1 : sel, showR: num(o.showR, 0), steps, iq: numArr(o.iq, IQ10.length, 0) };
}

export const score10 = (p: number, i: number) => (+p || 0) * (+i || 0);

export function band10(s: number, cfg: Cfg): [Tone | "", string] {
  return s >= cfg.rHi ? ["bad", "용납 불가"] : s >= cfg.rMid ? ["warn", "줄여야 함(ALARP)"] : s > 0 ? ["ok", "수용 가능"] : ["", "미평가"];
}

export function warnings10(x: RiskItem, cfg: Cfg): [Tone, string][] {
  const s = score10(x.p, x.i),
    r = score10(x.rp, x.ri),
    w: [Tone, string][] = [];
  if (!x.n.trim()) return w;
  if (s >= cfg.rMid && !x.ctl.trim()) w.push(["bad", "통제 수단 없음"]);
  if (!x.dep.trim()) w.push(["warn", "담당 부서 없음"]);
  if (x.rs === 3 && s >= cfg.rHi) w.push(["bad", "용납 불가 위험을 수용"]);
  if (x.rs === 3 && !x.note.trim()) w.push(["warn", "수용 근거 미기록"]);
  if (x.ctl.trim() && !r) w.push(["warn", "잔여 위험 미평가"]);
  if (r && r > s) w.push(["bad", "잔여가 처음보다 큼"]);
  if (r >= cfg.rHi) w.push(["bad", "통제 후에도 용납 불가"]);
  if (+x.i === 5 && +x.p <= 2) w.push(["warn", "드물지만 치명적 — 놓치기 쉬움"]);
  return w;
}

export interface RankedRisk {
  x: RiskItem;
  j: number;
  s: number;
  r: number;
}
export function ranked10(d: Ch10Data): RankedRisk[] {
  return d.items
    .map((x, j) => ({ x, j, s: score10(x.p, x.i), r: score10(x.rp, x.ri) }))
    .filter((o) => o.x.n.trim())
    .sort((a, b) => b.s - a.s || b.x.i - a.x.i);
}

function toText(d: Ch10Data, cfg: Cfg): string {
  let t = "■ 제10장 위험 관리 기본 원칙 — 기관 위험 지도\n[위험 등록부]\n번호\t위험\t확률\t영향\t점수\t판정\t담당 부서\t통제 수단\t대응\t잔여 확률\t잔여 영향\t잔여 점수\t영향 범위\t경고\n";
  d.items.forEach((x, j) => {
    if (!x.n.trim()) return;
    const s = score10(x.p, x.i),
      r = score10(x.rp, x.ri);
    t +=
      [j + 1, x.n, x.p, x.i, s, band10(s, cfg)[1], x.dep, x.ctl, x.rs >= 0 ? RS10[x.rs] : "", x.rp || "", x.ri || "", r || "", x.lv >= 0 ? SP10[x.lv] : "", warnings10(x, cfg).map((w) => w[1]).join(", ")].join("\t") + "\n";
  });
  t += `(판정 기준 초안: ${cfg.rHi}점 이상 용납 불가, ${cfg.rMid}점 이상 줄여야 함)\n\n[위험 평가 8단계]\n`;
  d.steps.forEach((s, k) => {
    t += `${s.ok ? "☑" : "☐"} ${k + 1}. ${ST10[k][0]}${s.m.trim() ? " — " + s.m.trim() : ""}\n`;
  });
  t += `\n[위험 관리 부서 연계] ${d.iq.filter(Boolean).length}/8 확인\n`;
  return t;
}

function progress(d: Ch10Data): number {
  return Math.min(1, Math.min(0.4, d.items.filter((x) => x.n.trim()).length * 0.07) + d.steps.filter((s) => s.ok).length * 0.05 + d.iq.filter(Boolean).length * 0.025);
}

function sample(d: Ch10Data): Ch10Data {
  const A = (n: string, p: number, i: number, dep: string, ctl: string, rp: number, ri: number, rs: number, lv: number, note: string): RiskItem => ({
    n: "(예시) " + n, p, i, dep: dep ? "(예시) " + dep : "", ctl: ctl ? "(예시) " + ctl : "", rp, ri, rs, lv, note: note ? "(예시) " + note : "",
  });
  return {
    ...d,
    sel: -1,
    items: [
      A("112 출동 현장 흉기 피습", 3, 5, "생활안전과(지구대)", "방검복 착용·2인 출동 원칙, 도착 전 상황실 정보 확인", 2, 4, 1, 3, ""),
      A("상황실 정전·통신 두절", 2, 5, "112치안종합상황실", "", 0, 0, -1, 1, ""),
      A("교통 근무 중 차량 충돌", 3, 5, "교통과", "라바콘·경광봉, 야간 반사조끼 착용", 2, 4, 1, 3, ""),
      A("피의자 호송 중 도주·폭행", 2, 4, "형사과", "2인 호송, 차량 잠금 확인", 1, 3, 1, 2, ""),
      A("순찰 중 미끄러짐·넘어짐", 4, 3, "지구대", "겨울철 미끄럼 방지 신발, 계단·경사로 주의 안내", 2, 2, 1, 3, "공상 원인 가운데 가장 많은 유형(안전사고)"),
      A("충격 사건 이후 심리 위기", 3, 4, "경무과", "", 0, 0, -1, 3, "동료 상담·전문 상담 연계 필요"),
    ],
  };
}

export const ch10: ChapterModule<Ch10Data> = { no: 10, defaults, normalize, toText, progress, sample };

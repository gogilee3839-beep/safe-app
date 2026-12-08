/* 업무별 안전 신호등 (「경찰청과 그 소속기관 직제」 관·국 기준 12개 기능 · 원본 S.fm / S.fx 호환) */
import { z } from "zod";
import { SAFETY_FUNCTIONS, normalizeFuncId, type FmapFunc, type FmapTask, type SignalFuncId } from "@/content/functions";
import TOOLN_RAW from "@/content/data/TOOLN.json";
import { isObj, str } from "./chapters/types";
import { orgPath } from "./org";
import type { OrgMeta } from "./workspace";

export type { FmapFunc, FmapTask, SignalFuncId };
export const FMAP = SAFETY_FUNCTIONS;
export const TOOLN = TOOLN_RAW as Record<string, string>;

export type SignalStatus = -1 | 0 | 1 | 2;
export const SIGNAL_LABELS = ["괜찮음", "빈틈 있음", "바로 손봐야 함"] as const;
export const SIGNAL_TONES = ["ok", "warn", "bad"] as const;
export const SIGNAL_ICONS = ["🟢", "🟡", "🔴"] as const;

export const QUICK_RISK_PRESETS = [
  "야간 교대·인계 누락",
  "보호장구·장비 노후·부족",
  "인력 부족·단독 현장 대응",
  "주취·피의자 돌발 위험",
  "야간·연속근무 피로 누적",
  "현장 시야·동선 불량",
] as const;

export const QUICK_RISK_BY_FUNC: Record<SignalFuncId, readonly string[]> = {
  cp: ["야간 교대·인계 누락", "1인 출동·인력 부족", "주취자·흉기 돌발 저항", "순찰차·보호장구 노후·부족"],
  lt: ["야간 단속 2차 추돌·시야 불량", "가정폭력·스토킹 현장 재피해 위험", "혼잡 교차로·행사장 차량 접촉", "우천·야간 반사장비 미비"],
  gd: ["집회·시위 인파 압박·충돌 위험", "장시간 대기·혹서·혹한 피로 누적", "경비 지휘·무전 연락 혼선", "합동훈련·현장 통제선 미흡"],
  in: ["현장 정보활동 중 신변·충돌 우려", "비공개 정보·보안 문서 관리 허점", "유관부서 상황 공유 지연", "야간·돌발 집회 동향 파악 지연"],
  fp: ["신규 장비 현장 안전 검증 미흡", "전산·AI 시스템 장애 시 업무 마비", "장비 운용 매뉴얼·교육 부족", "배터리·전산실 설비 안전 미흡"],
  ic: ["외국인 현장 대응 시 의사소통·오해 위험", "국외 파견·출장 경찰관 안전 수칙 미비", "국제행사 경비·통역 협조 지연", "문화·법제 차이로 인한 돌발 상황"],
  iv: ["압수수색·체포 현장 돌발 저항", "야간·연속 조사 피로 누적", "현장 진입 전 사전 위험 파악 부족", "포렌식·전자장비 운반·보관 위험"],
  cr: ["강력·마약 피의자 검거·호송 돌발 위험", "변사·감식 현장 유해물질·감염 노출", "참사·강력사건 후 트라우마·심리 부담", "잠복·추적 중 차량·야간 사고 위험"],
  ns: ["안보 현장 압수수색·보안 노출 위험", "장시간 집중 수사 피로 누적", "비밀·보안 자료 이송 관리 허점", "현장 진입 시 지원 인력 부족"],
  sp: ["수사관 안전·인권 지침 현장 미전파", "과도한 사건 배당·업무 과부하", "수사 현장 사고 사례 매뉴얼 미반영", "신규 수사관 현장 안전 교육 부족"],
  ad: ["보호장구·안전 예산 확보 부족", "직장 안전교육 형식화·현장 괴리", "청사 시설·주차장 안전 점검 미흡", "안전 협의체 현장 의견 수렴 부족"],
  au: ["악성·특이 민원인 폭언·폭행 위험", "감찰·조사 대상자 심리 위기·자해 우려", "피해자·동료 보호 절차 현장 미숙", "사고 직후 과도한 책임 추궁 분위기"],
};

export const QUICK_ACTION_PRESETS = [
  "2인 1조 현장 대응 원칙 재확인",
  "보호장구·안전장비 점검 및 교체 요청",
  "교대·업무 전 1분 인계 체크표 적용",
  "상급부서 인력·장비 보강 건의",
  "현장 안전 수칙 재전파·팀 교육 실시",
  "야간·연속근무 휴식·교대 간격 조정",
] as const;

export const QUICK_ACTION_BY_FUNC: Partial<Record<SignalFuncId, readonly string[]>> = {
  cp: ["순찰차 장비·무전기 출동 전 점검", "주취·흉기 신고 지원 출동 체계 확인"],
  lt: ["야간 단속 경광등·안전콘 선배치", "가정폭력 고위험군 사전 이력 확인"],
  gd: ["현장 교대·휴식조 편성 및 식수 확보", "무전 채널·비상 철수 동선 사전 공유"],
  iv: ["압수수색·체포 전 사전 브리핑 실시", "장시간 조사 교대·휴식 기준 적용"],
  cr: ["호송 전 수갑·동선·인원 2중 확인", "감식 보호복 착용 및 심리지원 연계"],
  au: ["특이민원 2인 응대·비상벨 작동 점검", "사고 발생 시 동료 심리지원 우선 연계"],
};

export function riskPresetsForFunc(funcId: string): readonly string[] {
  const norm = normalizeFuncId(funcId) as SignalFuncId;
  return QUICK_RISK_BY_FUNC[norm] ?? QUICK_RISK_PRESETS;
}

export function actionPresetsForFunc(funcId: string): readonly string[] {
  const norm = normalizeFuncId(funcId) as SignalFuncId;
  const specific = QUICK_ACTION_BY_FUNC[norm] ?? [];
  const merged = [...specific, ...QUICK_ACTION_PRESETS];
  const unique: string[] = [];
  for (const item of merged) {
    if (!unique.includes(item)) unique.push(item);
    if (unique.length >= 6) break;
  }
  return unique;
}

export interface SignalEntry {
  who: string;
  st: SignalStatus;
  rk: string;
  nx: string;
}

export interface CustomSignalItem {
  id: string;
  /** FMAP 기능 id */
  f: string;
  /** 업무 이름 */
  n: string;
}

export interface SignalsData {
  fm: Record<string, SignalEntry>;
  fx: CustomSignalItem[];
}

export interface SignalsRecord extends SignalsData {
  version: number;
  updatedAt: string;
}

export interface SignalItemView {
  id: string;
  funcId: string;
  funcName: string;
  name: string;
  chapters: number[];
  custom: boolean;
}

export interface SignalSummary {
  total: number;
  set: number;
  unset: number;
  whoCount: number;
  counts: [number, number, number];
  urgent: { funcId: string; funcName: string; id: string; name: string; chapters: number[] }[];
}

export const SignalEntrySchema = z.object({
  who: z.string().max(120).default(""),
  st: z.union([z.literal(-1), z.literal(0), z.literal(1), z.literal(2)]).default(-1),
  rk: z.string().max(300).default(""),
  nx: z.string().max(300).default(""),
});

export const CustomSignalItemSchema = z.object({
  id: z.string().min(1).max(64),
  f: z.string().min(1).max(20),
  n: z.string().trim().min(1).max(120),
});

export const SignalsPutSchema = z.object({
  fm: z.record(z.string(), SignalEntrySchema),
  fx: z.array(CustomSignalItemSchema).max(200).optional(),
  version: z.number().int().nonnegative(),
});

export const AddSignalItemSchema = z.object({
  funcId: z.string().min(1).max(20),
  name: z.string().trim().min(1, "업무 이름을 입력하세요").max(120),
});

const FUNC_IDS = new Set<string>(FMAP.map((f) => f[0]));

export const emptyEntry = (): SignalEntry => ({ who: "", st: -1, rk: "", nx: "" });

function clampStatus(v: unknown): SignalStatus {
  const n = Number(v);
  return n === 0 || n === 1 || n === 2 ? n : -1;
}

export function defaultSignals(): SignalsData {
  const fm: Record<string, SignalEntry> = {};
  for (const f of FMAP) for (const t of f[2]) fm[t[0]] = emptyEntry();
  return { fm, fx: [] };
}

export function normalizeSignals(raw: unknown): SignalsData {
  const o = isObj(raw) ? raw : {};
  const rawFm = isObj(o.fm) ? o.fm : {};
  const rawFx = Array.isArray(o.fx) ? o.fx : [];

  const fx: CustomSignalItem[] = [];
  const seen = new Set<string>();
  for (const item of rawFx) {
    if (!isObj(item)) continue;
    const id = str(item.id).trim();
    const f = normalizeFuncId(str(item.f).trim());
    const n = str(item.n).trim();
    if (!id || !n || !f || !FUNC_IDS.has(f) || seen.has(id)) continue;
    seen.add(id);
    fx.push({ id, f, n });
  }

  const fm: Record<string, SignalEntry> = {};
  const validIds = new Set<string>();
  for (const f of FMAP) for (const t of f[2]) validIds.add(t[0]);
  for (const x of fx) validIds.add(x.id);

  for (const id of validIds) {
    const e = isObj(rawFm[id]) ? rawFm[id] : {};
    fm[id] = {
      who: str(e.who).slice(0, 120),
      st: clampStatus(e.st),
      rk: str(e.rk).slice(0, 300),
      nx: str(e.nx).slice(0, 300),
    };
  }
  return { fm, fx };
}

export function signalItemsForFunc(data: SignalsData, funcId: string): SignalItemView[] {
  const f = FMAP.find((x) => x[0] === funcId);
  if (!f) return [];
  const base: SignalItemView[] = f[2].map((t) => ({
    id: t[0],
    funcId: f[0],
    funcName: f[1],
    name: t[1],
    chapters: t[2],
    custom: false,
  }));
  const custom: SignalItemView[] = data.fx
    .filter((x) => x.f === funcId)
    .map((x) => ({
      id: x.id,
      funcId: f[0],
      funcName: f[1],
      name: x.n,
      chapters: [],
      custom: true,
    }));
  return [...base, ...custom];
}

export function allSignalItems(data: SignalsData): SignalItemView[] {
  return FMAP.flatMap((f) => signalItemsForFunc(data, f[0]));
}

/** [괜찮음, 빈틈 있음, 바로 손봐야 함, 미입력] */
export function funcSignalCounts(data: SignalsData, funcId: string): [number, number, number, number] {
  const c: [number, number, number, number] = [0, 0, 0, 0];
  for (const item of signalItemsForFunc(data, funcId)) {
    const st = data.fm[item.id]?.st ?? -1;
    if (st === 0 || st === 1 || st === 2) c[st]++;
    else c[3]++;
  }
  return c;
}

export function summarizeSignals(raw: SignalsData | undefined | null): SignalSummary {
  const data = normalizeSignals(raw);
  const items = allSignalItems(data);
  const counts: [number, number, number] = [0, 0, 0];
  let unset = 0;
  let whoCount = 0;
  const urgent: SignalSummary["urgent"] = [];

  for (const item of items) {
    const e = data.fm[item.id] ?? emptyEntry();
    if (e.st === 0 || e.st === 1 || e.st === 2) counts[e.st]++;
    else unset++;
    if (e.who.trim()) whoCount++;
    if (e.st === 2) {
      urgent.push({ funcId: item.funcId, funcName: item.funcName, id: item.id, name: item.name, chapters: item.chapters });
    }
  }
  return {
    total: items.length,
    set: items.length - unset,
    unset,
    whoCount,
    counts,
    urgent,
  };
}

/** 원본 fmText()와 동일한 요약 텍스트 */
export function signalsText(data: SignalsData, meta?: Partial<OrgMeta>): string {
  const norm = normalizeSignals(data);
  const s = summarizeSignals(norm);
  const path = meta ? orgPath({ sido: meta.sido ?? "", ps: meta.ps ?? "", sub: meta.sub ?? "" }) : "";
  const extra = [path, meta?.lv].filter(Boolean).join(" · ");
  let t = `■ 업무별 안전 신호등${meta?.org ? " — " + meta.org : ""}${extra ? ` (${extra})` : ""}\n`;
  t += `업무 ${s.total}개 중 신호 입력 ${s.set}개(🟢 괜찮음 ${s.counts[0]} · 🟡 빈틈 있음 ${s.counts[1]} · 🔴 바로 손봐야 함 ${s.counts[2]}), 담당자 지정 ${s.whoCount}개\n`;
  for (const item of allSignalItems(norm)) {
    const e = norm.fm[item.id] ?? emptyEntry();
    if (e.st === 1 || e.st === 2) {
      t += `- ${SIGNAL_ICONS[e.st]} ${item.funcName} › ${item.name}`;
      if (e.who.trim()) t += ` (담당: ${e.who.trim()})`;
      if (e.rk.trim()) t += ` / 위험: ${e.rk.trim()}`;
      if (e.nx.trim()) t += ` / 다음 할 일: ${e.nx.trim()}`;
      if (item.chapters.length) t += ` / 도움 도구: ${item.chapters.map((c) => TOOLN[String(c)] ?? `${c}장`).join(", ")}`;
      t += "\n";
    }
  }
  return t;
}

/** 교대·팀 회의용 1분 안전 브리핑 텍스트 생성 */
export function signalBriefingText(data: SignalsData, meta?: Partial<OrgMeta>): string {
  const norm = normalizeSignals(data);
  const s = summarizeSignals(norm);
  const path = meta ? orgPath({ sido: meta.sido ?? "", ps: meta.ps ?? "", sub: meta.sub ?? "" }) : "";
  const extra = [path, meta?.lv].filter(Boolean).join(" · ");
  const items = allSignalItems(norm);
  const urgentItems = items.filter((item) => norm.fm[item.id]?.st === 2);
  const warnItems = items.filter((item) => norm.fm[item.id]?.st === 1);

  const lines: string[] = [
    `■ [1분 안전 브리핑] ${meta?.org || "우리 관서"}${extra ? ` (${extra})` : ""}`,
    `점검 ${s.set}/${s.total}건 · 바로 손봐야 함 ${s.counts[2]}건 · 빈틈 있음 ${s.counts[1]}건 · 괜찮음 ${s.counts[0]}건`,
  ];

  if (urgentItems.length === 0 && warnItems.length === 0) {
    lines.push("현재 표시된 위험 항목이 없습니다. 교대·업무 전 특이사항이 생기면 바로 체크해 주세요.");
    return lines.join("\n");
  }

  const formatRow = (item: SignalItemView) => {
    const e = norm.fm[item.id] ?? emptyEntry();
    const whoPart = e.who.trim() ? ` (담당: ${e.who.trim()})` : "";
    const rkPart = ` / 위험: ${e.rk.trim() || "미입력"}`;
    const nxPart = ` / 조치: ${e.nx.trim() || "미입력"}`;
    return `- ${item.funcName} › ${item.name}${whoPart}${rkPart}${nxPart}`;
  };

  if (urgentItems.length > 0) {
    lines.push("");
    lines.push("[바로 손봐야 함 — 최우선 조치]");
    for (const item of urgentItems) lines.push(formatRow(item));
  }

  if (warnItems.length > 0) {
    lines.push("");
    lines.push("[빈틈 있음 — 주의·개선]");
    for (const item of warnItems) lines.push(formatRow(item));
  }

  lines.push("");
  lines.push("※ 교대·팀 회의에서 공유하고, 중요 항목은 10장(위험 지도)·6장(개선 목표)에 이관해 추적 관리하세요.");
  return lines.join("\n");
}

/* 취합·비교 (원본 police-agg-v1 / S.agg / S.aggMode) */
import { z } from "zod";
import { CHAPTER_NOS, NCH } from "@/content/chapters";
import SIDO_RAW from "@/content/data/SIDO.json";
import { normalizeFuncId } from "@/content/functions";
import { chapterProgress } from "./chapters/registry";
import { isObj, str } from "./chapters/types";
import { resolveCfg, type Cfg } from "./config";
import { findStation, sidoLabel, subUnitsOf, type OrgDirectory } from "./org";
import { FMAP, normalizeSignals, type SignalStatus, type SignalsData } from "./signal";
import type { OrgMeta } from "./workspace";

const SIDO = SIDO_RAW as string[];

export type AggMode = "org" | "ps" | "sido";
export const AGG_MODE_LABELS: Record<AggMode, string> = {
  org: "관서별",
  ps: "경찰서별",
  sido: "시도경찰청별",
};

export interface AggregateCustomSignal {
  f: string;
  n: string;
  st: SignalStatus;
}

/** 원본 `police-agg-v1`과 100% 호환되는 취합 패킷 (민감 정보: 담당자·위험·메모 제외) */
export interface AggregatePack {
  k: "police-agg-v1";
  org: string;
  sido: string;
  lv: string;
  ps: string;
  fn: string;
  date: string;
  fm: Record<string, SignalStatus>;
  fx: AggregateCustomSignal[];
  ln: number;
  pr: number[];
}

export interface AggregateState {
  mode: AggMode;
  packs: AggregatePack[];
}

export const AggModeSchema = z.enum(["org", "ps", "sido"]);

export function defaultAggregate(): AggregateState {
  return { mode: "org", packs: [] };
}

function clampStatus(v: unknown): SignalStatus {
  const n = Number(v);
  return n === 0 || n === 1 || n === 2 ? n : -1;
}

export function normalizePack(raw: unknown): AggregatePack | null {
  if (!isObj(raw)) return null;
  if (raw.k !== "police-agg-v1" || !isObj(raw.fm)) return null;
  const fm: Record<string, SignalStatus> = {};
  for (const [k, v] of Object.entries(raw.fm)) fm[k] = clampStatus(v);
  const fx: AggregateCustomSignal[] = Array.isArray(raw.fx)
    ? raw.fx
        .filter(isObj)
        .map((x) => {
          const rawF = str(x.f).trim();
          return { f: normalizeFuncId(rawF) ?? rawF, n: str(x.n).trim(), st: clampStatus(x.st) };
        })
        .filter((x) => x.f && x.n)
    : [];
  const rawPr = Array.isArray(raw.pr) ? raw.pr : null;
  const pr = rawPr
    ? CHAPTER_NOS.map((_, i) => {
        const v = Number(rawPr[i]);
        return Number.isFinite(v) ? Math.max(0, Math.min(100, Math.round(v))) : 0;
      })
    : Array(NCH).fill(0);
  const ln = Math.max(0, Math.min(NCH, Math.round(Number(raw.ln) || 0)));

  return {
    k: "police-agg-v1",
    org: str(raw.org).slice(0, 100),
    sido: str(raw.sido).slice(0, 20),
    lv: str(raw.lv).slice(0, 30),
    ps: str(raw.ps).slice(0, 100),
    fn: str(raw.fn).slice(0, 50),
    date: str(raw.date).slice(0, 20),
    fm,
    fx,
    ln,
    pr,
  };
}

export function normalizeAggregate(raw: unknown): AggregateState {
  if (!isObj(raw)) return defaultAggregate();
  const mode: AggMode = raw.mode === "ps" || raw.mode === "sido" ? raw.mode : "org";
  const packs = Array.isArray(raw.packs) ? raw.packs.map(normalizePack).filter((x): x is AggregatePack => x !== null) : [];
  return { mode, packs };
}

/** 현재 작업 공간에서 민감 정보를 제외한 취합용 패킷 생성 */
export function buildAggregatePack(input: {
  meta: OrgMeta;
  learned: Record<string, boolean>;
  cfg?: Record<string, number>;
  chapters: Record<string, { data: unknown } | unknown>;
  signals?: SignalsData;
}): AggregatePack {
  const cfg = resolveCfg(input.cfg);
  const sig = normalizeSignals(input.signals);
  const fm: Record<string, SignalStatus> = {};
  for (const f of FMAP) for (const t of f[2]) fm[t[0]] = sig.fm[t[0]]?.st ?? -1;
  const fx: AggregateCustomSignal[] = sig.fx.map((x) => ({
    f: x.f,
    n: x.n,
    st: sig.fm[x.id]?.st ?? -1,
  }));

  const m = input.meta;
  const pr = CHAPTER_NOS.map((no) => {
    const rec = input.chapters[String(no)] ?? input.chapters[no as unknown as string];
    const data = isObj(rec) && "data" in rec ? rec.data : rec;
    return Math.round(chapterProgress(no, data, cfg) * 100);
  });
  const ln = CHAPTER_NOS.filter((no) => !!(input.learned[String(no)] || input.learned[no as unknown as string])).length;

  return {
    k: "police-agg-v1",
    org: m.org || "",
    sido: m.sido || "",
    lv: m.lv || "",
    ps: m.lv === "경찰서" ? m.ps || m.org || "" : m.ps || "",
    fn: m.fn || "",
    date: m.date || "",
    fm,
    fx,
    ln,
    pr,
  };
}

/**
 * 붙여넣은 JSON 문자열(취합용 문자열 `police-agg-v1`, 새 앱 백업, 원본 HTML 백업 모두)을 AggregatePack으로 파싱.
 */
export function parseAggregateInput(raw: string | unknown, fallbackCfg?: Cfg): AggregatePack | null {
  let o: unknown = raw;
  if (typeof raw === "string") {
    try {
      o = JSON.parse(raw.trim());
    } catch {
      return null;
    }
  }
  if (!isObj(o)) return null;

  // 1) 이미 police-agg-v1 형식
  if (o.k === "police-agg-v1" && isObj(o.fm)) return normalizePack(o);

  // 2) 새 앱 백업 (police-safety-platform-v1)
  if (o.format === "police-safety-platform-v1" && isObj(o.meta)) {
    const m = o.meta;
    const meta: OrgMeta = {
      org: str(m.org),
      who: "",
      date: str(m.date),
      sido: str(m.sido),
      lv: str(m.lv),
      ps: str(m.ps),
      sub: str(m.sub),
      dept: str(m.dept),
      fn: str(m.fn),
      fns: Array.isArray(m.fns) ? m.fns.map((x) => str(x)) : [],
    };
    const learned: Record<string, boolean> = isObj(o.learned)
      ? Object.fromEntries(Object.entries(o.learned).map(([k, v]) => [k, !!v]))
      : {};
    const cfgObj: Record<string, number> = isObj(o.cfg)
      ? Object.fromEntries(Object.entries(o.cfg).filter(([, v]) => typeof v === "number" && Number.isFinite(v)) as [string, number][])
      : {};
    return buildAggregatePack({
      meta,
      learned,
      cfg: Object.keys(cfgObj).length ? cfgObj : (fallbackCfg as unknown as Record<string, number> | undefined),
      chapters: isObj(o.chapters) ? o.chapters : {},
      signals: isObj(o.signals) ? normalizeSignals(o.signals) : undefined,
    });
  }

  // 3) 원본 HTML 백업 (S)
  if (isObj(o.meta) && (isObj(o.fm) || isObj(o.ch) || isObj(o.rp))) {
    const m = o.meta;
    const meta: OrgMeta = {
      org: str(m.org),
      who: "",
      date: str(m.date),
      sido: str(m.sido),
      lv: str(m.lv),
      ps: str(m.ps),
      sub: str(m.sub),
      dept: str(m.dept),
      fn: str(m.fn),
      fns: Array.isArray(m.fns) ? m.fns.map((x) => str(x)) : [],
    };
    const learned: Record<string, boolean> = isObj(o.learn)
      ? Object.fromEntries(Object.entries(o.learn).map(([k, v]) => [k, !!v]))
      : {};
    return buildAggregatePack({
      meta,
      learned,
      chapters: isObj(o.ch) ? o.ch : {},
      signals: normalizeSignals({ fm: o.fm, fx: o.fx }),
    });
  }

  return null;
}

/** 같은 관서명·같은 날짜면 덮어쓰고 아니면 추가 */
export function upsertAggregatePack(packs: AggregatePack[], next: AggregatePack): AggregatePack[] {
  const list = [...packs];
  const idx = next.org ? list.findIndex((x) => x.org === next.org && x.date === next.date) : -1;
  if (idx >= 0) list[idx] = next;
  else list.push(next);
  return list;
}

export function packStationKey(p: AggregatePack, dir: OrgDirectory | null): string {
  const v = p.ps || (p.lv === "경찰서" ? p.org : "") || "";
  return (dir && findStation(dir, p.sido, v)) || v;
}

interface PackSignalItem {
  f: string;
  fn: string;
  n: string;
  st: SignalStatus;
}

export function packItems(p: AggregatePack): PackSignalItem[] {
  return FMAP.flatMap((f) => [
    ...f[2].map((t) => ({ f: f[0], fn: f[1], n: t[1], st: p.fm[t[0]] ?? (-1 as SignalStatus) })),
    ...(p.fx ?? []).filter((x) => x.f === f[0]).map((x) => ({ f: f[0], fn: f[1], n: x.n, st: x.st })),
  ]);
}

/** [괜찮음, 빈틈 있음, 바로 손봐야 함, 미입력] */
export function aggregateCounts(packs: AggregatePack[], funcId: string): [number, number, number, number] {
  const c: [number, number, number, number] = [0, 0, 0, 0];
  for (const p of packs) {
    for (const item of packItems(p)) {
      if (item.f !== funcId) continue;
      if (item.st === 0 || item.st === 1 || item.st === 2) c[item.st]++;
      else c[3]++;
    }
  }
  return c;
}

export interface AggregateColumn {
  key: string;
  header: string;
  sub: string;
  count: number;
  byFunc: Record<string, [number, number, number, number]>;
  avgLearned: number;
  avgProgress: number;
  /** 전체 업무 중 신호를 입력한 비율 평균 (%) */
  inspectionRate: number;
  /** 관서당 평균 발굴 위험(주의+긴급) 건수 */
  discoveryCount: number;
  /** 개선·환류 핵심 도구(6·10·12장) 평균 진행률 (%) */
  actionToolAvg: number;
}

export interface AggregateComparison {
  mode: AggMode;
  packCount: number;
  columns: AggregateColumn[];
  funcRank: { funcId: string; funcName: string; counts: [number, number, number, number] }[];
  urgentItems: { label: string; orgs: string[] }[];
  text: string;
}

export function compareAggregates(packs: AggregatePack[], mode: AggMode, dir: OrgDirectory | null): AggregateComparison {
  type RawCol = { key: string; header: string; sub: string; ps: AggregatePack[] };
  let rawCols: RawCol[] = [];

  if (mode === "org") {
    rawCols = packs.map((p, i) => {
      const pk = packStationKey(p, dir);
      const sub = [sidoLabel(p.sido), pk && pk !== p.org ? pk : "", p.lv].filter(Boolean).join(" · ");
      return { key: `org-${i}`, header: p.org || "(관서명 없음)", sub, ps: [p] };
    });
  } else if (mode === "ps") {
    const map = new Map<string, AggregatePack[]>();
    for (const p of packs) {
      const k = `${p.sido || ""}|${packStationKey(p, dir)}`;
      const arr = map.get(k) ?? [];
      arr.push(p);
      map.set(k, arr);
    }
    rawCols = [...map.keys()].sort().map((k) => {
      const [sd, ps] = k.split("|");
      const list = map.get(k)!;
      const subs = ps && dir ? subUnitsOf(dir, sd, ps) : [];
      const sub = `${sidoLabel(sd)} · 관서 ${list.length}곳${subs.length ? ` / 관할 ${subs.length}곳` : ""}`;
      return { key: `ps-${k}`, header: ps || "경찰서 미입력", sub, ps: list };
    });
  } else {
    const map = new Map<string, AggregatePack[]>();
    for (const p of packs) {
      const k = p.sido || "";
      const arr = map.get(k) ?? [];
      arr.push(p);
      map.set(k, arr);
    }
    const sorted = [...map.keys()].sort((a, b) => {
      if (a === "본청") return -1;
      if (b === "본청") return 1;
      const ia = SIDO.indexOf(a);
      const ib = SIDO.indexOf(b);
      if (ia < 0 && ib < 0) return a.localeCompare(b, "ko");
      if (ia < 0) return 1;
      if (ib < 0) return -1;
      return ia - ib;
    });
    rawCols = sorted.map((k) => {
      const list = map.get(k)!;
      return { key: `sido-${k}`, header: sidoLabel(k), sub: `관서 ${list.length}곳`, ps: list };
    });
  }

  const columns: AggregateColumn[] = rawCols.map((c) => {
    const byFunc: Record<string, [number, number, number, number]> = {};
    for (const f of FMAP) byFunc[f[0]] = aggregateCounts(c.ps, f[0]);
    const avgLearned = Math.round((c.ps.reduce((a, p) => a + (p.ln || 0), 0) / c.ps.length) * 10) / 10;
    const avgProgress = Math.round(c.ps.reduce((a, p) => a + (p.pr || []).reduce((x, y) => x + y, 0) / NCH, 0) / c.ps.length);
    const inspectionRate = Math.round(
      c.ps.reduce((a, p) => {
        const items = packItems(p);
        const setN = items.filter((it) => it.st === 0 || it.st === 1 || it.st === 2).length;
        return a + (items.length ? (setN / items.length) * 100 : 0);
      }, 0) / c.ps.length,
    );
    const discoveryCount =
      Math.round(
        (c.ps.reduce((a, p) => a + packItems(p).filter((it) => it.st === 1 || it.st === 2).length, 0) / c.ps.length) *
          10,
      ) / 10;
    const actionToolAvg = Math.round(
      c.ps.reduce((a, p) => a + ((p.pr?.[5] ?? 0) + (p.pr?.[9] ?? 0) + (p.pr?.[11] ?? 0)) / 3, 0) / c.ps.length,
    );
    return {
      key: c.key,
      header: c.header,
      sub: c.sub,
      count: c.ps.length,
      byFunc,
      avgLearned,
      avgProgress,
      inspectionRate,
      discoveryCount,
      actionToolAvg,
    };
  });

  const funcRank = FMAP.map((f) => ({ funcId: f[0], funcName: f[1], counts: aggregateCounts(packs, f[0]) }))
    .filter((x) => x.counts[1] + x.counts[2] > 0)
    .sort((a, b) => b.counts[2] - a.counts[2] || b.counts[1] - a.counts[1]);

  const urgentMap = new Map<string, string[]>();
  for (const p of packs) {
    for (const item of packItems(p)) {
      if (item.st === 2) {
        const k = `${item.fn} › ${item.n}`;
        const arr = urgentMap.get(k) ?? [];
        arr.push(p.org || "(관서명 없음)");
        urgentMap.set(k, arr);
      }
    }
  }
  const urgentItems = [...urgentMap.entries()]
    .map(([label, orgs]) => ({ label, orgs }))
    .sort((a, b) => b.orgs.length - a.orgs.length);

  let text = "";
  if (packs.length) {
    text = `■ 안전 신호등 취합 (${packs.length}곳, ${AGG_MODE_LABELS[mode]})\n`;
    for (const c of columns) {
      const detail = FMAP.map((f) => {
        const x = c.byFunc[f[0]];
        return x[2] || x[1] ? `${f[1]} 점검 ${x[2]}·주의 ${x[1]}` : "";
      })
        .filter(Boolean)
        .join(", ");
      text += `- ${c.header} (${c.sub}, 점검률 ${c.inspectionRate}% · 개선도구 ${c.actionToolAvg}%): ${detail || "특이 사항 없음"}\n`;
    }
    text += "지원이 필요한 기능: " + (funcRank.map((x) => `${x.funcName}(점검 ${x.counts[2]}·주의 ${x.counts[1]})`).join(", ") || "없음") + "\n";
    if (urgentItems.length) {
      text += "여러 관서에서 점검 필요: " + urgentItems.slice(0, 5).map((x) => `${x.label} ${x.orgs.length}곳`).join(", ") + "\n";
    }
    text += "※ 빨강·노랑 건수만으로 관서를 평가하지 말고, 점검률과 개선 도구(6·10·12장) 환류 여부를 함께 보세요.\n";
  }

  return { mode, packCount: packs.length, columns, funcRank, urgentItems, text };
}

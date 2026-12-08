/* 전체 백업 내보내기 / 불러오기 (현재 앱 포맷 + 원본 HTML / 과제본 백업 호환) */
import { CHAPTER_NOS } from "@/content/chapters";
import { normalizeFunctionList, normalizeFunctionName } from "@/content/functions";
import { normalizeAggregate, parseAggregateInput, type AggregateState } from "./aggregate";
import { CHAPTER_MODULES } from "./chapters/registry";
import { isObj, str, today } from "./chapters/types";
import { deriveLevel } from "./org";
import { normalizeReport, type PromptReportData } from "./report";
import { normalizeSignals, type SignalsData } from "./signal";
import { emptyMeta, type OrgMeta, type Workspace } from "./workspace";

export interface AppBackupV1 {
  format: "police-safety-platform-v1";
  exportedAt: string;
  meta: OrgMeta;
  learned: Record<string, boolean>;
  cfg: Record<string, number>;
  chapters: Record<string, unknown>;
  signals: SignalsData;
  aggregate: AggregateState;
  report: PromptReportData;
}

export interface ParsedBackup {
  source: "app-v1" | "legacy-html";
  meta: OrgMeta;
  learned: Record<string, boolean>;
  cfg: Record<string, number>;
  chapters: Record<string, unknown>;
  signals: SignalsData;
  aggregate: AggregateState;
  report: PromptReportData;
  chapterCount: number;
}

export function exportWorkspaceBackup(ws: Workspace): AppBackupV1 {
  const chapters: Record<string, unknown> = {};
  for (const no of CHAPTER_NOS) {
    const rec = ws.chapters[String(no)];
    const mod = CHAPTER_MODULES[no];
    if (rec && mod) chapters[String(no)] = mod.normalize(rec.data);
  }
  return {
    format: "police-safety-platform-v1",
    exportedAt: new Date().toISOString(),
    meta: { ...emptyMeta(), ...ws.meta },
    learned: { ...ws.learned },
    cfg: { ...ws.cfg },
    chapters,
    signals: normalizeSignals(ws.signals),
    aggregate: normalizeAggregate(ws.aggregate),
    report: normalizeReport(ws.report),
  };
}

function parseMeta(raw: unknown): OrgMeta {
  const o = isObj(raw) ? raw : {};
  const sido = str(o.sido).slice(0, 20);
  let ps = str(o.ps).slice(0, 100);
  const sub = str(o.sub).slice(0, 100);
  const org = str(o.org).slice(0, 100);
  const rawLv = str(o.lv).slice(0, 30);
  if (sido === "본청") ps = "";
  else if (!ps && rawLv === "경찰서" && org) ps = org;
  const lv = deriveLevel({ sido, ps, sub }) || rawLv;
  const rawFn = normalizeFunctionName(str(o.fn).slice(0, 50));
  const fns = normalizeFunctionList(Array.isArray(o.fns) ? o.fns.map((x) => str(x)) : undefined, rawFn);
  return {
    org,
    who: str(o.who).slice(0, 100),
    date: str(o.date).slice(0, 20) || today(),
    sido,
    lv,
    ps,
    sub: sido === "본청" ? "" : sub,
    dept: str(o.dept).slice(0, 120),
    fn: fns[0] ?? rawFn,
    fns,
  };
}

/**
 * 새 앱 백업(`police-safety-platform-v1`)과 원본 단일 HTML 백업(`S` / `sdx14-v1`)을 모두 파싱한다.
 */
export function parseBackupPayload(raw: string | unknown): ParsedBackup | null {
  let o: unknown = raw;
  if (typeof raw === "string") {
    try {
      o = JSON.parse(raw.trim());
    } catch {
      return null;
    }
  }
  if (!isObj(o)) return null;

  // 1) 새 앱 백업 포맷
  if (o.format === "police-safety-platform-v1" && isObj(o.meta)) {
    const meta = parseMeta(o.meta);
    const learned: Record<string, boolean> = {};
    if (isObj(o.learned)) {
      for (const no of CHAPTER_NOS) if (o.learned[String(no)]) learned[String(no)] = true;
    }
    const cfg: Record<string, number> = {};
    if (isObj(o.cfg)) {
      for (const [k, v] of Object.entries(o.cfg)) if (typeof v === "number" && Number.isFinite(v)) cfg[k] = v;
    }
    const chapters: Record<string, unknown> = {};
    let chapterCount = 0;
    if (isObj(o.chapters)) {
      for (const no of CHAPTER_NOS) {
        const mod = CHAPTER_MODULES[no];
        const rawCh = o.chapters[String(no)];
        if (mod && rawCh != null) {
          chapters[String(no)] = mod.normalize(rawCh);
          chapterCount++;
        }
      }
    }
    return {
      source: "app-v1",
      meta,
      learned,
      cfg,
      chapters,
      signals: normalizeSignals(o.signals),
      aggregate: normalizeAggregate(o.aggregate),
      report: normalizeReport(o.report),
      chapterCount,
    };
  }

  // 2) 원본 HTML 백업 (`S`) 또는 과제본 (`sdx14-v1`): 반드시 `meta` 객체가 있고, `ch`/`fm`/`rp`/`learn` 중 하나 존재
  if (isObj(o.meta) && (isObj(o.ch) || isObj(o.fm) || isObj(o.rp) || isObj(o.learn) || o.v === 1)) {
    const meta = parseMeta(o.meta);
    const learned: Record<string, boolean> = {};
    if (isObj(o.learn)) {
      for (const no of CHAPTER_NOS) if (o.learn[String(no)]) learned[String(no)] = true;
    }
    const chapters: Record<string, unknown> = {};
    let chapterCount = 0;
    if (isObj(o.ch)) {
      for (const no of CHAPTER_NOS) {
        const mod = CHAPTER_MODULES[no];
        const rawCh = o.ch[String(no)];
        if (mod && rawCh != null) {
          chapters[String(no)] = mod.normalize(rawCh);
          chapterCount++;
        }
      }
    }
    const signals = normalizeSignals({ fm: o.fm, fx: o.fx });
    const rawAgg = Array.isArray(o.agg) ? o.agg.map((x) => parseAggregateInput(x)).filter((x) => x !== null) : [];
    const aggregate = normalizeAggregate({ mode: o.aggMode, packs: rawAgg });
    const report = normalizeReport(o.rp);

    return {
      source: "legacy-html",
      meta,
      learned,
      cfg: {},
      chapters,
      signals,
      aggregate,
      report,
      chapterCount,
    };
  }

  return null;
}

/* 프롬프트 실행 보고서 (원본 S.rp / COM / POLDEV / RP0) */
import { z } from "zod";
import { CHAPTER_NOS, CHAPTERS } from "@/content/chapters";
import COM_RAW from "@/content/data/COM.json";
import POLDEV_RAW from "@/content/data/POLDEV.json";
import RP0_RAW from "@/content/data/RP0.json";
import { isObj, str } from "./chapters/types";

export const DEFAULT_COM = COM_RAW as string;
export const DEFAULT_POLDEV = POLDEV_RAW as string;
const RP0 = RP0_RAW as Record<string, { p?: string; r?: string; m?: string }>;

export interface PromptChapterEntry {
  p: string;
  r: string;
  m: string;
}

export interface PromptReportData {
  ti: string;
  who: string;
  ai: string;
  url: string;
  com: string;
  pol: string;
  ch: Record<string, PromptChapterEntry>;
}

export interface PromptReportRecord extends PromptReportData {
  version: number;
  updatedAt: string;
}

export const PromptChapterSchema = z.object({
  p: z.string().max(20000).default(""),
  r: z.string().max(20000).default(""),
  m: z.string().max(10000).default(""),
});

export const PromptReportPutSchema = z.object({
  ti: z.string().max(200),
  who: z.string().max(120),
  ai: z.string().max(120),
  url: z.string().max(300),
  com: z.string().max(30000),
  pol: z.string().max(30000),
  ch: z.record(z.string(), PromptChapterSchema),
  version: z.number().int().nonnegative(),
});

export function defaultReport(): PromptReportData {
  const ch: Record<string, PromptChapterEntry> = {};
  for (const no of CHAPTER_NOS) {
    const seed = RP0[String(no)];
    ch[String(no)] = { p: seed?.p ?? "", r: seed?.r ?? "", m: seed?.m ?? "" };
  }
  return {
    ti: "재난부서 안전 인식·조직문화 진단 도구 개발",
    who: "",
    ai: "Claude",
    url: "",
    com: DEFAULT_COM,
    pol: DEFAULT_POLDEV,
    ch,
  };
}

export function normalizeReport(raw: unknown): PromptReportData {
  const def = defaultReport();
  if (!isObj(raw)) return def;
  const rawCh = isObj(raw.ch) ? raw.ch : {};
  const ch: Record<string, PromptChapterEntry> = {};
  for (const no of CHAPTER_NOS) {
    const k = String(no);
    const seed = def.ch[k];
    const item = isObj(rawCh[k]) ? rawCh[k] : null;
    if (item) {
      ch[k] = {
        p: item.p == null ? seed.p : str(item.p),
        r: item.r == null ? seed.r : str(item.r),
        m: item.m == null ? seed.m : str(item.m),
      };
    } else {
      ch[k] = { ...seed };
    }
  }
  return {
    ti: raw.ti == null ? def.ti : str(raw.ti),
    who: raw.who == null ? def.who : str(raw.who),
    ai: raw.ai == null ? def.ai : str(raw.ai),
    url: raw.url == null ? def.url : str(raw.url),
    com: raw.com == null ? def.com : str(raw.com),
    pol: raw.pol == null ? def.pol : str(raw.pol),
    ch,
  };
}

/** 원본 rpMd() 포맷 그대로 Markdown 생성 */
export function reportToMarkdown(raw: PromptReportData, date = ""): string {
  const r = normalizeReport(raw);
  const L = [
    "# " + (r.ti || "프롬프트 실행 보고서"),
    `제출자: ${r.who || "미입력"} / 사용한 AI: ${r.ai || "미입력"} / 파일: ${r.url || "미입력"} / 작성일: ${date}`,
    "",
    "## 1. 공통 지침",
    r.com || "(미입력)",
    "",
    "## 2. 장별 프롬프트·결과·수정",
    "",
    "## 경찰청판 개발 기록",
    r.pol || DEFAULT_POLDEV,
    "",
  ];
  for (const no of CHAPTER_NOS) {
    const c = r.ch[String(no)];
    if (!c || (!c.p && !c.r && !c.m)) continue;
    const title = CHAPTERS[no - 1]?.title ?? "";
    L.push(
      `### ${no}장 ${title}`,
      "- 프롬프트:",
      "```",
      c.p || "(미입력)",
      "```",
      "- 결과: " + (c.r || "(미입력)"),
      "- 수정: " + (c.m || "(없음)"),
      "",
    );
  }
  return L.join("\n");
}

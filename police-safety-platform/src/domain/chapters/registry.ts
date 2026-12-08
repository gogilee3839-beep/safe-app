import type { Cfg } from "../config";
import type { ChapterModule } from "./types";
import { ch01 } from "./ch01";
import { ch02 } from "./ch02";
import { ch03 } from "./ch03";
import { ch04 } from "./ch04";
import { ch05 } from "./ch05";
import { ch06 } from "./ch06";
import { ch07 } from "./ch07";
import { ch08 } from "./ch08";
import { ch09 } from "./ch09";
import { ch10 } from "./ch10";
import { ch11 } from "./ch11";
import { ch12 } from "./ch12";
import { ch13 } from "./ch13";
import { ch14 } from "./ch14";
import { ch15 } from "./ch15";
import { ch16 } from "./ch16";

const list = [ch01, ch02, ch03, ch04, ch05, ch06, ch07, ch08, ch09, ch10, ch11, ch12, ch13, ch14, ch15, ch16] as unknown as ChapterModule<unknown>[];

/** 1~16장 도메인 모듈 */
export const CHAPTER_MODULES: Record<number, ChapterModule<unknown>> = Object.fromEntries(list.map((m) => [m.no, m]));

export const isReady = (n: number) => n in CHAPTER_MODULES;

export function chapterProgress(n: number, raw: unknown, cfg: Cfg): number {
  const m = CHAPTER_MODULES[n];
  if (!m) return 0;
  try {
    return m.progress(m.normalize(raw), cfg);
  } catch {
    return 0;
  }
}

export function chapterText(n: number, raw: unknown, cfg: Cfg): string {
  const m = CHAPTER_MODULES[n];
  if (!m) return "";
  return m.toText(m.normalize(raw), cfg);
}

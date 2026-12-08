import type { Cfg } from "../config";

export type Tone = "ok" | "warn" | "bad" | "mut";

/** 장 하나의 도메인 모듈. 원본의 d*(기본값)·c*(보정)·text*·done* 함수에 대응한다. */
export interface ChapterModule<D = unknown> {
  no: number;
  /** 빈 입력 */
  defaults(): D;
  /** 저장소·백업에서 읽은 값을 안전한 형태로 보정 (모자란 배열 채우기 등) */
  normalize(raw: unknown): D;
  /** 복사·종합 결과용 텍스트 */
  toText(d: D, cfg: Cfg): string;
  /** 진행률 0~1 */
  progress(d: D, cfg: Cfg): number;
  /** 예시 데이터로 채운 결과 (없으면 미지원) */
  sample?(d: D): D;
}

export const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

export function num(v: unknown, fallback: number): number {
  const n = typeof v === "string" && v.trim() !== "" ? Number(v) : v;
  return typeof n === "number" && Number.isFinite(n) ? n : fallback;
}

export function str(v: unknown, fallback = ""): string {
  return typeof v === "string" ? v : v == null ? fallback : String(v);
}

/** 길이를 n에 맞춘 숫자 배열 (모자라면 fill로 채움) */
export function numArr(v: unknown, n: number, fill: number): number[] {
  const a = Array.isArray(v) ? v.map((x) => num(x, fill)) : [];
  while (a.length < n) a.push(fill);
  return a.slice(0, Math.max(n, a.length));
}

export function strArr(v: unknown, n: number): string[] {
  const a = Array.isArray(v) ? v.map((x) => str(x)) : [];
  while (a.length < n) a.push("");
  return a;
}

export function today(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export const pct = (v: number) => `${v.toFixed(0)}%`;

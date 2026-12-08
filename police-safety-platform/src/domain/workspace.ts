import { z } from "zod";
import type { AggregateState } from "./aggregate";
import { today } from "./chapters/types";
import type { WorkspaceDiagnostics } from "./diagnostics";
import type { PromptReportRecord } from "./report";
import type { SignalSummary, SignalsRecord } from "./signal";

/** 머리말의 기관 정보 (원본 S.meta) */
export const OrgMetaSchema = z.object({
  org: z.string().max(100).default(""),
  who: z.string().max(100).default(""),
  date: z.string().max(20).default(""),
  sido: z.string().max(20).default(""),
  lv: z.string().max(30).default(""),
  /** 소속 경찰서 */
  ps: z.string().max(100).default(""),
  /** 소속 지구대·파출소 */
  sub: z.string().max(100).default(""),
  /** 소속 부서 (조직구성도 국·부·과 또는 경찰서 과) */
  dept: z.string().max(120).default(""),
  /** 주 소속 기능 (단일 문자열, 하위 호환) */
  fn: z.string().max(50).default(""),
  /** 담당 안전 기능 (복수 선택: 하위 부서 기능 겹침·겸임 지원) */
  fns: z.array(z.string().max(50)).max(16).default([]),
});
export type OrgMeta = z.infer<typeof OrgMetaSchema>;

/**
 * 기관 정보 일부 수정. 기본값이 없어야 보내지 않은 칸을 빈 값으로 덮어쓰지 않는다.
 * 관서 단계(lv)는 소속(시도·경찰서·지구대)에서 서버가 정하므로 받지 않는다.
 */
export const OrgMetaPatchSchema = z
  .object({
    org: z.string().max(100),
    who: z.string().max(100),
    date: z.string().max(20),
    sido: z.string().max(20),
    ps: z.string().max(100),
    sub: z.string().max(100),
    dept: z.string().max(120),
    fn: z.string().max(50),
    fns: z.array(z.string().max(50)).max(16),
  })
  .partial()
  .strict();

export const emptyMeta = (): OrgMeta => ({ org: "", who: "", date: today(), sido: "", lv: "", ps: "", sub: "", dept: "", fn: "", fns: [] });

export interface Profile {
  id: string;
  name: string;
  createdAt: string;
}

export interface ChapterRecord {
  data: unknown;
  version: number;
  updatedAt: string;
}

/** 담당자 1명의 작업 공간 */
export interface Workspace {
  profileId: string;
  meta: OrgMeta;
  learned: Record<string, boolean>;
  cfg: Record<string, number>;
  chapters: Record<string, ChapterRecord>;
  signals?: SignalsRecord;
  aggregate?: AggregateState;
  report?: PromptReportRecord;
  version: number;
  updatedAt: string;
}

export const WorkspacePatchSchema = z.object({
  meta: OrgMetaPatchSchema.optional(),
  learned: z.record(z.string().regex(/^([1-9]|1[0-6])$/), z.boolean()).optional(),
  cfg: z.record(z.string(), z.number().finite()).optional(),
  resetCfg: z.boolean().optional(),
});
export type WorkspacePatch = z.infer<typeof WorkspacePatchSchema>;

export const ProfileNameSchema = z.object({ name: z.string().trim().min(1, "이름을 입력하세요").max(40) });

export const ProfileCreateSchema = ProfileNameSchema.extend({
  inheritFromCurrent: z.boolean().optional(),
  fns: z.array(z.string().max(50)).max(16).optional(),
});
export type ProfileCreateInput = z.infer<typeof ProfileCreateSchema>;

export interface ProfileSummary {
  id: string;
  name: string;
  org: string;
  dept: string;
  lv: string;
  fnCount: number;
  avgProgress: number;
  urgentCount: number;
}

export const ChapterPutSchema = z.object({ data: z.unknown(), version: z.number().int().nonnegative() });

/** 대시보드·사이드바에서 쓰는 장 요약 */
export interface ChapterSummary {
  no: number;
  ready: boolean;
  progress: number;
  learned: boolean;
}

export interface WorkspaceView {
  profiles: Profile[];
  profileSummaries: ProfileSummary[];
  current: Profile;
  meta: OrgMeta;
  learned: Record<string, boolean>;
  cfg: Record<string, number>;
  chapters: ChapterSummary[];
  signalSummary: SignalSummary;
  diagnostics: WorkspaceDiagnostics;
}

export const SIDO_LABEL = (x: string) => (x ? (x === "본청" ? "경찰청(본청)" : x + "경찰청") : "");

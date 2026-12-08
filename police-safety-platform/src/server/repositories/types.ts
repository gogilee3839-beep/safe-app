import type { AggregateState } from "@/domain/aggregate";
import type { OrgDirectory } from "@/domain/org";
import type { PromptReportData, PromptReportRecord } from "@/domain/report";
import type { SignalsData, SignalsRecord } from "@/domain/signal";
import type { ChapterRecord, OrgMeta, Profile, Workspace } from "@/domain/workspace";

export class VersionConflictError<T = ChapterRecord> extends Error {
  constructor(public current: T) {
    super("version conflict");
  }
}

export class NotFoundError extends Error {}

export interface WorkspaceReplacePayload {
  meta: OrgMeta;
  learned: Record<string, boolean>;
  cfg: Record<string, number>;
  chapters: Record<string, unknown>;
  signals: SignalsData;
  aggregate: AggregateState;
  report: PromptReportData;
}

/**
 * 저장소 인터페이스. 이번 단계는 JSON 파일 구현을 쓰고,
 * DB 연동 단계에서 같은 인터페이스로 PrismaRepository 등을 추가한다.
 */
export interface Repository {
  listProfiles(): Promise<Profile[]>;
  /** 담당자가 하나도 없을 때만 기본 담당자를 만든다 (동시 요청에도 한 번만) */
  ensureDefaultProfile(name: string): Promise<Profile[]>;
  createProfile(name: string): Promise<Profile>;
  renameProfile(id: string, name: string): Promise<Profile>;
  deleteProfile(id: string): Promise<void>;

  getWorkspace(profileId: string): Promise<Workspace>;
  updateWorkspace(
    profileId: string,
    patch: { meta?: Partial<OrgMeta>; learned?: Record<string, boolean>; cfg?: Record<string, number> | null },
  ): Promise<Workspace>;
  replaceWorkspace(profileId: string, payload: WorkspaceReplacePayload): Promise<Workspace>;

  getChapter(profileId: string, no: number): Promise<ChapterRecord | null>;
  /** expectedVersion이 현재 버전과 다르면 VersionConflictError */
  saveChapter(profileId: string, no: number, data: unknown, expectedVersion: number): Promise<ChapterRecord>;

  getSignals(profileId: string): Promise<SignalsRecord>;
  saveSignals(profileId: string, data: SignalsData, expectedVersion: number): Promise<SignalsRecord>;
  addSignalItem(profileId: string, funcId: string, name: string): Promise<SignalsRecord>;
  deleteSignalItem(profileId: string, itemId: string): Promise<SignalsRecord>;

  getAggregate(profileId: string): Promise<AggregateState>;
  saveAggregate(profileId: string, state: AggregateState): Promise<AggregateState>;

  getReport(profileId: string): Promise<PromptReportRecord>;
  saveReport(profileId: string, data: PromptReportData, expectedVersion: number): Promise<PromptReportRecord>;

  /** 사용자 CSV로 갱신한 전역 관서 목록 (없으면 null → 기본 ORG0 사용) */
  getCustomOrgDirectory(): Promise<OrgDirectory | null>;
  saveCustomOrgDirectory(dir: OrgDirectory | null): Promise<void>;
}

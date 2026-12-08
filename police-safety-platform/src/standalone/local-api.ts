import { z, ZodError } from "zod";
import { getLearn, getManual } from "@/content/learn";
import { AggModeSchema } from "@/domain/aggregate";
import { CHAPTER_MODULES } from "@/domain/chapters/registry";
import { decodeOrgBuffer } from "@/domain/org";
import { PromptReportPutSchema } from "@/domain/report";
import { AddSignalItemSchema, SignalsPutSchema } from "@/domain/signal";
import { WorkflowTransferSchema } from "@/domain/workflow";
import { ChapterPutSchema, ProfileCreateSchema, ProfileNameSchema, WorkspacePatchSchema } from "@/domain/workspace";
import { NotFoundError, VersionConflictError } from "@/server/repositories/types";
import { WorkspaceService } from "@/server/services/workspace";
import { LocalStorageRepository } from "./local-repo";

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public extra?: Record<string, unknown>,
  ) {
    super(message);
  }
}

class LocalBadRequest extends Error {}

function parseChapterNo(v: string): number {
  const n = Number(v);
  if (!Number.isInteger(n) || n < 1 || n > 16) throw new NotFoundError("장 번호가 올바르지 않습니다.");
  return n;
}

function parseJsonBody(init?: RequestInit & { json?: unknown }): unknown {
  if (init && init.json !== undefined) return init.json;
  if (typeof init?.body === "string") {
    try {
      return JSON.parse(init.body);
    } catch {
      throw new LocalBadRequest("요청 본문이 JSON 형식이 아닙니다.");
    }
  }
  return undefined;
}

const AggAddSchema = z.object({
  inputs: z.array(z.unknown()).max(100).optional(),
  text: z.string().optional(),
  includeSelf: z.boolean().optional(),
});

const AggModeBodySchema = z.object({ mode: AggModeSchema });
const BackupImportSchema = z.object({ payload: z.unknown() });
const SessionSchema = z.object({ profileId: z.string().min(1) });
const SignalDeleteSchema = z.object({ id: z.string().min(1).max(64) });
const SampleSchema = z.object({ version: z.number().int().nonnegative() });
const OrgCsvJsonSchema = z.object({
  files: z
    .array(
      z.object({
        name: z.string().min(1).max(200),
        text: z.string().min(1).max(5_000_000),
      }),
    )
    .min(1)
    .max(20),
});

export function createLocalApiHandler(repo: LocalStorageRepository) {
  const svc = () => new WorkspaceService(repo);
  const resolveCurrent = () => svc().resolveCurrent(repo.getActiveProfileId());

  async function dispatch(urlStr: string, init?: RequestInit & { json?: unknown }): Promise<unknown> {
    const method = (init?.method ?? "GET").toUpperCase();
    const u = new URL(urlStr, "https://standalone.local");
    const pathname = u.pathname;

    // 1. 작업 공간 요약 / 설정 패치
    if (pathname === "/api/workspace") {
      if (method === "GET") return svc().view(repo.getActiveProfileId());
      if (method === "PATCH") {
        const patch = WorkspacePatchSchema.parse(parseJsonBody(init));
        const { current } = await resolveCurrent();
        const s = svc();
        const ws = await s.patch(current.id, patch);
        return { meta: ws.meta, learned: ws.learned, cfg: ws.cfg, chapters: s.summarize(ws) };
      }
    }

    // 2. 세션 전환
    if (pathname === "/api/session" && method === "POST") {
      const { profileId } = SessionSchema.parse(parseJsonBody(init));
      const list = await repo.listProfiles();
      if (!list.some((p) => p.id === profileId)) throw new NotFoundError("담당자를 찾을 수 없습니다.");
      repo.setActiveProfileId(profileId);
      return { profileId };
    }

    // 3. 담당자 목록 / 생성
    if (pathname === "/api/profiles") {
      if (method === "GET") return svc().ensureProfiles();
      if (method === "POST") {
        const { name, inheritFromCurrent, fns } = ProfileCreateSchema.parse(parseJsonBody(init));
        let copyFromProfileId: string | undefined;
        if (inheritFromCurrent) {
          const { current } = await resolveCurrent();
          copyFromProfileId = current.id;
        }
        const p = await svc().createProfile({ name, copyFromProfileId, fns });
        repo.setActiveProfileId(p.id);
        return p;
      }
    }

    // 4. 담당자 이름 변경 / 삭제
    const profileMatch = pathname.match(/^\/api\/profiles\/([^/]+)$/);
    if (profileMatch) {
      const id = decodeURIComponent(profileMatch[1]);
      if (method === "PATCH") {
        const { name } = ProfileNameSchema.parse(parseJsonBody(init));
        return repo.renameProfile(id, name);
      }
      if (method === "DELETE") {
        const { profiles, current } = await resolveCurrent();
        if (profiles.length < 2) throw new LocalBadRequest("담당자가 한 명뿐이라 지울 수 없습니다.");
        await repo.deleteProfile(id);
        if (current.id === id) {
          const next = profiles.find((p) => p.id !== id)!;
          repo.setActiveProfileId(next.id);
        }
        return { deleted: id };
      }
    }

    // 5. 1클릭 샘플 관서 체험
    if (pathname === "/api/demo" && method === "POST") {
      const { current } = await resolveCurrent();
      return svc().loadDemo(current.id);
    }

    // 6. 현장 위험 빠른 점검 (신호등)
    if (pathname === "/api/signals") {
      const { current } = await resolveCurrent();
      if (method === "GET") return svc().getSignals(current.id);
      if (method === "PUT") {
        const body = SignalsPutSchema.parse(parseJsonBody(init));
        const cur = await svc().getSignals(current.id);
        return svc().saveSignals(current.id, { fm: body.fm, fx: body.fx ?? cur.fx }, body.version);
      }
    }

    if (pathname === "/api/signals/items") {
      const { current } = await resolveCurrent();
      if (method === "POST") {
        const { funcId, name } = AddSignalItemSchema.parse(parseJsonBody(init));
        return svc().addSignalItem(current.id, funcId, name);
      }
      if (method === "DELETE") {
        let id = u.searchParams.get("id") ?? "";
        if (!id) {
          const body = SignalDeleteSchema.parse(parseJsonBody(init));
          id = body.id;
        }
        if (!id) throw new LocalBadRequest("삭제할 업무 ID가 없습니다.");
        return svc().deleteSignalItem(current.id, id);
      }
    }

    // 7. 장 도구 (1~16장)
    const chapterSampleMatch = pathname.match(/^\/api\/chapters\/([^/]+)\/sample$/);
    if (chapterSampleMatch && method === "POST") {
      const no = parseChapterNo(chapterSampleMatch[1]);
      const m = CHAPTER_MODULES[no];
      if (!m?.sample) throw new LocalBadRequest("이 장은 예시 불러오기를 지원하지 않습니다.");
      const { version } = SampleSchema.parse(parseJsonBody(init));
      const { current } = await resolveCurrent();
      const s = svc();
      const cur = await s.getChapter(current.id, no);
      return s.saveChapter(current.id, no, m.sample(m.normalize(cur.data)), version);
    }

    const chapterTextMatch = pathname.match(/^\/api\/chapters\/([^/]+)\/text$/);
    if (chapterTextMatch && method === "GET") {
      const no = parseChapterNo(chapterTextMatch[1]);
      const { current } = await resolveCurrent();
      return { text: await svc().chapterText(current.id, no) };
    }

    const chapterMatch = pathname.match(/^\/api\/chapters\/([^/]+)$/);
    if (chapterMatch) {
      const no = parseChapterNo(chapterMatch[1]);
      const { current } = await resolveCurrent();
      if (method === "GET") return svc().getChapter(current.id, no);
      if (method === "PUT") {
        const { data, version } = ChapterPutSchema.parse(parseJsonBody(init));
        return svc().saveChapter(current.id, no, data, version);
      }
    }

    // 8. 정적 학습·사용법 콘텐츠
    const learnMatch = pathname.match(/^\/api\/content\/learn\/([^/]+)$/);
    if (learnMatch && method === "GET") {
      return getLearn(parseChapterNo(learnMatch[1]));
    }

    const manualMatch = pathname.match(/^\/api\/content\/manual\/([^/]+)$/);
    if (manualMatch && method === "GET") {
      const n = Number(manualMatch[1]);
      const m = Number.isInteger(n) ? getManual(n) : null;
      if (!m) throw new NotFoundError("설명서가 없습니다.");
      return m;
    }

    // 9. 도구 간 원클릭 이관
    if (pathname === "/api/workflow/transfer" && method === "POST") {
      const body = WorkflowTransferSchema.parse(parseJsonBody(init));
      const { current } = await resolveCurrent();
      return svc().transfer(current.id, body);
    }

    // 10. 종합 결과
    if (pathname === "/api/summary" && method === "GET") {
      const { current } = await resolveCurrent();
      return svc().summaryData(current.id, current.name);
    }

    // 11. 백업 내보내기 / 불러오기 / 초기화
    if (pathname === "/api/backup") {
      const { current } = await resolveCurrent();
      if (method === "GET") {
        const backup = await svc().exportBackup(current.id);
        return { backup, json: JSON.stringify(backup) };
      }
      if (method === "POST") {
        const { payload } = BackupImportSchema.parse(parseJsonBody(init));
        const res = await svc().importBackup(current.id, payload);
        if (!res) throw new LocalBadRequest("백업 문자열 형식이 맞지 않습니다. 이 앱이나 원본 HTML의 백업 문자열인지 확인하세요.");
        return res;
      }
      if (method === "DELETE") {
        await svc().resetWorkspace(current.id);
        return { reset: true };
      }
    }

    // 12. 취합·비교
    if (pathname === "/api/aggregate/pack" && method === "GET") {
      const { current } = await resolveCurrent();
      const pack = await svc().buildMyPack(current.id);
      return { pack, json: JSON.stringify(pack) };
    }

    if (pathname === "/api/aggregate/compare" && method === "GET") {
      const { current } = await resolveCurrent();
      const rawMode = u.searchParams.get("mode");
      const mode = rawMode ? AggModeSchema.parse(rawMode) : undefined;
      const view = await svc().getAggregateView(current.id, mode);
      return view.comparison;
    }

    if (pathname === "/api/aggregate/packs") {
      const { current } = await resolveCurrent();
      if (method === "GET") return svc().getAggregateView(current.id);
      if (method === "POST") {
        const body = AggAddSchema.parse(parseJsonBody(init));
        const list: unknown[] = [...(body.inputs ?? [])];
        if (body.text && body.text.trim()) list.push(body.text);
        if (!list.length && !body.includeSelf) throw new LocalBadRequest("추가할 문자열을 입력하세요.");
        const res = await svc().addAggregatePacks(current.id, list, !!body.includeSelf);
        if (res.added === 0 && res.invalid > 0) {
          throw new LocalBadRequest("문자열 형식이 맞지 않습니다. 취합용 문자열이나 백업 문자열인지 확인하세요.");
        }
        return res;
      }
      if (method === "PATCH") {
        const { mode } = AggModeBodySchema.parse(parseJsonBody(init));
        return svc().setAggregateMode(current.id, mode);
      }
      if (method === "DELETE") {
        if (u.searchParams.get("all") === "1") {
          return svc().removeAggregatePack(current.id, "all");
        }
        const idx = Number(u.searchParams.get("index"));
        if (!Number.isInteger(idx) || idx < 0) throw new LocalBadRequest("삭제할 항목 번호가 올바르지 않습니다.");
        return svc().removeAggregatePack(current.id, idx);
      }
    }

    // 13. AI 개발 기록 (보고서)
    if (pathname === "/api/report") {
      const { current } = await resolveCurrent();
      if (method === "GET") return svc().getReport(current.id);
      if (method === "PUT") {
        const body = PromptReportPutSchema.parse(parseJsonBody(init));
        const { version, ...data } = body;
        return svc().saveReport(current.id, data, version);
      }
    }

    if (pathname === "/api/report/markdown" && method === "GET") {
      const { current } = await resolveCurrent();
      return { markdown: await svc().reportMarkdown(current.id) };
    }

    // 14. 관서 목록 (CSV 업로드 포함)
    if (pathname === "/api/org") {
      if (method === "GET") return svc().getOrgDirectory();
      if (method === "POST") {
        const files: { name: string; text: string }[] = [];
        if (typeof FormData !== "undefined" && init?.body instanceof FormData) {
          const entries = init.body.getAll("files");
          for (const entry of entries) {
            if (typeof File !== "undefined" && entry instanceof File) {
              const buf = await entry.arrayBuffer();
              files.push({ name: entry.name || "upload.csv", text: decodeOrgBuffer(buf) });
            }
          }
          if (!files.length) throw new LocalBadRequest("업로드할 CSV 파일을 선택하세요.");
        } else {
          const parsed = OrgCsvJsonSchema.parse(parseJsonBody(init));
          files.push(...parsed.files);
        }
        const res = await svc().importOrgCsv(files);
        if (res.okCount === 0) {
          throw new LocalBadRequest("읽을 수 있는 경찰서·지구대 CSV 형식이 아닙니다. 시도청·경찰서·관서명 열이 있는지 확인하세요.");
        }
        return res;
      }
      if (method === "DELETE") return svc().resetOrgDirectory();
    }

    throw new NotFoundError(`지원하지 않는 요청입니다: ${method} ${pathname}`);
  }

  async function request<T>(url: string, init?: RequestInit & { json?: unknown }): Promise<T> {
    try {
      const data = await dispatch(url, init);
      return data as T;
    } catch (e) {
      if (e instanceof ApiError) throw e;
      if (e instanceof ZodError) {
        throw new ApiError(400, "invalid", e.issues[0]?.message ?? "입력값이 올바르지 않습니다.");
      }
      if (e instanceof LocalBadRequest) {
        throw new ApiError(400, "bad_request", e.message);
      }
      if (e instanceof VersionConflictError) {
        throw new ApiError(409, "conflict", "다른 창에서 먼저 저장된 내용이 있습니다.", { current: e.current });
      }
      if (e instanceof NotFoundError) {
        throw new ApiError(404, "not_found", e.message || "찾을 수 없습니다.");
      }
      throw new ApiError(500, "server_error", e instanceof Error ? e.message : "내부 오류가 발생했습니다.");
    }
  }

  return { request };
}

let singletonHandler: ReturnType<typeof createLocalApiHandler> | null = null;
let fetchInstalled = false;

function getDefaultHandler() {
  if (!singletonHandler) {
    singletonHandler = createLocalApiHandler(new LocalStorageRepository());
  }
  return singletonHandler;
}

export async function api<T>(url: string, init?: RequestInit & { json?: unknown }): Promise<T> {
  return getDefaultHandler().request<T>(url, init);
}

export function installLocalFetchInterceptor() {
  if (fetchInstalled || typeof window === "undefined") return;
  fetchInstalled = true;
  const origFetch = typeof window.fetch === "function" ? window.fetch.bind(window) : null;

  window.fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    if (url.startsWith("/api/")) {
      try {
        const data = await getDefaultHandler().request(url, init);
        return Response.json({ ok: true, data }, { status: 200 });
      } catch (e) {
        if (e instanceof ApiError) {
          return Response.json(
            { ok: false, error: { code: e.code, message: e.message, ...(e.extra ?? {}) } },
            { status: e.status },
          );
        }
        return Response.json(
          { ok: false, error: { code: "server_error", message: "요청 처리 중 오류가 발생했습니다." } },
          { status: 500 },
        );
      }
    }
    if (!origFetch) {
      throw new Error("네트워크 요청을 지원하지 않는 오프라인 환경입니다.");
    }
    return origFetch(input, init);
  };
}

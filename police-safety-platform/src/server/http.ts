import "server-only";
import { cookies } from "next/headers";
import { unstable_rethrow } from "next/navigation";
import { ZodError, type ZodType } from "zod";
import { repo } from "./repositories";
import { NotFoundError, VersionConflictError } from "./repositories/types";
import { WorkspaceService } from "./services/workspace";

export const PROFILE_COOKIE = "psp_profile";

export const service = () => new WorkspaceService(repo());

export function ok<T>(data: T, init?: ResponseInit) {
  return Response.json({ ok: true, data }, init);
}

export function fail(status: number, code: string, message: string, extra?: Record<string, unknown>) {
  return Response.json({ ok: false, error: { code, message, ...extra } }, { status });
}

/** 현재 담당자 (쿠키 → 검증) */
export async function currentProfile() {
  const jar = await cookies();
  return service().resolveCurrent(jar.get(PROFILE_COOKIE)?.value);
}

export async function setProfileCookie(id: string) {
  const jar = await cookies();
  jar.set(PROFILE_COOKIE, id, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 365 });
}

export async function parseBody<T>(req: Request, schema: ZodType<T>): Promise<T> {
  let json: unknown;
  try {
    json = await req.json();
  } catch {
    throw new BadRequest("요청 본문이 JSON 형식이 아닙니다.");
  }
  return schema.parse(json);
}

export class BadRequest extends Error {}

export function parseChapterNo(v: string): number {
  const n = Number(v);
  if (!Number.isInteger(n) || n < 1 || n > 16) throw new NotFoundError("장 번호가 올바르지 않습니다.");
  return n;
}

/** 라우트 핸들러 공통 오류 처리 */
export async function handle(fn: () => Promise<Response>): Promise<Response> {
  try {
    return await fn();
  } catch (e) {
    // 프리렌더 중단·notFound 같은 Next.js 내부 신호는 그대로 넘긴다
    unstable_rethrow(e);
    if (e instanceof ZodError) return fail(400, "invalid", e.issues[0]?.message ?? "입력값이 올바르지 않습니다.");
    if (e instanceof BadRequest) return fail(400, "bad_request", e.message);
    if (e instanceof VersionConflictError)
      return fail(409, "conflict", "다른 창에서 먼저 저장된 내용이 있습니다.", { current: e.current });
    if (e instanceof NotFoundError) return fail(404, "not_found", e.message || "찾을 수 없습니다.");
    console.error(e);
    return fail(500, "server_error", "서버에서 오류가 났습니다.");
  }
}

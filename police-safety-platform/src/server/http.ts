import "server-only";
import { cookies } from "next/headers";
import { unstable_rethrow } from "next/navigation";
import { ZodError, type ZodType } from "zod";
import type { Role } from "@/domain/auth";
import type { Profile } from "@/domain/workspace";
import { AuthError, AuthService, forbidden, unauthorized, type AuthContext } from "./auth/service";
import { authStore, backend, repo } from "./repositories";
import { NotFoundError, VersionConflictError } from "./repositories/types";
import { WorkspaceService } from "./services/workspace";

export const PROFILE_COOKIE = "psp_profile";
export const SESSION_COOKIE = "psp_session";

export const service = () => new WorkspaceService(repo());

/**
 * 로그인은 DB 모드(mongo·prisma)에서 AUTH=on을 줄 때만 켠다. 기본은 꺼짐(학과 테스트 기간).
 * 배포 환경 변수를 빠뜨리거나 잘못 적어도 로그인이 켜지지 않도록, 켜는 쪽을 명시하게 했다.
 * JSON 모드는 개인 PC용으로 항상 로그인 없이 동작
 */
export const authEnabled = () => backend() !== "json" && process.env.AUTH?.trim().toLowerCase() === "on";

export function authService(): AuthService {
  // 로그인이 꺼져 있으면 로그인·최초 설정·계정 관리·제출 API를 모두 닫는다 (DB에 계정이 생기지 않게)
  const store = authEnabled() ? authStore() : null;
  if (!store) throw new AuthError(403, "auth_disabled", "로그인 기능이 꺼져 있습니다. (DB 모드에서 AUTH=on일 때만 사용)");
  return new AuthService(store, repo(), service());
}

/** 로그인한 계정 (없으면 null). 인증이 꺼져 있으면 항상 null */
export async function getAuth(): Promise<AuthContext | null> {
  if (!authEnabled()) return null;
  const jar = await cookies();
  return authService().authenticate(jar.get(SESSION_COOKIE)?.value);
}

/** 로그인 필수. 첫 비밀번호를 아직 안 바꿨으면 막는다(allowMustChange 제외) */
export async function requireAuth(opts: { allowMustChange?: boolean } = {}): Promise<AuthContext> {
  const ctx = await getAuth();
  if (!ctx) throw unauthorized();
  if (ctx.user.mustChangePw && !opts.allowMustChange) throw new AuthError(403, "must_change_password", "처음 받은 비밀번호를 먼저 바꾸세요.");
  return ctx;
}

export async function requireRole(roles: Role[]): Promise<AuthContext> {
  const ctx = await requireAuth();
  if (!roles.includes(ctx.user.role)) throw forbidden();
  return ctx;
}

/** 인증이 켜져 있을 때 담당자 직접 전환·추가·삭제를 막는다 (계정 관리로 대신) */
export function forbidWhenAuth(msg = "로그인 모드에서는 계정 관리 화면을 쓰세요.") {
  if (authEnabled()) throw forbidden(msg);
}

export async function setSessionCookie(token: string) {
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production" && process.env.COOKIE_SECURE !== "off",
    path: "/",
    maxAge: 14 * 24 * 60 * 60,
  });
}

export async function clearSessionCookie() {
  const jar = await cookies();
  jar.delete(SESSION_COOKIE);
}

export function ok<T>(data: T, init?: ResponseInit) {
  return Response.json({ ok: true, data }, init);
}

export function fail(status: number, code: string, message: string, extra?: Record<string, unknown>) {
  return Response.json({ ok: false, error: { code, message, ...extra } }, { status });
}

/**
 * 현재 담당자.
 * - 인증 켜짐: 로그인한 계정의 작업 공간 하나만 (다른 담당자로 바꿀 수 없음)
 * - 인증 꺼짐: 쿠키의 담당자 id (기존 방식)
 */
export async function currentProfile(): Promise<{ profiles: Profile[]; current: Profile }> {
  if (authEnabled()) {
    const ctx = await requireAuth();
    const p = await authService().profileOf(ctx.user);
    return { profiles: [p], current: p };
  }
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
    if (e instanceof AuthError) return fail(e.status, e.code, e.message);
    if (e instanceof ZodError) return fail(400, "invalid", e.issues[0]?.message ?? "입력값이 올바르지 않습니다.");
    if (e instanceof BadRequest) return fail(400, "bad_request", e.message);
    if (e instanceof VersionConflictError)
      return fail(409, "conflict", "다른 창에서 먼저 저장된 내용이 있습니다.", { current: e.current });
    if (e instanceof NotFoundError) return fail(404, "not_found", e.message || "찾을 수 없습니다.");
    console.error(e);
    return fail(500, "server_error", "서버에서 오류가 났습니다.");
  }
}

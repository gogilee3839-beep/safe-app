import { authService, handle, ok, requireAuth } from "@/server/http";

/** 감사 로그 최근 200건 (시스템·본청 관리자) */
export async function GET() {
  return handle(async () => {
    const ctx = await requireAuth();
    return ok(await authService().auditLog(ctx.user));
  });
}

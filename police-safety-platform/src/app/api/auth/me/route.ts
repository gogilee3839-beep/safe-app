import { authEnabled, authService, getAuth, handle, ok } from "@/server/http";
import { toPublic } from "@/server/auth/service";

/** 로그인 상태: 인증 사용 여부, 최초 설정 필요 여부, 로그인한 계정 */
export async function GET() {
  return handle(async () => {
    if (!authEnabled()) return ok({ authEnabled: false, needsSetup: false, user: null });
    const s = authService();
    const ctx = await getAuth();
    return ok({ authEnabled: true, needsSetup: !ctx && (await s.needsSetup()), user: ctx ? toPublic(ctx.user) : null });
  });
}

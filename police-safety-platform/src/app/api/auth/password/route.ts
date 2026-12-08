import { ChangePasswordSchema } from "@/domain/auth";
import { authService, handle, ok, parseBody, requireAuth } from "@/server/http";

/** 비밀번호 변경 (첫 로그인 강제 변경 포함). 다른 기기의 로그인은 끊는다 */
export async function POST(req: Request) {
  return handle(async () => {
    const ctx = await requireAuth({ allowMustChange: true });
    const { current, next } = await parseBody(req, ChangePasswordSchema);
    await authService().changePassword(ctx, current, next);
    return ok({ changed: true });
  });
}

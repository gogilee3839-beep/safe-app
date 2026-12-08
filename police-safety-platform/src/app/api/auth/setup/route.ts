import { SetupSchema } from "@/domain/auth";
import { authService, handle, ok, parseBody, setSessionCookie } from "@/server/http";
import { toPublic } from "@/server/auth/service";

/** 계정이 하나도 없을 때만: 첫 시스템 관리자 계정 만들기 (기존 첫 담당자 작업 공간을 이어 씀) */
export async function POST(req: Request) {
  return handle(async () => {
    const input = await parseBody(req, SetupSchema);
    const { token, user } = await authService().setup(input);
    await setSessionCookie(token);
    return ok({ user: toPublic(user) }, { status: 201 });
  });
}

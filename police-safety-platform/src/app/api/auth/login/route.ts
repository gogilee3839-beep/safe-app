import { LoginSchema } from "@/domain/auth";
import { authService, handle, ok, parseBody, setSessionCookie } from "@/server/http";
import { toPublic } from "@/server/auth/service";

export async function POST(req: Request) {
  return handle(async () => {
    const { loginId, password } = await parseBody(req, LoginSchema);
    const { token, user } = await authService().login(loginId, password);
    await setSessionCookie(token);
    return ok({ user: toPublic(user) });
  });
}

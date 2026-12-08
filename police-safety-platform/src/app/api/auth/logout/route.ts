import { authEnabled, authService, clearSessionCookie, getAuth, handle, ok } from "@/server/http";

export async function POST() {
  return handle(async () => {
    if (authEnabled()) await authService().logout(await getAuth());
    await clearSessionCookie();
    return ok({ loggedOut: true });
  });
}

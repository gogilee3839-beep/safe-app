import { z } from "zod";
import { repo } from "@/server/repositories";
import { NotFoundError } from "@/server/repositories/types";
import { handle, ok, parseBody, setProfileCookie } from "@/server/http";

/** 현재 담당자 전환 */
export async function POST(req: Request) {
  return handle(async () => {
    const { profileId } = await parseBody(req, z.object({ profileId: z.string().min(1) }));
    const list = await repo().listProfiles();
    if (!list.some((p) => p.id === profileId)) throw new NotFoundError("담당자를 찾을 수 없습니다.");
    await setProfileCookie(profileId);
    return ok({ profileId });
  });
}

import { cookies } from "next/headers";
import { WorkspacePatchSchema } from "@/domain/workspace";
import { PROFILE_COOKIE, currentProfile, handle, ok, parseBody, service } from "@/server/http";

/** 현재 담당자 작업 공간 요약: 담당자 목록, 기관 정보, 학습 완료, 기준값, 장별 진행률 */
export async function GET() {
  return handle(async () => {
    const jar = await cookies();
    return ok(await service().view(jar.get(PROFILE_COOKIE)?.value));
  });
}

export async function PATCH(req: Request) {
  return handle(async () => {
    const patch = await parseBody(req, WorkspacePatchSchema);
    const { current } = await currentProfile();
    const s = service();
    const ws = await s.patch(current.id, patch);
    return ok({ meta: ws.meta, learned: ws.learned, cfg: ws.cfg, chapters: s.summarize(ws) });
  });
}

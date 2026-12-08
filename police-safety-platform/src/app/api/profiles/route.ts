import { ProfileCreateSchema } from "@/domain/workspace";
import { currentProfile, forbidWhenAuth, handle, ok, parseBody, service, setProfileCookie } from "@/server/http";

export async function GET() {
  return handle(async () => ok((await currentProfile()).profiles));
}

/** 담당자 추가 후 바로 그 담당자로 전환 (선택 시 현재 관서 소속·기준값 복사) */
export async function POST(req: Request) {
  return handle(async () => {
    forbidWhenAuth();
    const { name, inheritFromCurrent, fns } = await parseBody(req, ProfileCreateSchema);
    let copyFromProfileId: string | undefined;
    if (inheritFromCurrent) {
      const { current } = await currentProfile();
      copyFromProfileId = current.id;
    }
    const p = await service().createProfile({ name, copyFromProfileId, fns });
    await setProfileCookie(p.id);
    return ok(p, { status: 201 });
  });
}

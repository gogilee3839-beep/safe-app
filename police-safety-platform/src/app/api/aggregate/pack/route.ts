import { currentProfile, handle, ok, service } from "@/server/http";

/** 우리 관서 취합용 문자열 패킷 생성 (민감 정보 제외) */
export async function GET() {
  return handle(async () => {
    const { current } = await currentProfile();
    const pack = await service().buildMyPack(current.id);
    return ok({ pack, json: JSON.stringify(pack) });
  });
}

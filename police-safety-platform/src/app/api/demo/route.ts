import { currentProfile, handle, ok, service } from "@/server/http";

/** 현재 담당자 작업 공간에 시연용 샘플 관서 데이터(서울종로경찰서)를 채운다 */
export async function POST() {
  return handle(async () => {
    const { current } = await currentProfile();
    const res = await service().loadDemo(current.id);
    return ok(res);
  });
}

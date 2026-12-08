import { currentProfile, handle, ok, service } from "@/server/http";

/** 종합 결과 데이터 및 텍스트 */
export async function GET() {
  return handle(async () => {
    const { current } = await currentProfile();
    return ok(await service().summaryData(current.id, current.name));
  });
}

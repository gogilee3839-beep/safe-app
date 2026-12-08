import { z } from "zod";
import { BadRequest, currentProfile, handle, ok, parseBody, service } from "@/server/http";

const ImportSchema = z.object({
  payload: z.unknown(),
});

/** 전체 백업 내보내기 (JSON) */
export async function GET() {
  return handle(async () => {
    const { current } = await currentProfile();
    const backup = await service().exportBackup(current.id);
    return ok({ backup, json: JSON.stringify(backup) });
  });
}

/** 전체 백업 불러오기 (현재 앱 포맷 + 원본 HTML 백업 / 과제본 호환) */
export async function POST(req: Request) {
  return handle(async () => {
    const { current } = await currentProfile();
    const { payload } = await parseBody(req, ImportSchema);
    const res = await service().importBackup(current.id, payload);
    if (!res) throw new BadRequest("백업 문자열 형식이 맞지 않습니다. 이 앱이나 원본 HTML의 백업 문자열인지 확인하세요.");
    return ok(res);
  });
}

/** 현재 담당자 작업 공간 전체 초기화 */
export async function DELETE() {
  return handle(async () => {
    const { current } = await currentProfile();
    await service().resetWorkspace(current.id);
    return ok({ reset: true });
  });
}

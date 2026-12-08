import { z } from "zod";
import { AggModeSchema } from "@/domain/aggregate";
import { BadRequest, currentProfile, handle, ok, parseBody, service } from "@/server/http";

const AddSchema = z.object({
  inputs: z.array(z.unknown()).max(100).optional(),
  text: z.string().optional(),
  includeSelf: z.boolean().optional(),
});

const ModeSchema = z.object({ mode: AggModeSchema });

export async function GET() {
  return handle(async () => {
    const { current } = await currentProfile();
    return ok(await service().getAggregateView(current.id));
  });
}

export async function POST(req: Request) {
  return handle(async () => {
    const { current } = await currentProfile();
    const body = await parseBody(req, AddSchema);
    const list: unknown[] = [...(body.inputs ?? [])];
    if (body.text && body.text.trim()) list.push(body.text);
    if (!list.length && !body.includeSelf) throw new BadRequest("추가할 문자열을 입력하세요.");
    const res = await service().addAggregatePacks(current.id, list, !!body.includeSelf);
    if (res.added === 0 && res.invalid > 0) {
      throw new BadRequest("문자열 형식이 맞지 않습니다. 취합용 문자열이나 백업 문자열인지 확인하세요.");
    }
    return ok(res);
  });
}

export async function PATCH(req: Request) {
  return handle(async () => {
    const { current } = await currentProfile();
    const { mode } = await parseBody(req, ModeSchema);
    return ok(await service().setAggregateMode(current.id, mode));
  });
}

export async function DELETE(req: Request) {
  return handle(async () => {
    const { current } = await currentProfile();
    const url = new URL(req.url);
    if (url.searchParams.get("all") === "1") {
      return ok(await service().removeAggregatePack(current.id, "all"));
    }
    const idx = Number(url.searchParams.get("index"));
    if (!Number.isInteger(idx) || idx < 0) throw new BadRequest("삭제할 항목 번호가 올바르지 않습니다.");
    return ok(await service().removeAggregatePack(current.id, idx));
  });
}

import { z } from "zod";
import { AddSignalItemSchema } from "@/domain/signal";
import { BadRequest, currentProfile, handle, ok, parseBody, service } from "@/server/http";

const DeleteSchema = z.object({ id: z.string().min(1).max(64) });

export async function POST(req: Request) {
  return handle(async () => {
    const { current } = await currentProfile();
    const { funcId, name } = await parseBody(req, AddSignalItemSchema);
    return ok(await service().addSignalItem(current.id, funcId, name), { status: 201 });
  });
}

export async function DELETE(req: Request) {
  return handle(async () => {
    const { current } = await currentProfile();
    const url = new URL(req.url);
    let id = url.searchParams.get("id") ?? "";
    if (!id) {
      const body = await parseBody(req, DeleteSchema);
      id = body.id;
    }
    if (!id) throw new BadRequest("삭제할 업무 ID가 없습니다.");
    return ok(await service().deleteSignalItem(current.id, id));
  });
}

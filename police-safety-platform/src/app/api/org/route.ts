import { z } from "zod";
import { decodeOrgBuffer } from "@/domain/org";
import { BadRequest, authEnabled, handle, ok, parseBody, requireRole, service } from "@/server/http";

const CsvJsonSchema = z.object({
  files: z
    .array(
      z.object({
        name: z.string().min(1).max(200),
        text: z.string().min(1).max(5_000_000),
      }),
    )
    .min(1)
    .max(20),
});

/** 전국 경찰서·지구대·파출소 목록 (기본 ORG0 또는 CSV로 갱신한 목록) */
export async function GET() {
  return handle(async () => ok(await service().getOrgDirectory()));
}

/** 공공데이터 CSV 파일 업로드(multipart/form-data 또는 JSON) 병합 */
export async function POST(req: Request) {
  return handle(async () => {
    if (authEnabled()) await requireRole(["admin"]);
    const ct = req.headers.get("content-type") ?? "";
    const files: { name: string; text: string }[] = [];

    if (ct.includes("multipart/form-data")) {
      const form = await req.formData();
      const entries = form.getAll("files");
      for (const entry of entries) {
        if (entry instanceof File) {
          const buf = await entry.arrayBuffer();
          files.push({ name: entry.name || "upload.csv", text: decodeOrgBuffer(buf) });
        }
      }
      if (!files.length) throw new BadRequest("업로드할 CSV 파일을 선택하세요.");
    } else {
      const parsed = await parseBody(req, CsvJsonSchema);
      files.push(...parsed.files);
    }

    const res = await service().importOrgCsv(files);
    if (res.okCount === 0) {
      throw new BadRequest("읽을 수 있는 경찰서·지구대 CSV 형식이 아닙니다. 시도청·경찰서·관서명 열이 있는지 확인하세요.");
    }
    return ok(res);
  });
}

/** 사용자 CSV 갱신 내역을 지우고 기본 목록(ORG0)으로 되돌리기 */
export async function DELETE() {
  return handle(async () => {
    if (authEnabled()) await requireRole(["admin"]);
    return ok(await service().resetOrgDirectory());
  });
}

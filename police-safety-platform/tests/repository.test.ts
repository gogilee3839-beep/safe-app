import { afterAll, describe, expect, it } from "vitest";
import os from "node:os";
import path from "node:path";
import { promises as fs } from "node:fs";
import { JsonFileRepository } from "@/server/repositories/json-file";
import { MemoryRepository } from "@/server/repositories/memory";
import { VersionConflictError, type Repository } from "@/server/repositories/types";
import { WorkspaceService } from "@/server/services/workspace";
import { WorkspacePatchSchema } from "@/domain/workspace";

import { MongoRepository } from "@/server/repositories/mongo";
import { closeAll, makePrismaRepo } from "./db-helper";
import { closeMongo, freshMongoDbSync, mongoTestUri } from "./mongo-helper";

const tmp = path.join(os.tmpdir(), `psp-test-${Date.now()}`);
afterAll(async () => {
  await closeAll();
  await closeMongo();
  await fs.rm(tmp, { recursive: true, force: true });
});

const impls: [string, () => Repository][] = [
  ["memory", () => new MemoryRepository()],
  ["json-file", () => new JsonFileRepository(path.join(tmp, String(Math.random())))],
  ["prisma(sqlite)", () => makePrismaRepo()],
  // MONGODB_TEST_URI가 있을 때만
  ...(mongoTestUri ? [["mongodb", () => new MongoRepository(freshMongoDbSync())] as [string, () => Repository]] : []),
];

describe.each(impls)("%s 저장소", { timeout: 120_000 }, (_name, make) => {
  it("기본 담당자를 만들고 쿠키가 틀리면 첫 담당자", async () => {
    const s = new WorkspaceService(make());
    const { profiles, current } = await s.resolveCurrent("없는id");
    expect(profiles).toHaveLength(1);
    expect(current.name).toBe("담당자 1");
  });

  it("동시 첫 요청에도 기본 담당자는 하나만 생긴다", async () => {
    const s = new WorkspaceService(make());
    await Promise.all([s.resolveCurrent(undefined), s.resolveCurrent(undefined), s.resolveCurrent(undefined)]);
    expect(await s.ensureProfiles()).toHaveLength(1);
  });

  it("장 저장: 보정·버전 증가·진행률, 버전 충돌", async () => {
    const r = make();
    const s = new WorkspaceService(r);
    const { current } = await s.resolveCurrent(undefined);
    const saved = await s.saveChapter(current.id, 1, { self: [5, 5] }, 0);
    expect(saved.version).toBe(1);
    expect(saved.progress).toBeGreaterThan(0);
    const got = await s.getChapter(current.id, 1);
    expect((got.data as { self: number[] }).self).toHaveLength(9);
    await expect(s.saveChapter(current.id, 1, {}, 0)).rejects.toBeInstanceOf(VersionConflictError);
  });

  it("기관 정보·학습·기준값 패치와 요약", async () => {
    const r = make();
    const s = new WorkspaceService(r);
    const { current } = await s.resolveCurrent(undefined);
    await s.patch(current.id, { meta: { org: "한빛경찰서" }, learned: { "3": true }, cfg: { rHi: 20 } });
    const v = await s.view(current.id);
    expect(v.meta.org).toBe("한빛경찰서");
    expect(v.chapters.find((c) => c.no === 3)!.learned).toBe(true);
    expect(v.cfg.rHi).toBe(20);
    await s.patch(current.id, { resetCfg: true });
    expect((await s.view(current.id)).cfg).toEqual({});
    expect(await s.summaryText(current.id, current.name)).toContain("관서: 한빛경찰서");
  });

  it("API 패치 스키마는 보내지 않은 칸을 비우지 않는다", async () => {
    const s = new WorkspaceService(make());
    const { current } = await s.resolveCurrent(undefined);
    await s.patch(current.id, WorkspacePatchSchema.parse({ meta: { org: "한빛경찰서", sido: "울산" } }));
    const ws = await s.patch(current.id, WorkspacePatchSchema.parse({ meta: { who: "1조" } }));
    expect(ws.meta).toMatchObject({ org: "한빛경찰서", sido: "울산", who: "1조", lv: "시도경찰청" });
    expect(ws.meta.date).not.toBe("");
    expect(() => WorkspacePatchSchema.parse({ meta: { lv: "경찰서" } })).toThrow();
  });

  it("소속에서 관서 단계를 자동으로 정하고, 본청이면 하위 소속을 비운다", async () => {
    const s = new WorkspaceService(make());
    const { current } = await s.resolveCurrent(undefined);
    let ws = await s.patch(current.id, { meta: { sido: "서울" } });
    expect(ws.meta.lv).toBe("시도경찰청");
    ws = await s.patch(current.id, { meta: { ps: "서울중부경찰서" } });
    expect(ws.meta.lv).toBe("경찰서");
    ws = await s.patch(current.id, { meta: { sub: "을지지구대" } });
    expect(ws.meta.lv).toBe("지구대·파출소");
    expect(await s.summaryText(current.id, current.name)).toContain("서울경찰청 › 서울중부경찰서 › 을지지구대");
    ws = await s.patch(current.id, { meta: { sido: "본청" } });
    expect(ws.meta).toMatchObject({ lv: "경찰청(본청)", ps: "", sub: "" });
  });

  it("담당자별 작업 공간이 분리되고 삭제된다", async () => {
    const r = make();
    const s = new WorkspaceService(r);
    const { current: a } = await s.resolveCurrent(undefined);
    const b = await r.createProfile("담당자 2");
    await s.saveChapter(b.id, 10, { items: [{ n: "x" }] }, 0);
    expect((await s.getChapter(a.id, 10)).version).toBe(0);
    await r.deleteProfile(b.id);
    expect((await r.listProfiles()).map((p) => p.id)).toEqual([a.id]);
  });
});

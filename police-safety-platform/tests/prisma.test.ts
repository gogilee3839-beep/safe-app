import { afterAll, describe, expect, it } from "vitest";
import { defaultAggregate } from "@/domain/aggregate";
import { defaultReport } from "@/domain/report";
import { defaultSignals } from "@/domain/signal";
import { PrismaAuthStore } from "@/server/auth/prisma-store";
import { AuthService } from "@/server/auth/service";
import { MemoryRepository } from "@/server/repositories/memory";
import { WorkspaceService } from "@/server/services/workspace";
import { PrismaRepository, createPrismaClient } from "@/server/repositories/prisma";
import { NotFoundError, VersionConflictError } from "@/server/repositories/types";
import { closeAll, freshDbUrl, makePrismaRepo } from "./db-helper";

afterAll(closeAll);

describe("Prisma(DB) 저장소", () => {
  it("같은 버전으로 동시에 저장하면 하나만 성공하고 나머지는 충돌", async () => {
    const r = makePrismaRepo();
    const [p] = await r.ensureDefaultProfile("담당자 1");
    const first = await r.saveChapter(p.id, 3, { a: 1 }, 0);
    const results = await Promise.allSettled([1, 2, 3, 4].map((i) => r.saveChapter(p.id, 3, { a: i }, first.version)));
    expect(results.filter((x) => x.status === "fulfilled")).toHaveLength(1);
    const rejected = results.filter((x): x is PromiseRejectedResult => x.status === "rejected");
    expect(rejected).toHaveLength(3);
    for (const x of rejected) expect(x.reason).toBeInstanceOf(VersionConflictError);
    expect((await r.getChapter(p.id, 3))!.version).toBe(2);
  });

  it("처음 저장(버전 0)이 겹쳐도 하나만 성공", async () => {
    const r = makePrismaRepo();
    const [p] = await r.ensureDefaultProfile("담당자 1");
    const results = await Promise.allSettled([1, 2, 3].map((i) => r.saveChapter(p.id, 1, { i }, 0)));
    expect(results.filter((x) => x.status === "fulfilled")).toHaveLength(1);
  });

  it("두 서버(별도 연결)가 같은 DB를 써도 충돌을 감지", async () => {
    const url = freshDbUrl();
    const a = makePrismaRepo(url),
      b = makePrismaRepo(url);
    const [p] = await a.ensureDefaultProfile("담당자 1");
    await a.saveChapter(p.id, 5, { x: 1 }, 0);
    await expect(b.saveChapter(p.id, 5, { x: 2 }, 0)).rejects.toBeInstanceOf(VersionConflictError);
    expect((await b.getChapter(p.id, 5))!.data).toEqual({ x: 1 });
  });

  it("담당자를 지우면 장·신호등·보고서·작업 공간이 함께 지워진다", async () => {
    const r = makePrismaRepo();
    await r.ensureDefaultProfile("담당자 1");
    const p = await r.createProfile("담당자 2");
    await r.saveChapter(p.id, 2, { x: 1 }, 0);
    await r.saveSignals(p.id, defaultSignals(), 0);
    await r.saveReport(p.id, defaultReport(), 0);
    await r.updateWorkspace(p.id, { meta: { org: "한빛경찰서" } });
    await r.deleteProfile(p.id);
    expect(await r.getChapter(p.id, 2)).toBeNull();
    expect((await r.getSignals(p.id)).version).toBe(0);
    expect((await r.getWorkspace(p.id)).meta.org).toBe("");
    await expect(r.deleteProfile(p.id)).rejects.toBeInstanceOf(NotFoundError);
    await expect(r.renameProfile(p.id, "x")).rejects.toBeInstanceOf(NotFoundError);
  });

  it("없는 담당자에게 저장하면 NotFound", async () => {
    const r = makePrismaRepo();
    await expect(r.saveChapter("pnone", 1, {}, 0)).rejects.toBeInstanceOf(NotFoundError);
  });

  it("신호등: 버전 확인, 사용자 업무 추가·삭제", async () => {
    const r = makePrismaRepo();
    const [p] = await r.ensureDefaultProfile("담당자 1");
    const s1 = await r.saveSignals(p.id, defaultSignals(), 0);
    expect(s1.version).toBe(1);
    await expect(r.saveSignals(p.id, defaultSignals(), 0)).rejects.toBeInstanceOf(VersionConflictError);
    const s2 = await r.addSignalItem(p.id, "cp", "야간 도보 순찰");
    const item = s2.fx.find((x) => x.n === "야간 도보 순찰")!;
    expect(item).toBeTruthy();
    expect(s2.version).toBe(2);
    const s3 = await r.deleteSignalItem(p.id, item.id);
    expect(s3.fx.some((x) => x.id === item.id)).toBe(false);
    await expect(r.deleteSignalItem(p.id, item.id)).rejects.toBeInstanceOf(NotFoundError);
  });

  it("보고서·취합·관서 목록 저장", async () => {
    const r = makePrismaRepo();
    const [p] = await r.ensureDefaultProfile("담당자 1");
    const rep = await r.saveReport(p.id, { ...defaultReport(), ti: "테스트 보고서" }, 0);
    expect(rep.ti).toBe("테스트 보고서");
    await expect(r.saveReport(p.id, defaultReport(), 0)).rejects.toBeInstanceOf(VersionConflictError);
    const agg = await r.saveAggregate(p.id, { ...defaultAggregate(), mode: "sido" });
    expect((await r.getAggregate(p.id)).mode).toBe(agg.mode);
    expect(await r.getCustomOrgDirectory()).toBeNull();
    await r.saveCustomOrgDirectory({ date: "2026-12-01", src: ["t"], d: { 서울: { 테스트경찰서: [["가지구대", "지구대"]] } } });
    expect((await r.getCustomOrgDirectory())!.d["서울"]["테스트경찰서"]).toHaveLength(1);
    await r.saveCustomOrgDirectory(null);
    expect(await r.getCustomOrgDirectory()).toBeNull();
  });

  it("DB가 비어 있으면 기존 저장소 데이터를 id·버전 그대로 한 번만 옮긴다", async () => {
    const src = new MemoryRepository();
    const [a] = await src.ensureDefaultProfile("담당자 1");
    const b = await src.createProfile("교통과 담당");
    await src.saveChapter(b.id, 9, { task: "단속" }, 0);
    await src.saveChapter(b.id, 9, { task: "단속2" }, 1);
    await src.updateWorkspace(a.id, { meta: { org: "한빛경찰서" } });
    await src.saveSignals(b.id, defaultSignals(), 0);
    await src.saveCustomOrgDirectory({ date: "2026-12-01", src: ["t"], d: {} });
    // 한 서버 프로세스 = DB 연결 하나. 첫 요청 두 개가 동시에 와도 한 번만 옮겨야 한다.
    const client = createPrismaClient(freshDbUrl());
    const r1 = new PrismaRepository(client, src),
      r2 = new PrismaRepository(client, src);
    await Promise.all([r1.ensureDefaultProfile("x"), r2.ensureDefaultProfile("x")]);
    expect((await r1.listProfiles()).map((p) => p.name)).toEqual(["담당자 1", "교통과 담당"]);
    expect((await r1.getChapter(b.id, 9))!).toMatchObject({ data: { task: "단속2" }, version: 2 });
    expect((await r1.getWorkspace(a.id)).meta.org).toBe("한빛경찰서");
    expect((await r1.getSignals(b.id)).version).toBe(1);
    expect(await r1.getCustomOrgDirectory()).not.toBeNull();
  });

  it("인증 저장소(DB): 설정·로그인·중복 아이디·세션·제출·감사 로그", async () => {
    const client = createPrismaClient(freshDbUrl());
    const repo = new PrismaRepository(client);
    const auth = new AuthService(new PrismaAuthStore(client), repo, new WorkspaceService(repo));
    const { user: admin, token } = await auth.setup({ loginId: "Admin", password: "Passw0rd!", name: "관리자" });
    expect((await auth.authenticate(token))!.user.loginId).toBe("admin");
    const u = await auth.createUser(admin, { loginId: "kim", name: "김", role: "user", password: "Passw0rd!", sido: "울산", ps: "울산남부경찰서", sub: "삼산지구대" });
    await expect(auth.createUser(admin, { loginId: "KIM", name: "x", role: "user", password: "Passw0rd!", sido: "", ps: "", sub: "" })).rejects.toMatchObject({ code: "duplicate" });
    const kim = await auth.login("Kim", "Passw0rd!");
    await auth.submit({ user: kim.user, tokenHash: "x" });
    const view = await auth.scopeView({ user: admin, tokenHash: "x" }, "sido");
    expect(view.submissions).toHaveLength(1);
    expect((await repo.getWorkspace(u.profileId!)).meta.sub).toBe("삼산지구대");
    expect((await auth.auditLog(admin)).map((a) => a.action)).toEqual(expect.arrayContaining(["setup", "user_created", "login", "submitted"]));
    await client.$disconnect();
  });

  it("작업 공간 통째 교체(백업 불러오기)는 버전을 올리고 이전 장을 지운다", async () => {
    const r = makePrismaRepo();
    const [p] = await r.ensureDefaultProfile("담당자 1");
    await r.saveChapter(p.id, 4, { old: 1 }, 0);
    await r.saveChapter(p.id, 1, { old: 1 }, 0);
    const ws = await r.replaceWorkspace(p.id, {
      meta: { ...(await r.getWorkspace(p.id)).meta, org: "백업관서" },
      learned: { "2": true },
      cfg: { rHi: 18 },
      chapters: { "1": { self: [1] } },
      signals: defaultSignals(),
      aggregate: defaultAggregate(),
      report: defaultReport(),
    });
    expect(ws.meta.org).toBe("백업관서");
    expect(ws.chapters["4"]).toBeUndefined();
    expect(ws.chapters["1"].version).toBe(2);
    expect(ws.cfg.rHi).toBe(18);
    expect(ws.signals!.version).toBe(1);
  });
});

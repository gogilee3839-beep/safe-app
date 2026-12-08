import { describe, expect, it } from "vitest";
import { LOCK_MS, SESSION_IDLE_MS, SESSION_MAX_MS, assignableRoles, canManageUser, canViewUnit, PasswordSchema, type Role } from "@/domain/auth";
import { hashPassword, verifyPassword } from "@/server/auth/crypto";
import { AuthError, AuthService } from "@/server/auth/service";
import { MemoryAuthStore } from "@/server/auth/store";
import { MemoryRepository } from "@/server/repositories/memory";
import { WorkspaceService } from "@/server/services/workspace";

function setup() {
  let t = Date.parse("2026-12-09T09:00:00Z");
  const store = new MemoryAuthStore();
  const repo = new MemoryRepository();
  const ws = new WorkspaceService(repo);
  const auth = new AuthService(store, repo, ws, () => t);
  return { store, repo, ws, auth, advance: (ms: number) => (t += ms) };
}

const PW = "Passw0rd!";
const unit = (sido: string, ps = "", sub = "") => ({ sido, ps, sub });

async function withAdmin() {
  const env = setup();
  const { token, user } = await env.auth.setup({ loginId: "Admin", password: PW, name: "시스템 관리자" });
  return { ...env, adminToken: token, admin: user };
}

async function mk(env: Awaited<ReturnType<typeof withAdmin>>, actorId: string, loginId: string, role: Role, u: ReturnType<typeof unit>) {
  const actor = (await env.store.getUser(actorId))!;
  return env.auth.createUser(actor, { loginId, name: loginId, role, password: PW, ...u });
}

const code = async (p: Promise<unknown>) => {
  try {
    await p;
    return "ok";
  } catch (e) {
    return e instanceof AuthError ? e.code : String(e);
  }
};

describe("비밀번호", () => {
  it("scrypt 해시와 검증, 정책", async () => {
    const h = await hashPassword(PW);
    expect(h.startsWith("scrypt$")).toBe(true);
    expect(await verifyPassword(PW, h)).toBe(true);
    expect(await verifyPassword("wrong123", h)).toBe(false);
    expect(PasswordSchema.safeParse("short1").success).toBe(false);
    expect(PasswordSchema.safeParse("onlyletters").success).toBe(false);
    expect(PasswordSchema.safeParse("letters123").success).toBe(true);
  });
});

describe("역할 범위 규칙", () => {
  const station = { id: "s", role: "station" as Role, ...unit("울산", "울산남부경찰서") };
  const sido = { id: "d", role: "sido" as Role, ...unit("울산") };
  it("열람 범위", () => {
    expect(canViewUnit(station, unit("울산", "울산남부경찰서", "삼산지구대"))).toBe(true);
    expect(canViewUnit(station, unit("울산", "울산중부경찰서", "태화지구대"))).toBe(false);
    expect(canViewUnit(sido, unit("울산", "울산중부경찰서"))).toBe(true);
    expect(canViewUnit(sido, unit("서울", "서울중부경찰서"))).toBe(false);
    expect(canViewUnit({ role: "hq", ...unit("본청") }, unit("제주"))).toBe(true);
    expect(canViewUnit({ role: "user", ...unit("울산", "울산남부경찰서") }, unit("울산", "울산남부경찰서"))).toBe(false);
    expect(canViewUnit({ role: "station", ...unit("울산") }, unit("울산", "울산남부경찰서"))).toBe(false); // 경찰서 미지정
  });
  it("자기보다 낮은 역할만 관리", () => {
    expect(assignableRoles("station")).toEqual(["user"]);
    expect(assignableRoles("sido")).toEqual(["user", "station"]);
    expect(assignableRoles("user")).toEqual([]);
    expect(canManageUser(sido, { id: "x", role: "station", ...unit("울산", "울산남부경찰서") })).toBe(true);
    expect(canManageUser(sido, { id: "x", role: "sido", ...unit("울산") })).toBe(false);
    expect(canManageUser(sido, sido)).toBe(false);
  });
});

describe("최초 설정과 로그인", () => {
  it("최초 설정은 한 번만, 첫 담당자 작업 공간을 이어 쓴다", async () => {
    const env = setup();
    const [p] = await env.ws.ensureProfiles();
    await env.ws.patch(p.id, { meta: { sido: "울산", ps: "울산남부경찰서", sub: "삼산지구대" } });
    expect(await env.auth.needsSetup()).toBe(true);
    const { user, token } = await env.auth.setup({ loginId: "Admin", password: PW, name: "관리자" });
    // 기존 담당자의 작업 공간과 소속을 그대로 이어받는다
    expect(user).toMatchObject({ loginId: "admin", role: "admin", profileId: p.id, mustChangePw: false, sido: "울산", ps: "울산남부경찰서", sub: "삼산지구대" });
    expect((await env.auth.authenticate(token))!.user.id).toBe(user.id);
    expect(await code(env.auth.setup({ loginId: "b", password: PW, name: "b" }))).toBe("already_setup");
  });

  it("아이디는 대소문자 무시, 틀린 비밀번호 5번이면 15분 잠금", async () => {
    const env = await withAdmin();
    expect(await code(env.auth.login("ADMIN", PW))).toBe("ok");
    expect(await code(env.auth.login("nobody", PW))).toBe("bad_credentials");
    for (let i = 0; i < 4; i++) expect(await code(env.auth.login("admin", "wrong1234"))).toBe("bad_credentials");
    expect(await code(env.auth.login("admin", "wrong1234"))).toBe("locked");
    expect(await code(env.auth.login("admin", PW))).toBe("locked"); // 맞아도 잠김
    env.advance(LOCK_MS + 1000);
    expect(await code(env.auth.login("admin", PW))).toBe("ok");
    expect(env.store.audit.some((a) => a.action === "locked")).toBe(true);
  });

  it("세션: 12시간 미사용이면 만료, 계속 써도 14일이면 만료", async () => {
    const env = await withAdmin();
    const { token } = await env.auth.login("admin", PW);
    env.advance(SESSION_IDLE_MS - 60_000);
    expect(await env.auth.authenticate(token)).not.toBeNull();
    env.advance(SESSION_IDLE_MS + 1000);
    expect(await env.auth.authenticate(token)).toBeNull();
    const t2 = (await env.auth.login("admin", PW)).token;
    for (let used = 0; used < SESSION_MAX_MS; used += SESSION_IDLE_MS / 2) {
      env.advance(SESSION_IDLE_MS / 2);
      if (used + SESSION_IDLE_MS / 2 < SESSION_MAX_MS) expect(await env.auth.authenticate(t2)).not.toBeNull();
    }
    env.advance(SESSION_IDLE_MS / 2);
    expect(await env.auth.authenticate(t2)).toBeNull();
    expect(await env.auth.authenticate("garbage")).toBeNull();
  });

  it("관리자가 만든 계정은 첫 로그인 후 비밀번호를 바꿔야 하고, 바꾸면 다른 기기는 로그아웃", async () => {
    const env = await withAdmin();
    await mk(env, env.admin.id, "kim", "user", unit("울산", "울산남부경찰서", "삼산지구대"));
    const a = await env.auth.login("kim", PW);
    expect(a.user.mustChangePw).toBe(true);
    const b = await env.auth.login("kim", PW);
    const ctxA = (await env.auth.authenticate(a.token))!;
    expect(await code(env.auth.changePassword(ctxA, "wrong", "NewPass123"))).toBe("bad_password");
    await env.auth.changePassword(ctxA, PW, "NewPass123");
    expect((await env.store.findUserByLogin("kim"))!.mustChangePw).toBe(false);
    expect(await env.auth.authenticate(a.token)).not.toBeNull();
    expect(await env.auth.authenticate(b.token)).toBeNull();
  });
});

describe("계정 관리 범위", () => {
  async function tree() {
    const env = await withAdmin();
    const sido = await mk(env, env.admin.id, "ulsan", "sido", unit("울산"));
    const st = await mk(env, sido.id, "nambu", "station", unit("울산", "울산남부경찰서"));
    const u1 = await mk(env, st.id, "samsan", "user", unit("울산", "울산남부경찰서", "삼산지구대"));
    const other = await mk(env, sido.id, "jungbu", "user", unit("울산", "울산중부경찰서", "태화지구대"));
    const seoul = await mk(env, env.admin.id, "seoul", "user", unit("서울", "서울중부경찰서"));
    return { ...env, sido, st, u1, other, seoul };
  }

  it("경찰서 관리자는 관할 계정만 보고, 담당자만 만든다", async () => {
    const env = await tree();
    const st = (await env.store.getUser(env.st.id))!;
    expect((await env.auth.listUsers(st)).map((u) => u.loginId).sort()).toEqual(["nambu", "samsan"]);
    expect(await code(env.auth.createUser(st, { loginId: "x1", name: "x", role: "station", password: PW, ...unit("울산", "울산남부경찰서") }))).toBe("forbidden");
    expect(await code(env.auth.createUser(st, { loginId: "x2", name: "x", role: "user", password: PW, ...unit("울산", "울산중부경찰서") }))).toBe("forbidden");
    expect(await code(env.auth.updateUser(st, env.other.id, { name: "해킹" }))).toBe("forbidden");
    expect(await code(env.auth.updateUser(st, env.u1.id, { name: "삼산 담당" }))).toBe("ok");
  });

  it("시도청 관리자는 시도 안, 본청·시스템 관리자는 전국", async () => {
    const env = await tree();
    const sido = (await env.store.getUser(env.sido.id))!;
    expect((await env.auth.listUsers(sido)).map((u) => u.loginId).sort()).toEqual(["jungbu", "nambu", "samsan", "ulsan"]);
    expect((await env.auth.listUsers(env.admin)).length).toBe(6);
    const user = (await env.store.getUser(env.u1.id))!;
    expect(await code(env.auth.listUsers(user))).toBe("forbidden");
  });

  it("새 계정은 소속이 들어간 작업 공간을 받는다. 중복 아이디는 거절", async () => {
    const env = await tree();
    const u = (await env.store.getUser(env.u1.id))!;
    const ws = await env.repo.getWorkspace(u.profileId!);
    expect(ws.meta).toMatchObject({ sido: "울산", ps: "울산남부경찰서", sub: "삼산지구대", lv: "지구대·파출소" });
    expect(await code(mk(env, env.admin.id, "SAMSAN", "user", unit("울산")))).toBe("duplicate");
  });

  it("사용 중지·비밀번호 초기화는 로그인을 끊고, 잠금 해제는 바로 로그인 가능", async () => {
    const env = await tree();
    const { token } = await env.auth.login("samsan", PW);
    await env.auth.updateUser(env.admin, env.u1.id, { disabled: true });
    expect(await env.auth.authenticate(token)).toBeNull();
    expect(await code(env.auth.login("samsan", PW))).toBe("disabled");
    await env.auth.updateUser(env.admin, env.u1.id, { disabled: false });
    for (let i = 0; i < 5; i++) await code(env.auth.login("samsan", "wrong1234"));
    expect(await code(env.auth.login("samsan", PW))).toBe("locked");
    await env.auth.updateUser(env.admin, env.u1.id, { unlock: true });
    expect(await code(env.auth.login("samsan", PW))).toBe("ok");
    await env.auth.updateUser(env.admin, env.u1.id, { resetPassword: "Reset1234" });
    expect((await env.auth.login("samsan", "Reset1234")).user.mustChangePw).toBe(true);
  });

  it("기존 작업 공간 연결은 시스템·본청 관리자만, 연결 안 된 작업 공간 목록", async () => {
    const env = await withAdmin();
    const old = await env.repo.createProfile("예전 담당자");
    expect((await env.auth.orphanProfiles(env.admin)).map((p) => p.id)).toContain(old.id);
    const u = await env.auth.createUser(env.admin, { loginId: "old", name: "예전", role: "user", password: PW, profileId: old.id, ...unit("울산", "울산남부경찰서") });
    expect(u.profileId).toBe(old.id);
    expect((await env.auth.orphanProfiles(env.admin)).map((p) => p.id)).not.toContain(old.id);
    expect(await code(env.auth.createUser(env.admin, { loginId: "old2", name: "x", role: "user", password: PW, profileId: old.id, ...unit("울산") }))).toBe("duplicate");
  });
});

describe("상급 관서 제출", () => {
  it("소속은 계정 기준, 관리자는 관할 최신 제출과 미제출만 본다", async () => {
    const env = await withAdmin();
    const sido = await mk(env, env.admin.id, "ulsan", "sido", unit("울산"));
    const st = await mk(env, sido.id, "nambu", "station", unit("울산", "울산남부경찰서"));
    const a = await mk(env, st.id, "samsan", "user", unit("울산", "울산남부경찰서", "삼산지구대"));
    await mk(env, st.id, "dal", "user", unit("울산", "울산남부경찰서", "달동지구대"));
    const c = await mk(env, sido.id, "taehwa", "user", unit("울산", "울산중부경찰서", "태화지구대"));

    // 작업 공간 기관 정보를 다른 곳으로 바꿔도 제출 소속은 계정 기준
    await env.ws.patch(a.profileId!, { meta: { sido: "서울", ps: "서울중부경찰서", sub: "" } });
    const ctxA = { user: (await env.store.getUser(a.id))!, tokenHash: "x" };
    await env.auth.submit(ctxA);
    env.advance(60_000);
    await env.auth.submit(ctxA); // 다시 제출하면 최신 1건으로
    await env.auth.submit({ user: (await env.store.getUser(c.id))!, tokenHash: "x" });

    const stView = await env.auth.scopeView({ user: (await env.store.getUser(st.id))!, tokenHash: "x" }, "org");
    expect(stView.submissions.map((s) => s.sub)).toEqual(["삼산지구대"]);
    expect(stView.packs[0]).toMatchObject({ sido: "울산", ps: "울산남부경찰서" });
    expect(stView.missing.map((m) => m.sub)).toEqual(["달동지구대"]);

    const sidoView = await env.auth.scopeView({ user: (await env.store.getUser(sido.id))!, tokenHash: "x" }, "ps");
    expect(sidoView.submissions).toHaveLength(2);
    expect(sidoView.comparison).toBeTruthy();

    expect(await code(env.auth.scopeView(ctxA, "org"))).toBe("forbidden");
    expect(await env.auth.lastSubmission(ctxA)).not.toBeNull();
  });

  it("소속이 없는 계정은 제출할 수 없다", async () => {
    const env = await withAdmin();
    expect(await code(env.auth.submit({ user: env.admin, tokenHash: "x" }))).toBe("forbidden");
  });
});

import {
  LOCK_MS,
  MAX_FAILED,
  SESSION_IDLE_MS,
  SESSION_MAX_MS,
  assignableRoles,
  canManageUser,
  canPlaceUnit,
  canViewUnit,
  isManager,
  type CreateUserInput,
  type PublicUser,
  type Role,
  type Unit,
  type UpdateUserInput,
} from "@/domain/auth";
import { compareAggregates, type AggMode, type AggregatePack } from "@/domain/aggregate";
import { deriveLevel } from "@/domain/org";
import type { Profile } from "@/domain/workspace";
import type { Repository } from "../repositories/types";
import type { WorkspaceService } from "../services/workspace";
import { hashPassword, hashToken, newId, newToken, verifyPassword } from "./crypto";
import type { AuthStore, SubmissionRow, UserRow } from "./store";

export class AuthError extends Error {
  constructor(
    public status: 401 | 403 | 409 | 423,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

export const unauthorized = () => new AuthError(401, "unauthorized", "로그인이 필요합니다.");
export const forbidden = (msg = "이 작업을 할 권한이 없습니다.") => new AuthError(403, "forbidden", msg);

export function toPublic(u: UserRow, now = Date.now()): PublicUser {
  return {
    id: u.id,
    loginId: u.loginId,
    name: u.name,
    role: u.role,
    sido: u.sido,
    ps: u.ps,
    sub: u.sub,
    profileId: u.profileId,
    mustChangePw: u.mustChangePw,
    disabled: u.disabled,
    locked: !!u.lockedUntil && u.lockedUntil.getTime() > now,
    lastLoginAt: u.lastLoginAt?.toISOString() ?? null,
    createdAt: u.createdAt.toISOString(),
  };
}

export interface AuthContext {
  user: UserRow;
  tokenHash: string;
}

/** 로그인·세션·계정·제출 처리 */
export class AuthService {
  constructor(
    private store: AuthStore,
    private repo: Repository,
    private ws: WorkspaceService,
    private now: () => number = Date.now,
  ) {}

  private audit(userId: string | null, action: string, detail: Record<string, unknown> = {}) {
    return this.store.addAudit({ id: newId("a"), at: new Date(this.now()), userId, action, detail });
  }

  /* ── 최초 설정 ── */

  async needsSetup(): Promise<boolean> {
    return (await this.store.countUsers()) === 0;
  }

  /** 계정이 하나도 없을 때만: 첫 시스템 관리자를 만들고 로그인시킨다 */
  async setup(input: { loginId: string; password: string; name: string }): Promise<{ token: string; user: UserRow }> {
    if (!(await this.needsSetup())) throw new AuthError(409, "already_setup", "이미 관리자 계정이 있습니다. 로그인하세요.");
    // 기존 담당자가 있으면 첫 담당자를 관리자 작업 공간으로 이어 쓴다
    const profiles = await this.ws.ensureProfiles();
    const first = profiles[0];
    // 그 담당자가 적어 둔 소속을 관리자 계정 소속으로 삼는다 (제출·관할 표시에 쓰임)
    const meta = first ? (await this.repo.getWorkspace(first.id)).meta : null;
    const unit = this.normalizeUnit({ sido: meta?.sido, ps: meta?.ps, sub: meta?.sub });
    const user = await this.insertUser({ ...input, role: "admin", ...unit, profileId: first?.id }, false);
    await this.audit(user.id, "setup", { loginId: user.loginId });
    const token = await this.startSession(user.id);
    return { token, user };
  }

  /* ── 로그인·세션 ── */

  async login(loginId: string, password: string): Promise<{ token: string; user: UserRow }> {
    const u = await this.store.findUserByLogin(loginId.trim());
    const bad = () => new AuthError(401, "bad_credentials", "아이디 또는 비밀번호가 맞지 않습니다.");
    if (!u) {
      await hashPassword(password); // 아이디 존재 여부가 응답 시간으로 드러나지 않게
      await this.audit(null, "login_failed", { loginId });
      throw bad();
    }
    const now = this.now();
    if (u.disabled) throw new AuthError(403, "disabled", "사용이 중지된 계정입니다. 관리자에게 문의하세요.");
    if (u.lockedUntil && u.lockedUntil.getTime() > now) {
      const min = Math.ceil((u.lockedUntil.getTime() - now) / 60000);
      throw new AuthError(423, "locked", `비밀번호를 여러 번 틀려 잠겼습니다. ${min}분 뒤 다시 시도하거나 관리자에게 잠금 해제를 요청하세요.`);
    }
    if (!(await verifyPassword(password, u.passwordHash))) {
      const failed = u.failedCount + 1;
      const lock = failed >= MAX_FAILED;
      await this.store.updateUser(u.id, { failedCount: lock ? 0 : failed, lockedUntil: lock ? new Date(now + LOCK_MS) : u.lockedUntil });
      await this.audit(u.id, lock ? "locked" : "login_failed", { failed });
      if (lock) throw new AuthError(423, "locked", "비밀번호를 5번 틀려 15분 동안 잠겼습니다.");
      throw bad();
    }
    const user = await this.store.updateUser(u.id, { failedCount: 0, lockedUntil: null, lastLoginAt: new Date(now) });
    await this.audit(u.id, "login");
    return { token: await this.startSession(u.id), user };
  }

  private async startSession(userId: string): Promise<string> {
    const token = newToken(),
      now = this.now();
    await this.store.createSession({ tokenHash: hashToken(token), userId, createdAt: new Date(now), lastSeenAt: new Date(now), expiresAt: new Date(now + SESSION_MAX_MS) });
    return token;
  }

  /** 쿠키 토큰 → 로그인한 계정. 만료·중지면 null */
  async authenticate(token: string | undefined): Promise<AuthContext | null> {
    if (!token) return null;
    const tokenHash = hashToken(token);
    const s = await this.store.getSession(tokenHash);
    if (!s) return null;
    const now = this.now();
    if (s.expiresAt.getTime() < now || s.lastSeenAt.getTime() + SESSION_IDLE_MS < now) {
      await this.store.deleteSession(tokenHash);
      return null;
    }
    const user = await this.store.getUser(s.userId);
    if (!user || user.disabled) return null;
    // 1분에 한 번만 마지막 사용 시각을 갱신 (요청마다 DB 쓰기 방지)
    if (now - s.lastSeenAt.getTime() > 60_000) await this.store.touchSession(tokenHash, new Date(now));
    return { user, tokenHash };
  }

  async logout(ctx: AuthContext | null) {
    if (!ctx) return;
    await this.store.deleteSession(ctx.tokenHash);
    await this.audit(ctx.user.id, "logout");
  }

  async changePassword(ctx: AuthContext, current: string, next: string) {
    if (!(await verifyPassword(current, ctx.user.passwordHash))) throw new AuthError(403, "bad_password", "현재 비밀번호가 맞지 않습니다.");
    if (current === next) throw new AuthError(403, "same_password", "새 비밀번호가 지금 비밀번호와 같습니다.");
    await this.store.updateUser(ctx.user.id, { passwordHash: await hashPassword(next), mustChangePw: false });
    await this.store.deleteUserSessions(ctx.user.id, ctx.tokenHash); // 다른 기기 로그아웃
    await this.audit(ctx.user.id, "password_changed");
  }

  /** 로그인한 계정의 작업 공간 (없으면 만든다) */
  async profileOf(user: UserRow): Promise<Profile> {
    const list = await this.repo.listProfiles();
    const found = user.profileId ? list.find((p) => p.id === user.profileId) : undefined;
    if (found) return found;
    const p = await this.ws.createProfile({ name: user.name });
    await this.applyUnitToWorkspace(p.id, user);
    await this.store.updateUser(user.id, { profileId: p.id });
    user.profileId = p.id;
    return p;
  }

  /** 계정 소속을 작업 공간 기관 정보에 반영 (소속은 계정이 기준) */
  private async applyUnitToWorkspace(profileId: string, u: Unit) {
    if (!u.sido) return;
    await this.ws.patch(profileId, { meta: { sido: u.sido, ps: u.ps, sub: u.sub } });
  }

  /* ── 계정 관리 (관리자) ── */

  private requireManager(actor: UserRow) {
    if (!isManager(actor.role)) throw forbidden("계정을 관리할 권한이 없습니다.");
  }

  private async insertUser(input: Omit<CreateUserInput, "profileId"> & { profileId?: string }, mustChangePw: boolean): Promise<UserRow> {
    const row: UserRow = {
      id: newId("u"),
      loginId: input.loginId.trim().toLowerCase(),
      passwordHash: await hashPassword(input.password),
      name: input.name.trim(),
      role: input.role,
      sido: input.sido,
      ps: input.ps,
      sub: input.sub,
      profileId: input.profileId ?? null,
      mustChangePw,
      failedCount: 0,
      lockedUntil: null,
      disabled: false,
      lastLoginAt: null,
      createdAt: new Date(this.now()),
    };
    const r = await this.store.createUser(row);
    if (r === "duplicate") throw new AuthError(409, "duplicate", input.profileId ? "이미 쓰는 아이디이거나, 다른 계정에 연결된 작업 공간입니다." : "이미 쓰는 아이디입니다.");
    return r;
  }

  /** actor가 볼 수 있는 계정 목록 (관할 안, 자기 포함) */
  async listUsers(actor: UserRow): Promise<PublicUser[]> {
    this.requireManager(actor);
    const all = await this.store.listUsers();
    return all.filter((u) => u.id === actor.id || canManageUser(actor, u)).map((u) => toPublic(u, this.now()));
  }

  /** 계정이 연결되지 않은 기존 담당자(작업 공간) — 계정 연결용. 시스템·본청 관리자만 */
  async orphanProfiles(actor: UserRow): Promise<Profile[]> {
    if (actor.role !== "admin" && actor.role !== "hq") return [];
    const [profiles, users] = await Promise.all([this.repo.listProfiles(), this.store.listUsers()]);
    const linked = new Set(users.map((u) => u.profileId).filter(Boolean));
    return profiles.filter((p) => !linked.has(p.id));
  }

  async createUser(actor: UserRow, input: CreateUserInput): Promise<PublicUser> {
    this.requireManager(actor);
    if (!assignableRoles(actor.role).includes(input.role)) throw forbidden(`${actor.role === "station" ? "경찰서" : "이"} 관리자는 이 역할을 줄 수 없습니다.`);
    const unit = this.normalizeUnit(input);
    if (!canPlaceUnit(actor, unit)) throw forbidden("관할 밖 소속으로는 계정을 만들 수 없습니다.");
    if (input.profileId) {
      if (actor.role !== "admin" && actor.role !== "hq") throw forbidden("기존 작업 공간 연결은 시스템·본청 관리자만 할 수 있습니다.");
      if (!(await this.repo.listProfiles()).some((p) => p.id === input.profileId)) throw forbidden("연결할 작업 공간을 찾을 수 없습니다.");
    }
    const u = await this.insertUser({ ...input, ...unit }, true);
    if (u.profileId) await this.applyUnitToWorkspace(u.profileId, u);
    else await this.profileOf(u);
    await this.audit(actor.id, "user_created", { target: u.loginId, role: u.role, unit });
    return toPublic((await this.store.getUser(u.id))!, this.now());
  }

  async updateUser(actor: UserRow, id: string, input: UpdateUserInput): Promise<PublicUser> {
    this.requireManager(actor);
    const target = await this.store.getUser(id);
    if (!target || !canManageUser(actor, target)) throw forbidden("이 계정을 관리할 권한이 없습니다.");
    const patch: Partial<UserRow> = {};
    if (input.name !== undefined) patch.name = input.name;
    if (input.role !== undefined) {
      if (!assignableRoles(actor.role).includes(input.role)) throw forbidden("이 역할을 줄 수 없습니다.");
      patch.role = input.role;
    }
    if (input.sido !== undefined || input.ps !== undefined || input.sub !== undefined) {
      const unit = this.normalizeUnit({ sido: input.sido ?? target.sido, ps: input.ps ?? target.ps, sub: input.sub ?? target.sub });
      if (!canPlaceUnit(actor, unit)) throw forbidden("관할 밖 소속으로는 옮길 수 없습니다.");
      Object.assign(patch, unit);
    }
    if (input.disabled !== undefined) patch.disabled = input.disabled;
    if (input.unlock) Object.assign(patch, { lockedUntil: null, failedCount: 0 });
    if (input.resetPassword) Object.assign(patch, { passwordHash: await hashPassword(input.resetPassword), mustChangePw: true, lockedUntil: null, failedCount: 0 });
    const next = await this.store.updateUser(id, patch);
    if (patch.disabled || input.resetPassword) await this.store.deleteUserSessions(id);
    if (patch.sido !== undefined && next.profileId) await this.applyUnitToWorkspace(next.profileId, next);
    const { resetPassword: _pw, ...logged } = input;
    void _pw;
    await this.audit(actor.id, "user_updated", { target: next.loginId, ...logged, passwordReset: !!input.resetPassword });
    return toPublic(next, this.now());
  }

  private normalizeUnit(u: Partial<Unit>): Unit {
    const sido = (u.sido ?? "").trim();
    if (sido === "본청") return { sido, ps: "", sub: "" };
    const ps = sido ? (u.ps ?? "").trim() : "";
    const sub = ps ? (u.sub ?? "").trim() : "";
    return { sido, ps, sub };
  }

  async auditLog(actor: UserRow, limit = 200) {
    if (actor.role !== "admin" && actor.role !== "hq") throw forbidden("감사 로그는 시스템·본청 관리자만 볼 수 있습니다.");
    const [rows, users] = await Promise.all([this.store.listAudit(limit), this.store.listUsers()]);
    const name = new Map(users.map((u) => [u.id, `${u.name}(${u.loginId})`]));
    return rows.map((r) => ({ at: r.at.toISOString(), who: r.userId ? (name.get(r.userId) ?? r.userId) : "-", action: r.action, detail: r.detail }));
  }

  /* ── 상급 관서 제출 ── */

  /** 우리 관서 요약을 상급 관서에 제출. 소속은 계정 기준으로 고정(작업 공간 값으로 바꿀 수 없음) */
  async submit(ctx: AuthContext): Promise<{ submittedAt: string; org: string }> {
    const u = ctx.user;
    if (!u.sido) throw forbidden("계정 소속이 정해지지 않아 제출할 수 없습니다. 관리자에게 소속 지정을 요청하세요.");
    const profile = await this.profileOf(u);
    const raw = await this.ws.buildMyPack(profile.id);
    const org = raw.org?.trim() || [u.sub, u.ps].find(Boolean) || u.sido;
    const pack: AggregatePack = { ...raw, sido: u.sido, ps: u.ps, lv: deriveLevel(u), org };
    const at = new Date(this.now());
    await this.store.addSubmission({ id: newId("s"), userId: u.id, sido: u.sido, ps: u.ps, sub: u.sub, org, pack, submittedAt: at });
    await this.audit(u.id, "submitted", { org });
    return { submittedAt: at.toISOString(), org };
  }

  async lastSubmission(ctx: AuthContext) {
    const s = await this.store.lastSubmissionOf(ctx.user.id);
    return s ? { submittedAt: s.submittedAt.toISOString(), org: s.org } : null;
  }

  /**
   * 관할 범위의 최신 제출 + 아직 제출하지 않은 관할 계정 + 비교표.
   * 상급 관서는 요약(pack)만 받는다 — 원본 입력은 보지 않는다.
   */
  async scopeView(ctx: AuthContext, mode: AggMode) {
    const actor = ctx.user;
    if (!isManager(actor.role)) throw forbidden("관할 제출 현황은 관리자만 볼 수 있습니다.");
    const [subs, users, dir] = await Promise.all([this.store.latestSubmissions(), this.store.listUsers(), this.ws.getOrgDirectory()]);
    const mine = (x: Unit) => canViewUnit(actor, x);
    const inScope = subs.filter(mine).sort((a, b) => b.submittedAt.getTime() - a.submittedAt.getTime());
    const submittedKeys = new Set(inScope.map((s) => `${s.sido}|${s.ps}|${s.sub}`));
    const members = users.filter((u) => u.id !== actor.id && !u.disabled && u.sido && mine(u));
    const missing = members
      .filter((u) => !submittedKeys.has(`${u.sido}|${u.ps}|${u.sub}`))
      .map((u) => ({ name: u.name, sido: u.sido, ps: u.ps, sub: u.sub, lastLoginAt: u.lastLoginAt?.toISOString() ?? null }));
    const units = new Set(members.map((u) => `${u.sido}|${u.ps}|${u.sub}`));
    const packs = inScope.map((s) => s.pack);
    return {
      mode,
      submissions: inScope.map((s: SubmissionRow) => ({ org: s.org, sido: s.sido, ps: s.ps, sub: s.sub, submittedAt: s.submittedAt.toISOString() })),
      missing,
      expectedUnits: units.size,
      packs,
      comparison: compareAggregates(packs, mode, dir),
    };
  }
}

export type { Role };

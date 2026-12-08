import type { Role, Unit } from "@/domain/auth";
import type { AggregatePack } from "@/domain/aggregate";

export interface UserRow extends Unit {
  id: string;
  loginId: string;
  passwordHash: string;
  name: string;
  role: Role;
  profileId: string | null;
  mustChangePw: boolean;
  failedCount: number;
  lockedUntil: Date | null;
  disabled: boolean;
  lastLoginAt: Date | null;
  createdAt: Date;
}

export interface SessionRow {
  tokenHash: string;
  userId: string;
  createdAt: Date;
  lastSeenAt: Date;
  expiresAt: Date;
}

export interface SubmissionRow extends Unit {
  id: string;
  userId: string;
  org: string;
  pack: AggregatePack;
  submittedAt: Date;
}

export interface AuditRow {
  id: string;
  at: Date;
  userId: string | null;
  action: string;
  detail: Record<string, unknown>;
}

/** 계정·세션·제출·감사 로그 저장소 (DB 구현과 테스트용 메모리 구현) */
export interface AuthStore {
  countUsers(): Promise<number>;
  getUser(id: string): Promise<UserRow | null>;
  findUserByLogin(loginId: string): Promise<UserRow | null>;
  findUserByProfile(profileId: string): Promise<UserRow | null>;
  listUsers(): Promise<UserRow[]>;
  /** loginId 중복이면 "duplicate" */
  createUser(u: UserRow): Promise<UserRow | "duplicate">;
  updateUser(id: string, patch: Partial<Omit<UserRow, "id" | "createdAt">>): Promise<UserRow>;

  createSession(s: SessionRow): Promise<void>;
  getSession(tokenHash: string): Promise<SessionRow | null>;
  touchSession(tokenHash: string, lastSeenAt: Date): Promise<void>;
  deleteSession(tokenHash: string): Promise<void>;
  deleteUserSessions(userId: string, exceptTokenHash?: string): Promise<void>;

  addSubmission(s: SubmissionRow): Promise<void>;
  /** 단위(sido·ps·sub)별 최신 제출 */
  latestSubmissions(): Promise<SubmissionRow[]>;
  lastSubmissionOf(userId: string): Promise<SubmissionRow | null>;

  addAudit(a: AuditRow): Promise<void>;
  listAudit(limit: number): Promise<AuditRow[]>;
}

export class MemoryAuthStore implements AuthStore {
  users: UserRow[] = [];
  sessions = new Map<string, SessionRow>();
  subs: SubmissionRow[] = [];
  audit: AuditRow[] = [];

  async countUsers() {
    return this.users.length;
  }
  async getUser(id: string) {
    return this.users.find((u) => u.id === id) ?? null;
  }
  async findUserByLogin(loginId: string) {
    return this.users.find((u) => u.loginId.toLowerCase() === loginId.toLowerCase()) ?? null;
  }
  async findUserByProfile(profileId: string) {
    return this.users.find((u) => u.profileId === profileId) ?? null;
  }
  async listUsers() {
    return [...this.users];
  }
  async createUser(u: UserRow) {
    if (this.users.some((x) => x.loginId.toLowerCase() === u.loginId.toLowerCase() || (u.profileId && x.profileId === u.profileId))) return "duplicate" as const;
    this.users.push({ ...u });
    return { ...u };
  }
  async updateUser(id: string, patch: Partial<UserRow>) {
    const u = this.users.find((x) => x.id === id);
    if (!u) throw new Error("user not found");
    Object.assign(u, patch);
    return { ...u };
  }
  async createSession(s: SessionRow) {
    this.sessions.set(s.tokenHash, { ...s });
  }
  async getSession(h: string) {
    return this.sessions.get(h) ?? null;
  }
  async touchSession(h: string, at: Date) {
    const s = this.sessions.get(h);
    if (s) s.lastSeenAt = at;
  }
  async deleteSession(h: string) {
    this.sessions.delete(h);
  }
  async deleteUserSessions(userId: string, except?: string) {
    for (const [k, s] of this.sessions) if (s.userId === userId && k !== except) this.sessions.delete(k);
  }
  async addSubmission(s: SubmissionRow) {
    this.subs.push(s);
  }
  async latestSubmissions() {
    const m = new Map<string, SubmissionRow>();
    for (const s of [...this.subs].sort((a, b) => a.submittedAt.getTime() - b.submittedAt.getTime())) m.set(`${s.sido}|${s.ps}|${s.sub}`, s);
    return [...m.values()];
  }
  async lastSubmissionOf(userId: string) {
    return [...this.subs].filter((s) => s.userId === userId).sort((a, b) => b.submittedAt.getTime() - a.submittedAt.getTime())[0] ?? null;
  }
  async addAudit(a: AuditRow) {
    this.audit.push(a);
  }
  async listAudit(limit: number) {
    return [...this.audit].reverse().slice(0, limit);
  }
}

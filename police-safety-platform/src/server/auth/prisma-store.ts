import { Prisma, type PrismaClient } from "@/generated/prisma/client";
import { isRole } from "@/domain/auth";
import type { AggregatePack } from "@/domain/aggregate";
import type { AuditRow, AuthStore, SessionRow, SubmissionRow, UserRow } from "./store";

type DbUser = Awaited<ReturnType<PrismaClient["user"]["findUniqueOrThrow"]>>;
const toUser = (u: DbUser): UserRow => ({ ...u, role: isRole(u.role) ? u.role : "user" });
const J = (v: unknown) => v as Prisma.InputJsonValue;

/** 계정·세션·제출·감사 로그 DB 구현 */
export class PrismaAuthStore implements AuthStore {
  constructor(private db: PrismaClient) {}

  countUsers() {
    return this.db.user.count();
  }
  async getUser(id: string) {
    const u = await this.db.user.findUnique({ where: { id } });
    return u ? toUser(u) : null;
  }
  async findUserByLogin(loginId: string) {
    // 아이디는 대소문자 구분 없이 (생성 시 소문자로 저장)
    const u = await this.db.user.findUnique({ where: { loginId: loginId.toLowerCase() } });
    return u ? toUser(u) : null;
  }
  async findUserByProfile(profileId: string) {
    const u = await this.db.user.findUnique({ where: { profileId } });
    return u ? toUser(u) : null;
  }
  async listUsers() {
    return (await this.db.user.findMany({ orderBy: [{ sido: "asc" }, { ps: "asc" }, { sub: "asc" }, { createdAt: "asc" }] })).map(toUser);
  }
  async createUser(u: UserRow) {
    try {
      return toUser(await this.db.user.create({ data: { ...u, loginId: u.loginId.toLowerCase() } }));
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") return "duplicate" as const;
      throw e;
    }
  }
  async updateUser(id: string, patch: Partial<Omit<UserRow, "id" | "createdAt">>) {
    return toUser(await this.db.user.update({ where: { id }, data: patch }));
  }

  async createSession(s: SessionRow) {
    await this.db.session.create({ data: s });
  }
  getSession(tokenHash: string) {
    return this.db.session.findUnique({ where: { tokenHash } });
  }
  async touchSession(tokenHash: string, lastSeenAt: Date) {
    await this.db.session.updateMany({ where: { tokenHash }, data: { lastSeenAt } });
  }
  async deleteSession(tokenHash: string) {
    await this.db.session.deleteMany({ where: { tokenHash } });
  }
  async deleteUserSessions(userId: string, except?: string) {
    await this.db.session.deleteMany({ where: { userId, ...(except ? { NOT: { tokenHash: except } } : {}) } });
    // 만료된 세션 정리도 겸한다
    await this.db.session.deleteMany({ where: { expiresAt: { lt: new Date() } } });
  }

  async addSubmission(s: SubmissionRow) {
    await this.db.submission.create({ data: { ...s, pack: J(s.pack) } });
  }
  async latestSubmissions(): Promise<SubmissionRow[]> {
    const rows = await this.db.submission.findMany({ orderBy: { submittedAt: "asc" } });
    const m = new Map<string, SubmissionRow>();
    for (const r of rows) m.set(`${r.sido}|${r.ps}|${r.sub}`, { ...r, pack: r.pack as unknown as AggregatePack });
    return [...m.values()];
  }
  async lastSubmissionOf(userId: string) {
    const r = await this.db.submission.findFirst({ where: { userId }, orderBy: { submittedAt: "desc" } });
    return r ? { ...r, pack: r.pack as unknown as AggregatePack } : null;
  }

  async addAudit(a: AuditRow) {
    await this.db.auditLog.create({ data: { ...a, detail: J(a.detail) } });
  }
  async listAudit(limit: number) {
    const rows = await this.db.auditLog.findMany({ orderBy: { at: "desc" }, take: limit });
    return rows.map((r) => ({ ...r, detail: (r.detail ?? {}) as Record<string, unknown> }));
  }
}

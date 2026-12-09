import type { Db } from "mongodb";
import { isRole } from "@/domain/auth";
import { MONGO_COLLECTIONS, ensureMongoIndexes, isDuplicateKey } from "@/server/repositories/mongo";
import type { AuditRow, AuthStore, SessionRow, SubmissionRow, UserRow } from "./store";

type UserDoc = Omit<UserRow, "id"> & { _id: string };
type SessionDoc = Omit<SessionRow, "tokenHash"> & { _id: string };
type SubmissionDoc = Omit<SubmissionRow, "id"> & { _id: string };
type AuditDoc = Omit<AuditRow, "id"> & { _id: string };

const toUser = ({ _id, ...u }: UserDoc): UserRow => ({ ...u, id: _id, role: isRole(u.role) ? u.role : "user" });
const toSub = ({ _id, ...s }: SubmissionDoc): SubmissionRow => ({ ...s, id: _id });

/** 계정·세션·제출·감사 로그 MongoDB 구현. 만료 세션은 TTL 색인으로 자동 삭제된다 */
export class MongoAuthStore implements AuthStore {
  private ready: Promise<void>;
  constructor(private db: Db) {
    this.ready = ensureMongoIndexes(db);
  }

  private get c() {
    const C = MONGO_COLLECTIONS;
    return {
      users: this.db.collection<UserDoc>(C.users),
      sessions: this.db.collection<SessionDoc>(C.sessions),
      subs: this.db.collection<SubmissionDoc>(C.submissions),
      audit: this.db.collection<AuditDoc>(C.audit),
    };
  }

  async countUsers() {
    await this.ready;
    return this.c.users.countDocuments();
  }
  async getUser(id: string) {
    await this.ready;
    const u = await this.c.users.findOne({ _id: id });
    return u ? toUser(u) : null;
  }
  async findUserByLogin(loginId: string) {
    await this.ready;
    // 아이디는 대소문자 구분 없이 (생성 시 소문자로 저장)
    const u = await this.c.users.findOne({ loginId: loginId.toLowerCase() });
    return u ? toUser(u) : null;
  }
  async findUserByProfile(profileId: string) {
    await this.ready;
    const u = await this.c.users.findOne({ profileId });
    return u ? toUser(u) : null;
  }
  async listUsers() {
    await this.ready;
    return (await this.c.users.find().sort({ sido: 1, ps: 1, sub: 1, createdAt: 1 }).toArray()).map(toUser);
  }
  async createUser(u: UserRow) {
    await this.ready;
    const { id, ...rest } = u;
    const doc: UserDoc = { ...rest, _id: id, loginId: u.loginId.toLowerCase() };
    try {
      await this.c.users.insertOne(doc);
      return toUser(doc);
    } catch (e) {
      if (isDuplicateKey(e)) return "duplicate" as const;
      throw e;
    }
  }
  async updateUser(id: string, patch: Partial<Omit<UserRow, "id" | "createdAt">>) {
    await this.ready;
    const u = await this.c.users.findOneAndUpdate({ _id: id }, { $set: patch }, { returnDocument: "after" });
    if (!u) throw new Error("user not found");
    return toUser(u);
  }

  async createSession(s: SessionRow) {
    await this.ready;
    const { tokenHash, ...rest } = s;
    await this.c.sessions.insertOne({ ...rest, _id: tokenHash });
  }
  async getSession(tokenHash: string) {
    await this.ready;
    const s = await this.c.sessions.findOne({ _id: tokenHash });
    if (!s) return null;
    const { _id, ...rest } = s;
    return { ...rest, tokenHash: _id };
  }
  async touchSession(tokenHash: string, lastSeenAt: Date) {
    await this.ready;
    await this.c.sessions.updateOne({ _id: tokenHash }, { $set: { lastSeenAt } });
  }
  async deleteSession(tokenHash: string) {
    await this.ready;
    await this.c.sessions.deleteOne({ _id: tokenHash });
  }
  async deleteUserSessions(userId: string, except?: string) {
    await this.ready;
    await this.c.sessions.deleteMany(except ? { userId, _id: { $ne: except } } : { userId });
  }

  async addSubmission(s: SubmissionRow) {
    await this.ready;
    const { id, ...rest } = s;
    await this.c.subs.insertOne({ ...rest, _id: id });
  }
  async latestSubmissions(): Promise<SubmissionRow[]> {
    await this.ready;
    // 단위(sido·ps·sub)별로 가장 최근 제출 하나씩
    const rows = await this.c.subs
      .aggregate<{ doc: SubmissionDoc }>([{ $sort: { submittedAt: -1 } }, { $group: { _id: { sido: "$sido", ps: "$ps", sub: "$sub" }, doc: { $first: "$$ROOT" } } }])
      .toArray();
    return rows.map((r) => toSub(r.doc));
  }
  async lastSubmissionOf(userId: string) {
    await this.ready;
    const r = await this.c.subs.find({ userId }).sort({ submittedAt: -1 }).limit(1).next();
    return r ? toSub(r) : null;
  }

  async addAudit(a: AuditRow) {
    await this.ready;
    const { id, ...rest } = a;
    await this.c.audit.insertOne({ ...rest, _id: id });
  }
  async listAudit(limit: number) {
    await this.ready;
    const rows = await this.c.audit.find().sort({ at: -1 }).limit(limit).toArray();
    return rows.map(({ _id, ...r }) => ({ ...r, id: _id, detail: r.detail ?? {} }));
  }
}

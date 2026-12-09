import { MongoClient, type Db } from "mongodb";

/**
 * 테스트용 MongoDB: MONGODB_TEST_URI(예: Atlas 또는 로컬 mongod)를 쓴다.
 * 테스트마다 psp_test_* 임시 DB를 만들고 끝나면 지운다. 주소가 없으면 MongoDB 테스트는 건너뛴다.
 * 실행 예(PowerShell): $env:MONGODB_TEST_URI="mongodb+srv://..."; npm.cmd test
 */
export const mongoTestUri = process.env.MONGODB_TEST_URI ?? "";

const clients: MongoClient[] = [];
const dbs: Db[] = [];

/** 새 연결 (서버 프로세스 하나 = 연결 하나를 흉내) */
export async function mongoClient(): Promise<MongoClient> {
  const c = new MongoClient(mongoTestUri, { serverSelectionTimeoutMS: 20_000 });
  clients.push(c);
  return c;
}

/** 동기 버전 (저장소 공통 계약 테스트용) — 연결은 첫 요청 때 맺어진다 */
export function freshMongoDbSync(): Db {
  const c = new MongoClient(mongoTestUri, { serverSelectionTimeoutMS: 20_000 });
  clients.push(c);
  const db = c.db(`psp_test_${process.pid}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`);
  dbs.push(db);
  return db;
}

/** 이름이 겹치지 않는 임시 DB */
export async function freshMongoDb(client?: MongoClient, name?: string): Promise<Db> {
  const c = client ?? (await mongoClient());
  const db = c.db(name ?? `psp_test_${process.pid}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`);
  dbs.push(db);
  return db;
}

export async function closeMongo() {
  for (const db of dbs.splice(0)) await db.dropDatabase().catch(() => {});
  await Promise.all(clients.splice(0).map((c) => c.close()));
}

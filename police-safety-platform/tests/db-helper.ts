import os from "node:os";
import path from "node:path";
import { mkdirSync, readFileSync, readdirSync } from "node:fs";
import Database from "better-sqlite3";
import type { PrismaClient } from "@/generated/prisma/client";
import { PrismaRepository, createPrismaClient } from "@/server/repositories/prisma";

const root = path.join(os.tmpdir(), `psp-db-test-${process.pid}-${Date.now()}`);
const migDir = path.resolve(import.meta.dirname, "../prisma/migrations");
const clients: PrismaClient[] = [];

/** 마이그레이션 SQL을 적용한 새 SQLite 파일 */
export function freshDbUrl(): string {
  mkdirSync(root, { recursive: true });
  const file = path.join(root, `${Math.random().toString(36).slice(2)}.db`);
  const db = new Database(file);
  for (const d of readdirSync(migDir, { withFileTypes: true }).filter((x) => x.isDirectory()).map((x) => x.name).sort()) {
    db.exec(readFileSync(path.join(migDir, d, "migration.sql"), "utf8"));
  }
  db.close();
  return "file:" + file.replace(/\\/g, "/");
}

export function makePrismaRepo(url = freshDbUrl()): PrismaRepository {
  const c = createPrismaClient(url);
  clients.push(c);
  return new PrismaRepository(c);
}

export async function closeAll() {
  await Promise.all(clients.splice(0).map((c) => c.$disconnect()));
}

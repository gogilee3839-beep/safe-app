import "server-only";
import { existsSync } from "node:fs";
import path from "node:path";
import type { MongoClient } from "mongodb";
import type { PrismaClient } from "@/generated/prisma/client";
import { MongoAuthStore } from "../auth/mongo-store";
import { PrismaAuthStore } from "../auth/prisma-store";
import type { AuthStore } from "../auth/store";
import { JsonFileRepository } from "./json-file";
import { MongoRepository, createMongoClient } from "./mongo";
import { PrismaRepository, createPrismaClient } from "./prisma";
import type { Repository } from "./types";

let instance: Repository | undefined;
// DB 연결은 프로세스에 하나만 둔다 (개발 서버 핫 리로드 때 연결이 쌓이지 않도록)
const g = globalThis as unknown as { __psPrisma?: PrismaClient; __psMongo?: MongoClient };
const dataDir = () => process.env.DATA_DIR || path.join(process.cwd(), ".data");
const jsonRepo = () => new JsonFileRepository(dataDir());

export type Backend = "mongo" | "prisma" | "json";

/** DATA_BACKEND: mongo | prisma | json(기본) */
export function backend(): Backend {
  const b = process.env.DATA_BACKEND;
  return b === "mongo" || b === "prisma" ? b : "json";
}

const prisma = () => (g.__psPrisma ??= createPrismaClient());
const mongoDb = () => (g.__psMongo ??= createMongoClient()).db(process.env.MONGODB_DB || "psp");

/**
 * MongoDB가 비어 있을 때 옮겨 올 이전 데이터.
 * 이 PC에서 쓰던 SQLite(.data/dev.db)가 있으면 그것을, 없으면 JSON 파일 저장소를 쓴다.
 */
function legacySource(): Repository {
  const sqlite = path.join(dataDir(), "dev.db");
  if (existsSync(sqlite)) return new PrismaRepository(createPrismaClient("file:" + sqlite.replace(/\\/g, "/")));
  return jsonRepo();
}

/**
 * 저장소 선택 (환경 변수)
 * - DATA_BACKEND=mongo  : MongoDB (MONGODB_URI, MONGODB_DB=psp)
 * - DATA_BACKEND=prisma : SQL DB. DATABASE_URL이 없으면 .data/dev.db(SQLite)
 * - 그 밖(기본)          : JSON 파일 저장소 (.data/, DATA_DIR로 위치 변경)
 * 저장소 객체는 모듈마다 새로 만들어, 코드가 바뀌면 바로 반영되게 한다.
 */
export function repo(): Repository {
  if (instance) return instance;
  switch (backend()) {
    case "mongo":
      instance = new MongoRepository(mongoDb(), legacySource());
      break;
    case "prisma":
      // DB가 비어 있으면 기존 JSON 저장소의 데이터를 처음 한 번 옮겨 온다
      instance = new PrismaRepository(prisma(), jsonRepo());
      break;
    default:
      instance = jsonRepo();
  }
  return instance;
}

/** 계정·세션·제출 저장소 (DB 모드에서만). JSON 모드면 null */
export function authStore(): AuthStore | null {
  switch (backend()) {
    case "mongo":
      return new MongoAuthStore(mongoDb());
    case "prisma":
      return new PrismaAuthStore(prisma());
    default:
      return null;
  }
}

export * from "./types";

import "server-only";
import path from "node:path";
import type { PrismaClient } from "@/generated/prisma/client";
import { JsonFileRepository } from "./json-file";
import { PrismaRepository, createPrismaClient } from "./prisma";
import type { Repository } from "./types";

let instance: Repository | undefined;
const g = globalThis as unknown as { __psPrisma?: PrismaClient };
const jsonRepo = () => new JsonFileRepository(process.env.DATA_DIR || path.join(process.cwd(), ".data"));

/**
 * 저장소 선택 (환경 변수)
 * - DATA_BACKEND=prisma : DB 사용. DATABASE_URL이 없으면 .data/dev.db(SQLite)
 * - 그 밖(기본)          : JSON 파일 저장소 (.data/, DATA_DIR로 위치 변경)
 */
export function repo(): Repository {
  if (instance) return instance;
  if (process.env.DATA_BACKEND === "prisma") {
    // DB 연결은 프로세스에 하나만 둔다 (개발 서버 핫 리로드 때 연결이 쌓이지 않도록).
    // 저장소 객체는 모듈마다 새로 만들어, 코드가 바뀌면 바로 반영되게 한다.
    g.__psPrisma ??= createPrismaClient();
    // DB가 비어 있으면 기존 JSON 저장소의 데이터를 처음 한 번 옮겨 온다
    instance = new PrismaRepository(g.__psPrisma, jsonRepo());
  } else {
    instance = jsonRepo();
  }
  return instance;
}

/** DB 모드의 PrismaClient (인증 저장소가 같은 연결을 쓴다). JSON 모드면 null */
export function prismaClient(): PrismaClient | null {
  if (process.env.DATA_BACKEND !== "prisma") return null;
  repo();
  return g.__psPrisma ?? null;
}

export * from "./types";

import "server-only";
import path from "node:path";
import { JsonFileRepository } from "./json-file";
import type { Repository } from "./types";

let instance: Repository | undefined;

/** 저장소. DATA_DIR 환경 변수로 위치를 바꿀 수 있다. DB 연동 단계에서 여기만 교체한다. */
export function repo(): Repository {
  instance ??= new JsonFileRepository(process.env.DATA_DIR || path.join(process.cwd(), ".data"));
  return instance;
}

export * from "./types";

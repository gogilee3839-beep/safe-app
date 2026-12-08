import { defineConfig } from "prisma/config";

// DATABASE_URL이 없으면 프로젝트 안의 SQLite 파일을 쓴다 (.data/dev.db)
export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  datasource: { url: process.env.DATABASE_URL ?? "file:./.data/dev.db" },
});

# CLAUDE.md — 프로젝트 컨텍스트 및 작업 인수인계 안내

이 워크스페이스는 단일 HTML 파일(`경찰 안전문화 학습·진단 플랫폼.html`)을 **Next.js 풀스택 앱(`police-safety-platform/`)**으로 이식하는 프로젝트입니다.

## 작업 시작 전 필수 확인 문서
1. **[docs/진행현황.md](docs/진행현황.md)**: 현재 완료된 항목, 진행 중인 단계, 남은 체크리스트, 최근 작업 로그가 기록되어 있습니다. **작업 시작 전 반드시 읽고, 작업 완료 시 업데이트하세요.**
2. **[docs/설계서.md](docs/설계서.md)**: 전체 아키텍처, 데이터 모델, API 명세, 화면 설계, 개발 단계(P1~P4) 정의서입니다.

## 핵심 규칙
- **앱 루트**: `police-safety-platform/` (Next.js 16 App Router · React 19 · TypeScript · Tailwind CSS v4 · Zustand · Zod · Vitest)
- **도메인 단일화**: 계산·정규화·집계 로직은 순수 TS로 `src/domain/`에 두고 클라이언트와 API가 공유합니다.
- **저장소 추상화**: `src/server/repositories/types.ts`의 `Repository` 인터페이스 뒤에 `MongoRepository`(MongoDB, **기본**), `PrismaRepository`(SQL), `JsonFileRepository`(`.data/`), `MemoryRepository`(테스트용)를 둡니다. 계정 저장소도 `AuthStore` 뒤에 `MongoAuthStore`·`PrismaAuthStore`·`MemoryAuthStore`가 있습니다. `.env`의 `DATA_BACKEND=mongo|prisma|json`으로 선택합니다(MongoDB는 `MONGODB_URI`·`MONGODB_DB`, SQL은 `DATABASE_URL`). 저장소 동작을 바꾸면 `tests/repository.test.ts` 공통 계약 테스트가 모든 구현에서 통과해야 합니다. MongoDB 테스트는 `MONGODB_TEST_URI`를 줄 때만 돕니다.
- **비밀 정보**: `.env`(MongoDB 접속 주소·비밀번호)는 절대 커밋하지 않습니다. 원격 저장소: GitHub `gogilee3839-beep/safe-app`.
- **로그인·권한**: `DATA_BACKEND=mongo|prisma`이고 `AUTH=on`일 때만 켜짐(`authEnabled()`, 기본 꺼짐). **지금은 학과 테스트 기간이라 꺼 둠**(`.env`·`.env.example`·Vercel 모두 `AUTH=on` 없음). 배포: Vercel `https://safe-app-flame.vercel.app`(GitHub `main` 푸시 시 자동 배포, Root Directory `police-safety-platform`, Atlas DB `psp`) — 꺼져 있으면 로그인·최초 설정·계정·제출 API가 모두 닫히고(`authService()`가 403) 담당자 전환 방식으로 동작합니다. 역할·관할 규칙은 `src/domain/auth.ts` 한 곳에만 두고, API는 `requireAuth()`/`requireRole()`로 막습니다. 로그인 모드에서 작업 공간은 `currentProfile()`(계정에 연결된 담당자)로만 고르며, 상급 관서는 원본 입력이 아닌 제출 요약(`Submission.pack`)만 봅니다. 새 API를 만들면 로그인 모드 권한을 꼭 정하고 `tests/auth.test.ts`에 규칙 테스트를 더하세요. 설계: `docs/설계-인증권한.md`
- **DB 스키마 변경**: `prisma/schema.prisma` 수정 → `npm.cmd run db:dev -- --name 이름`으로 마이그레이션 생성. 생성 코드(`src/generated/prisma`)는 Git에 넣지 않습니다(`npm install` 때 자동 생성).
- **버전 관리**: 워크스페이스 루트가 Git 저장소(`main`)입니다. 작업 단위마다 커밋하세요. 줄바꿈은 LF 유지(`core.autocrlf=false`).
- **검증 명령** (`police-safety-platform/` 기준, Windows PowerShell에서는 `npm.cmd` 사용):
  - `npm.cmd test` — Vitest 도메인·저장소 테스트
  - `npm.cmd run typecheck` — `next typegen && tsc --noEmit`
  - `npm.cmd run build` — 프로덕션 빌드 검증

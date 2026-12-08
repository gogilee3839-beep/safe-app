# CLAUDE.md — 프로젝트 컨텍스트 및 작업 인수인계 안내

이 워크스페이스는 단일 HTML 파일(`경찰 안전문화 학습·진단 플랫폼.html`)을 **Next.js 풀스택 앱(`police-safety-platform/`)**으로 이식하는 프로젝트입니다.

## 작업 시작 전 필수 확인 문서
1. **[docs/진행현황.md](docs/진행현황.md)**: 현재 완료된 항목, 진행 중인 단계, 남은 체크리스트, 최근 작업 로그가 기록되어 있습니다. **작업 시작 전 반드시 읽고, 작업 완료 시 업데이트하세요.**
2. **[docs/설계서.md](docs/설계서.md)**: 전체 아키텍처, 데이터 모델, API 명세, 화면 설계, 개발 단계(P1~P4) 정의서입니다.

## 핵심 규칙
- **앱 루트**: `police-safety-platform/` (Next.js 16 App Router · React 19 · TypeScript · Tailwind CSS v4 · Zustand · Zod · Vitest)
- **도메인 단일화**: 계산·정규화·집계 로직은 순수 TS로 `src/domain/`에 두고 클라이언트와 API가 공유합니다.
- **저장소 추상화**: DB 미연동 단계이므로 `src/server/repositories/types.ts`의 `Repository` 인터페이스 뒤에 `JsonFileRepository`(`.data/`)와 `MemoryRepository`(테스트용)를 둡니다.
- **검증 명령** (`police-safety-platform/` 기준, Windows PowerShell에서는 `npm.cmd` 사용):
  - `npm.cmd test` — Vitest 도메인·저장소 테스트
  - `npm.cmd run typecheck` — `next typegen && tsc --noEmit`
  - `npm.cmd run build` — 프로덕션 빌드 검증

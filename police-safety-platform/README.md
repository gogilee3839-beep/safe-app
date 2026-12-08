# 경찰 안전문화 학습·진단 플랫폼 (Next.js)

원본 단일 HTML(`../경찰 안전문화 학습·진단 플랫폼.html`)을 Next.js 풀스택 앱으로 옮기는 프로젝트입니다.
설계는 [`../docs/설계서.md`](../docs/설계서.md)를 따릅니다.

## 실행

```powershell
npm.cmd install        # 설치 (끝나면 Prisma 클라이언트를 자동 생성)
copy .env.example .env # 처음 한 번: 환경 변수 파일 만들기
npm.cmd run db:migrate # 처음 한 번: DB 테이블 만들기 (.data/dev.db)
npm.cmd run dev        # http://localhost:3000
npm.cmd test           # 도메인 계산·저장소·DB 테스트 (Vitest)
npm.cmd run lint       # ESLint
npm.cmd run typecheck  # Prisma generate + Next route typegen + TypeScript
npm.cmd run build      # 프로덕션 빌드
```

> Windows PowerShell에서 스크립트 실행 정책으로 `npm`이 차단되면 `npm.cmd`를 사용하세요.

## 저장소(DB) 연동

저장 위치는 `.env`의 `DATA_BACKEND`로 고릅니다. 화면·API 코드는 그대로이고 `src/server/repositories/`의 구현만 바뀝니다.

| `DATA_BACKEND` | 저장 위치 | 용도 |
|---|---|---|
| `prisma` | DB (`DATABASE_URL`, 비우면 `.data/dev.db` SQLite 파일) | 기본·권장 |
| `json` (또는 비움) | `.data/` JSON 파일 (`DATA_DIR`로 위치 변경) | DB 연동 전 방식 |

- **처음 DB로 바꿀 때**: DB가 비어 있으면 첫 요청 때 기존 `.data/` JSON 데이터(담당자·장·신호등·보고서·취합·관서 목록)를 **담당자 id·버전 그대로** 한 번 옮겨 옵니다. JSON 파일은 지우지 않으니, 확인 뒤 필요 없으면 직접 정리하세요.
- **동시 저장**: 장·신호등·보고서는 `version = 기대값` 조건 갱신으로 저장해, 다른 창이나 다른 서버가 먼저 저장했으면 409로 알려 줍니다.
- **스키마 변경**: `prisma/schema.prisma`를 고친 뒤 `npm.cmd run db:dev -- --name 변경이름` → `prisma/migrations/`에 마이그레이션이 생깁니다.
- **DB 내용 보기**: `npm.cmd run db:studio`

### 운영 PostgreSQL로 옮기기

1. `prisma/schema.prisma`의 `provider = "sqlite"`를 `"postgresql"`로 바꿉니다.
2. `prisma/migrations/` 폴더를 지우고 PostgreSQL을 대상으로 `npm.cmd run db:dev -- --name init`을 실행해 PostgreSQL용 마이그레이션을 새로 만듭니다(SQLite용 SQL은 그대로 쓸 수 없습니다).
3. `.env`의 `DATABASE_URL`을 `postgresql://사용자:비밀번호@호스트:5432/DB이름` 형태로 지정합니다. 주소가 `postgres`로 시작하면 앱이 PostgreSQL 드라이버(`@prisma/adapter-pg`)를 자동으로 씁니다.
4. 운영 서버에서는 `npm.cmd run db:migrate`로 테이블을 만듭니다.
5. 기존 SQLite 데이터는 화면의 **종합·저장 → 백업**으로 내보낸 뒤 새 서버에서 불러오세요.

> 기관 데이터가 외부 클라우드 DB에 저장되면 보안 규정 확인이 필요합니다.

## 로그인·권한

`DATA_BACKEND=prisma`이면 로그인이 켜집니다(`AUTH=off`로 끌 수 있음, JSON 저장소·단일 HTML판은 로그인 없음). 설계: [`../docs/설계-인증권한.md`](../docs/설계-인증권한.md)

1. **처음 한 번**: 계정이 하나도 없으면 `/setup`으로 안내됩니다. 여기서 시스템 관리자 계정을 만들면, 지금까지 쓰던 첫 담당자의 입력과 소속이 이 계정으로 이어집니다.
2. **계정 만들기**: 관리자가 `계정 관리`(`/admin`)에서 만듭니다. 처음 비밀번호는 자동으로 만들어져 한 번만 보이며, 본인이 첫 로그인 때 바꿉니다. 가입 화면은 없습니다.
3. **역할**

| 역할 | 볼 수 있는 범위 | 만들 수 있는 계정 |
|---|---|---|
| 관서 담당자 | 자기 작업 공간만 | — |
| 경찰서 관리자 | 관할 지구대·파출소·본서의 **제출 요약** | 관서 담당자 |
| 시도청 관리자 | 관할 경찰서 전체의 제출 요약 | 담당자·경찰서 관리자 |
| 본청 관리자 | 전국 제출 요약, 감사 로그 | 시스템 관리자 외 전부 |
| 시스템 관리자 | 전국, 감사 로그, 관서 목록 CSV | 전부 |

- 상급 관서는 장별 입력 원본을 보지 않고, 각 관서가 **취합·비교 → 상급 관서에 제출**로 보낸 요약만 봅니다. 소속은 계정에 고정되어 작업 공간에서 바꿀 수 없습니다.
- 세션: 미사용 12시간(교대 근무 기준)·최대 14일. 비밀번호 5번 틀리면 15분 잠금(관리자가 바로 풀 수 있음). 비밀번호는 scrypt로 저장하고, 세션 쿠키는 httpOnly·SameSite=Lax, 운영(`NODE_ENV=production`)에서는 Secure입니다. HTTPS 없이 내부망 HTTP로 운영해야 하면 `COOKIE_SECURE=off`.
- 다른 사이트에서 보낸 쓰기 요청은 `src/proxy.ts`가 막습니다(Origin·Sec-Fetch-Site 검사).
- 로그인·계정 변경·제출은 감사 로그(`/admin` → 감사 로그)에 남습니다. 비밀번호는 기록하지 않습니다.

## 구조

| 위치 | 내용 |
|---|---|
| `src/domain/` | 순수 계산 로직 (화면·API 공용). 장별 모듈 `chapters/chNN.ts`, 신호등(`signal.ts`), 취합(`aggregate.ts`), 백업·원본 호환(`backup.ts`), 보고서(`report.ts`), 관서 CSV(`org.ts`) |
| `src/content/` | 원본에서 추출한 정적 데이터(학습·설명서·조직 목록·프롬프트 초기값 등). `npm.cmd run extract-content`로 다시 추출 |
| `src/server/` | 저장소 인터페이스와 Prisma(DB)·JSON 파일·메모리 구현, 서비스, API 공통 처리, 로그인·권한(`auth/`) |
| `src/domain/auth.ts` | 역할·관할 규칙(`canViewUnit`·`canManageUser`), 입력 검증, 세션·잠금 기준값 |
| `prisma/` | DB 스키마(`schema.prisma`)와 마이그레이션. 생성 코드는 `src/generated/prisma`(Git 제외) |
| `src/app/api/` | Route Handlers (담당자·세션·작업 공간·장·콘텐츠·신호등·취합·백업·보고서·관서 CSV·종합) |
| `src/components/` | UI 부품, 사이드바 레이아웃·충돌 배너·최초 이용 안내, 차트, 장별 도구·통합 화면 |
| `src/hooks/useChapter.ts` | 장 입력 불러오기 + 0.5초 디바운스 자동 저장, 오프라인 대기·온라인 복구, 버전 충돌 선택(새로고침/덮어쓰기) |

## 진행 상황

> 상세 체크리스트와 작업 로그는 [`../docs/진행현황.md`](../docs/진행현황.md)를 참고하세요.

- [x] P1 기반: 레이아웃·담당자·기관 정보·기준값 설정·API·저장소
- [x] P2a 대표 장: 1·5·9·10장 도구, 16개 장 학습·사용법 탭, 대시보드, 종합 결과
- [x] P2b 나머지 12개 장 도구 (1~16장 전체)
- [x] P3 안전 신호등, 취합·비교, 백업·불러오기(원본 HTML 백업 호환), 프롬프트 보고서, 조직 목록 CSV 갱신, 대시보드 연동
- [x] P4 마무리: 버전 충돌 새로고침/덮어쓰기 선택 UX, 오프라인 자동 복구, 최초 이용 안내 1회 배너, 반응형·접근성 보강, 전체 빌드 검증
- [x] DB 연동(Prisma: 개발 SQLite / 운영 PostgreSQL)
- [x] 로그인·권한: 관리자 발급 계정, 역할별 관할, 상급 관서 제출·관할 제출 현황, 감사 로그

## 새 장 추가 방법

1. `src/domain/chapters/chNN.ts`에 `ChapterModule`(defaults·normalize·toText·progress·sample) 작성
2. `registry.ts`에 등록 → 서버 저장·진행률·종합 결과에 자동 반영
3. `src/components/chapter/tools/ToolNN.tsx` 작성 후 `ChapterView.tsx`의 `TOOLS`에 등록
4. `tests/domain.test.ts`에 계산 테스트 추가

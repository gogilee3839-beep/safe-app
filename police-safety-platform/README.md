# 경찰 안전문화 학습·진단 플랫폼 (Next.js)

원본 단일 HTML(`../경찰 안전문화 학습·진단 플랫폼.html`)을 Next.js 풀스택 앱으로 옮기는 프로젝트입니다.
설계는 [`../docs/설계서.md`](../docs/설계서.md)를 따릅니다.

## 실행

```powershell
npm install
npm.cmd run dev        # http://localhost:3000
npm.cmd test           # 도메인 계산·저장소 테스트 (Vitest)
npm.cmd run lint       # ESLint
npm.cmd run typecheck  # Next route typegen + TypeScript
npm.cmd run build      # 프로덕션 빌드
```

> Windows PowerShell에서 스크립트 실행 정책으로 `npm`이 차단되면 `npm.cmd`를 사용하세요.

입력값은 DB 대신 **서버의 JSON 파일**(`.data/`)에 담당자별로 저장됩니다. 위치는 `DATA_DIR` 환경 변수로 바꿀 수 있습니다.
단일 서버(로컬·사내 서버) 기준이며, 서버리스 배포에서는 DB 연동이 필요합니다.

## 구조

| 위치 | 내용 |
|---|---|
| `src/domain/` | 순수 계산 로직 (화면·API 공용). 장별 모듈 `chapters/chNN.ts`, 신호등(`signal.ts`), 취합(`aggregate.ts`), 백업·원본 호환(`backup.ts`), 보고서(`report.ts`), 관서 CSV(`org.ts`) |
| `src/content/` | 원본에서 추출한 정적 데이터(학습·설명서·조직 목록·프롬프트 초기값 등). `npm.cmd run extract-content`로 다시 추출 |
| `src/server/` | 저장소 인터페이스와 JSON 파일·메모리 구현, 서비스, API 공통 처리 |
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

## 새 장 추가 방법

1. `src/domain/chapters/chNN.ts`에 `ChapterModule`(defaults·normalize·toText·progress·sample) 작성
2. `registry.ts`에 등록 → 서버 저장·진행률·종합 결과에 자동 반영
3. `src/components/chapter/tools/ToolNN.tsx` 작성 후 `ChapterView.tsx`의 `TOOLS`에 등록
4. `tests/domain.test.ts`에 계산 테스트 추가

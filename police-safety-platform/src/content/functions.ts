/*
 * 「경찰청과 그 소속기관 직제」(대통령령) 제4조·제4조의2·제5조·제16조에 규정된
 * 경찰청 본청 하부조직(차장 2관 6국 · 국가수사본부 1조정관 3국 · 청장 직속 보좌기관) 기준 분류 (12개 법정 관·국)
 * - 기존 37개 업무 ID(ls1~3, lp1~4, sit1~3, wy1~3, tr1~3, gd1~3, ct1~3, iv1~3, cs1~3, in1~2, ad1~4, au1~3)는
 *   원본 HTML 백업·취합 패킷 호환을 위해 그대로 유지하고, 법정 국·관 편제에 맞춰 9개 업무를 추가(총 46개)
 */

export type SignalFuncId = "cp" | "lt" | "gd" | "in" | "fp" | "ic" | "iv" | "cr" | "ns" | "sp" | "ad" | "au";

export type FmapTask = [id: string, name: string, chapters: number[]];
export type FmapFunc = [id: SignalFuncId, name: string, tasks: FmapTask[]];

export const FUNCTION_BASIS_NOTE =
  "「경찰청과 그 소속기관 직제」(대통령령) 제4조·제4조의2·제5조·제16조에 규정된 경찰청 본청 하부조직(차장 2관 6국 · 국가수사본부 1조정관 3국 · 청장 직속 보좌기관) 기준 분류입니다. 관서 실정에 맞게 하위 업무를 추가·삭제하세요.";

export const SAFETY_FUNCTIONS: FmapFunc[] = [
  [
    "cp",
    "범죄예방대응국",
    [
      ["ls1", "범죄예방·지역 순찰 계획", [10, 6]],
      ["ls2", "기동순찰·다중밀집 지역 안전 예방", [12, 13]],
      ["lp1", "도보·차량 순찰", [9, 12, 11]],
      ["lp2", "112 신고 출동·현장 조치", [9, 10, 12]],
      ["lp3", "교대 근무 인수인계", [11, 3]],
      ["lp4", "장비 점검(보호장구·순찰차)", [11, 10]],
      ["sit1", "112 신고 접수·지령", [3, 11]],
      ["sit2", "상황 보고·전파", [3, 6]],
      ["sit3", "상황실 근무자 피로·스트레스 관리", [7, 10]],
    ],
  ],
  [
    "lt",
    "생활안전교통국",
    [
      ["ls3", "자치경찰·주민 협력 공동체 치안", [3, 8]],
      ["wy1", "가정폭력·스토킹 현장 대응", [9, 10, 12]],
      ["wy2", "실종·아동·여성 수색 및 보호", [12, 13]],
      ["wy3", "학교전담·청소년 현장 활동 안전", [11, 3]],
      ["tr1", "도로 단속·검문", [9, 12]],
      ["tr2", "교통사고 현장 처리", [9, 10, 12]],
      ["tr3", "행사·혼잡 교통 관리", [10, 6]],
    ],
  ],
  [
    "gd",
    "경비국",
    [
      ["gd1", "집회·시위 관리", [10, 12, 7]],
      ["gd2", "경호·경비 근무", [9, 12]],
      ["gd3", "재난 현장 통제 지원", [10, 3, 6]],
      ["ct1", "주요 시설 대테러·합동 점검", [14, 10]],
      ["ct2", "유관기관 위기관리 합동훈련", [13, 3, 8]],
      ["ct3", "위기 상황 매뉴얼·항공·연락 체계", [15, 3]],
    ],
  ],
  [
    "in",
    "치안정보국",
    [
      ["in1", "치안정보 수집·공유 체계", [3, 15]],
      ["in2", "보안 문서·정보 자료 관리", [15, 16]],
    ],
  ],
  [
    "fp",
    "미래치안정책국",
    [
      ["fp1", "치안 AI·정보화 시스템 운영 안전", [10, 15]],
      ["fp2", "경찰 장비·신기술 도입 전 안전 검증", [6, 12]],
      ["cs3", "디지털·전산 장비 안전 관리", [15, 11]],
    ],
  ],
  [
    "ic",
    "국제치안협력국",
    [
      ["ic1", "국제공조·외사 현장 및 파견 경찰관 안전", [10, 15]],
      ["ic2", "국제 행사·외국인 치안 협력 안전", [3, 10]],
    ],
  ],
  [
    "iv",
    "국가수사본부 수사국",
    [
      ["iv2", "경제·반부패·중대범죄 압수수색·체포 안전", [12, 13]],
      ["iv3", "야간·장시간 수사 근무·피로 관리", [7, 10]],
      ["iv4", "사이버수사·디지털포렌식 현장 안전", [10, 15]],
    ],
  ],
  [
    "cr",
    "국가수사본부 형사국",
    [
      ["iv1", "강력·마약 피의자 검거·호송", [9, 12]],
      ["cs1", "과학수사 현장 감식·유해물질 위험 관리", [10, 12]],
      ["cs2", "변사·참사 현장 심리 보호", [7, 10]],
    ],
  ],
  [
    "ns",
    "국가수사본부 안보수사국",
    [
      ["ns1", "안보수사 현장 보안·압수수색 안전", [12, 15]],
      ["ns2", "안보 사건 장시간 수사·보안 자료 관리", [7, 15]],
    ],
  ],
  [
    "sp",
    "국가수사본부 수사기획조정관",
    [
      ["sp1", "수사 기획·심사 및 수사관 안전·인권 기준", [5, 6, 14]],
      ["sp2", "수사 교육·매뉴얼 개선 환류", [13, 15]],
    ],
  ],
  [
    "ad",
    "경무인사기획관·기획조정관",
    [
      ["ad1", "보건안전·복지·예산 계획", [4, 5]],
      ["ad2", "직장교육·의무교육 운영", [13]],
      ["ad3", "안전 관련 위원회·협의체", [8, 7]],
      ["ad4", "안전관리체계 자체 평가·안전 브랜드", [1, 5, 6, 14]],
    ],
  ],
  [
    "au",
    "인권감사관·대변인",
    [
      ["au1", "감찰·민원 응대 안전", [7, 10]],
      ["au2", "인권·피해자 보호 절차 점검", [8, 14]],
      ["au3", "동료 보호·대외 안전 소통·인식 개선", [1, 2, 7, 16]],
    ],
  ],
];

export const SAFETY_FUNCTION_NAMES: string[] = SAFETY_FUNCTIONS.map((f) => f[1]);

export const LEGACY_FN_ALIAS: Record<string, string> = {
  생활안전: "범죄예방대응국",
  "범죄예방·생활안전": "범죄예방대응국",
  "지역경찰(지구대·파출소)": "범죄예방대응국",
  "112치안종합상황실": "범죄예방대응국",
  "여성·청소년": "생활안전교통국",
  교통: "생활안전교통국",
  경비: "경비국",
  "경비·기동대": "경비국",
  "대테러·위기관리": "경비국",
  "정보·안보": "치안정보국",
  "치안정보·안보": "치안정보국",
  "수사·형사": "국가수사본부 수사국",
  "과학수사·사이버": "국가수사본부 형사국",
  "경무·교육": "경무인사기획관·기획조정관",
  "경무·교육·장비": "경무인사기획관·기획조정관",
  "청문감사·인권": "인권감사관·대변인",
};

export const LEGACY_FUNC_ID_ALIAS: Record<string, SignalFuncId> = {
  ls: "cp",
  lp: "cp",
  sit: "cp",
  wy: "lt",
  tr: "lt",
  ct: "gd",
  cs: "cr",
};

const NAME_TO_ID = new Map<string, SignalFuncId>(SAFETY_FUNCTIONS.map((f) => [f[1], f[0]]));
const ID_TO_NAME = new Map<string, string>(SAFETY_FUNCTIONS.map((f) => [f[0], f[1]]));

export function normalizeFuncId(id: string): SignalFuncId | null {
  const t = id.trim();
  if (!t) return null;
  if (ID_TO_NAME.has(t)) return t as SignalFuncId;
  return LEGACY_FUNC_ID_ALIAS[t] ?? null;
}

export function normalizeFunctionName(name: string): string {
  const t = name.trim();
  if (!t) return "";
  return LEGACY_FN_ALIAS[t] ?? t;
}

export function functionIdByName(name: string): SignalFuncId | null {
  const norm = normalizeFunctionName(name);
  return NAME_TO_ID.get(norm) ?? null;
}

export function functionNameById(id: string): string {
  const norm = normalizeFuncId(id);
  return norm ? (ID_TO_NAME.get(norm) ?? "") : "";
}

export function normalizeFunctionList(fns: string[] | undefined, fallbackFn?: string): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  const push = (raw: string) => {
    const n = normalizeFunctionName(raw);
    if (!n || n === "기타" || !NAME_TO_ID.has(n) || seen.has(n)) return;
    seen.add(n);
    out.push(n);
  };
  if (Array.isArray(fns)) for (const x of fns) push(x);
  if (!out.length && fallbackFn) push(fallbackFn);
  return out;
}

/** 담당 안전 기능(복수 또는 단일 fn)에서 유효한 SignalFuncId 목록을 추출한다 */
export function resolveAssignedFuncIds(meta?: { fn?: string; fns?: string[] } | null): SignalFuncId[] {
  if (!meta) return [];
  const names = normalizeFunctionList(meta.fns, meta.fn);
  return names.map((n) => NAME_TO_ID.get(n)!).filter(Boolean);
}

/** 선택된 기능들에 연결된 도움 도구 장 번호를 빈도순(상위 limit개)으로 반환한다 */
export function recommendedChaptersForFuncs(funcIds: SignalFuncId[], limit = 4): number[] {
  if (!funcIds.length) return [];
  const set = new Set<SignalFuncId>(funcIds);
  const freq = new Map<number, number>();
  for (const [id, , tasks] of SAFETY_FUNCTIONS) {
    if (!set.has(id)) continue;
    for (const [, , chapters] of tasks) {
      for (const ch of chapters) freq.set(ch, (freq.get(ch) ?? 0) + 1);
    }
  }
  return [...freq.entries()]
    .sort((a, b) => b[1] - a[1] || a[0] - b[0])
    .slice(0, limit)
    .map(([ch]) => ch);
}

/** 선택된 관·국에 연계된 모든 핵심 장 번호를 오름차순으로 반환한다 */
export function assignedChapterSetForFuncs(funcIds: SignalFuncId[]): number[] {
  if (!funcIds.length) return [];
  const set = new Set<SignalFuncId>(funcIds);
  const chapters = new Set<number>();
  for (const [id, , tasks] of SAFETY_FUNCTIONS) {
    if (!set.has(id)) continue;
    for (const [, , chs] of tasks) for (const ch of chs) chapters.add(ch);
  }
  return [...chapters].sort((a, b) => a - b);
}

export interface ProfileRolePreset {
  id: string;
  label: string;
  funcIds: SignalFuncId[];
}

/** 실명 대신 보직·역할 중심으로 담당자를 빠르게 추가하기 위한 프리셋 */
export const PROFILE_ROLE_PRESETS: ProfileRolePreset[] = [
  { id: "chief", label: "관서 안전총괄", funcIds: SAFETY_FUNCTIONS.map((f) => f[0]) },
  { id: "cp", label: "범죄예방·지역경찰 담당", funcIds: ["cp"] },
  { id: "lt", label: "생활안전·여청·교통 담당", funcIds: ["lt"] },
  { id: "gd", label: "경비·위기관리 담당", funcIds: ["gd"] },
  { id: "iv", label: "수사·형사 담당", funcIds: ["iv", "cr"] },
  { id: "ad", label: "경무·기획·교육 담당", funcIds: ["ad"] },
  { id: "au", label: "청문감사·인권 담당", funcIds: ["au"] },
];

export function rolePresetFnNames(preset: ProfileRolePreset): string[] {
  return preset.funcIds.map((id) => functionNameById(id)).filter(Boolean);
}

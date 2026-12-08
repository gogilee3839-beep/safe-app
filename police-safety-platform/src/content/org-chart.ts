/*
 * 경찰청(본청) 및 18개 시·도경찰청 공식 조직구성도 + 경찰서·지구대/파출소 표준 편제
 * 기준: 경찰청 누리집 조직안내(https://www.police.go.kr/www/agency/orginfo/orginfo01.jsp)
 *       및 「경찰청과 그 소속기관 직제」·동법 시행규칙
 */
import type { SignalFuncId } from "./functions";

export type { SignalFuncId };

export interface OrgUnit {
  name: string;
  /** 부서 내 하위 과·담당관·대 */
  divisions?: string[];
  /** 보좌관·심의관·계급 등 부가 설명 */
  note?: string;
  /** 연관된 업무별 안전 신호등 기능 ID (12개 직제 기반 분류) */
  funcs?: SignalFuncId[];
}

export interface OrgPillar {
  id: string;
  title: string;
  rank?: string;
  /** 직속 담당관·대응단 등 */
  direct?: OrgUnit[];
  /** 산하 관·국·부·단 */
  units: OrgUnit[];
}

export interface NpaOrgChart {
  name: string;
  head: string;
  headRank: string;
  sourceUrl: string;
  sourceNote: string;
  staff: OrgUnit[];
  pillars: OrgPillar[];
  affiliated: { name: string; kind: string; location: string; funcs: SignalFuncId[] }[];
}

export interface SidoOrgChart {
  /** SIDO.json 키 (예: "서울", "경기남부") */
  code: string;
  /** 공식 정식 명칭 (예: "서울특별시경찰청") */
  officialName: string;
  headRank: string;
  /** 조직 편제 유형 요약 */
  structureLabel: string;
  /** 청장 직속 보좌기관(홍보·청문감사인권·112상황실 등) */
  staff: OrgUnit[];
  /** 차장/부/단 계층 (서울: 3차장제, 대형·표준청: 3~5부 체제, 제주·세종: 직속 과 체제) */
  pillars: OrgPillar[];
  /** 직할대·특이 조직 안내 */
  directUnits?: string[];
  note?: string;
}

/** 경찰청(본청) 공식 조직구성도 */
export const NPA_ORG_CHART: NpaOrgChart = {
  name: "경찰청(본청)",
  head: "경찰청장",
  headRank: "치안총감",
  sourceUrl: "https://www.police.go.kr/www/agency/orginfo/orginfo01.jsp",
  sourceNote: "경찰청 공식 조직구성도 및 「경찰청과 그 소속기관 직제」 시행규칙 기준",
  staff: [
    {
      name: "대변인",
      divisions: ["홍보담당관"],
      funcs: ["au"],
    },
    {
      name: "인권감사관",
      divisions: ["감사담당관", "감찰담당관", "인권보호담당관", "피해자보호담당관"],
      funcs: ["au"],
    },
  ],
  pillars: [
    {
      id: "deputy",
      title: "경찰청 차장",
      rank: "치안정감",
      units: [
        {
          name: "기획조정관",
          divisions: ["혁신기획조정담당관", "재정담당관", "규제개혁법무담당관", "정책지원담당관"],
          funcs: ["ad"],
        },
        {
          name: "경무인사기획관",
          divisions: ["경무담당관", "인사담당관", "교육정책담당관", "복지정책담당관", "양성평등정책담당관"],
          funcs: ["ad"],
        },
        {
          name: "미래치안정책국",
          divisions: ["치안인공지능정책과", "치안인공지능기반과", "장비운영과", "치안인공지능서비스팀"],
          funcs: ["fp"],
        },
        {
          name: "범죄예방대응국",
          note: "치안상황관리관 포함",
          divisions: ["범죄예방정책과", "지역경찰운영과", "지역경찰역량강화과", "치안상황과"],
          funcs: ["cp"],
        },
        {
          name: "생활안전교통국",
          divisions: ["자치경찰과", "여성안전기획과", "청소년보호과", "교통기획과", "교통안전과"],
          funcs: ["lt"],
        },
        {
          name: "치안정보국",
          note: "치안정보심의관 포함",
          divisions: ["치안정보외사과", "치안정보상황과", "치안정보분석과", "치안정보협력과"],
          funcs: ["in"],
        },
        {
          name: "경비국",
          divisions: ["경비과", "대테러위기관리과", "경호과", "항공과"],
          funcs: ["gd"],
        },
        {
          name: "국제치안협력국",
          divisions: ["국제협력과", "국제공조1과", "국제공조2과"],
          funcs: ["ic"],
        },
      ],
    },
    {
      id: "noi",
      title: "국가수사본부",
      rank: "국가수사본부장 · 치안정감",
      direct: [
        { name: "수사인권담당관", funcs: ["iv", "au"] },
        { name: "전기통신금융사기통합대응단", funcs: ["iv", "fp"] },
      ],
      units: [
        {
          name: "수사기획조정관",
          divisions: ["수사기획담당관", "수사심사정책담당관"],
          funcs: ["sp"],
        },
        {
          name: "수사국",
          note: "사이버수사심의관 포함",
          divisions: ["경제범죄수사과", "반부패·공공범죄수사과", "중대범죄수사과", "사이버범죄수사과", "사이버테러대응과", "디지털포렌식센터"],
          funcs: ["iv"],
        },
        {
          name: "형사국",
          note: "과학수사심의관 포함",
          divisions: ["강력범죄수사과", "마약조직범죄수사과", "여성청소년범죄수사과", "과학수사기획과", "과학수사분석과"],
          funcs: ["cr"],
        },
        {
          name: "안보수사국",
          note: "안보수사심의관 포함",
          divisions: ["안보기획관리과", "안보수사지휘과", "안보수사1과", "안보수사2과"],
          funcs: ["ns"],
        },
      ],
    },
  ],
  affiliated: [
    { name: "경찰대학", kind: "교육기관", location: "충남 아산", funcs: ["ad"] },
    { name: "경찰인재개발원", kind: "교육기관", location: "충남 아산", funcs: ["ad"] },
    { name: "중앙경찰학교", kind: "교육기관", location: "충북 충주", funcs: ["ad"] },
    { name: "경찰수사연수원", kind: "교육기관", location: "충남 아산", funcs: ["ad", "sp"] },
    { name: "경찰병원", kind: "책임운영기관", location: "서울 송파", funcs: ["ad"] },
  ],
};

/* ── 18개 시·도경찰청 직제별 조직구성도 생성 헬퍼 ── */

const COMMON_STAFF: OrgUnit[] = [
  { name: "홍보담당관", funcs: ["au"] },
  { name: "청문감사인권담당관", funcs: ["au"] },
  { name: "112치안종합상황실", funcs: ["cp"] },
];

function standard3DeptChart(
  code: string,
  officialName: string,
  opts?: {
    headRank?: string;
    hasCyber?: boolean;
    hasAntiCorruption?: boolean;
    directUnits?: string[];
    note?: string;
  },
): SidoOrgChart {
  const investigationUnits: OrgUnit[] = [
    { name: "수사과", funcs: ["iv"] },
    ...(opts?.hasCyber ? [{ name: "사이버수사과", funcs: ["iv"] as SignalFuncId[] }] : []),
    { name: "형사과", funcs: ["cr"] },
    ...(opts?.hasAntiCorruption ? [{ name: "반부패·경제범죄수사대", funcs: ["iv"] as SignalFuncId[] }] : []),
    { name: "형사기동대", funcs: ["cr"] },
    { name: "과학수사과", funcs: ["cr"] },
    { name: "안보수사과", funcs: ["ns"] },
  ];

  return {
    code,
    officialName,
    headRank: opts?.headRank ?? "치안감",
    structureLabel: "3부 표준 체제 (공공안전부 · 수사부 · 생활안전부)",
    staff: COMMON_STAFF,
    pillars: [
      {
        id: "public-safety",
        title: "공공안전부",
        rank: "경무관",
        units: [
          { name: "경무기획정보화장비과", funcs: ["ad", "fp"] },
          { name: "경비과", funcs: ["gd"] },
          { name: "치안정보과", funcs: ["in"] },
        ],
      },
      {
        id: "investigation",
        title: "수사부",
        rank: "경무관",
        units: investigationUnits,
      },
      {
        id: "life-safety",
        title: "생활안전부",
        rank: "경무관 · 자치경찰사무",
        units: [
          { name: "범죄예방대응과", divisions: ["기동순찰대"], funcs: ["cp"] },
          { name: "여성청소년과", funcs: ["lt"] },
          { name: "교통과", funcs: ["lt"] },
        ],
      },
    ],
    directUnits: opts?.directUnits ?? ["경찰관기동대"],
    note: opts?.note,
  };
}

function metroLargeChart(
  code: string,
  officialName: string,
  opts: { headRank: string; extraPublic?: OrgUnit[]; extraInv?: OrgUnit[]; directUnits: string[]; note?: string },
): SidoOrgChart {
  return {
    code,
    officialName,
    headRank: opts.headRank,
    structureLabel: "대규모 3부·광역수사 체제",
    staff: COMMON_STAFF,
    pillars: [
      {
        id: "public-safety",
        title: "공공안전부",
        rank: "경무관",
        units: [
          { name: "경무기획과", funcs: ["ad"] },
          { name: "정보화장비과", funcs: ["fp"] },
          { name: "경비과", funcs: ["gd"] },
          { name: "치안정보과", funcs: ["in"] },
          ...(opts.extraPublic ?? []),
        ],
      },
      {
        id: "investigation",
        title: "수사부",
        rank: "경무관",
        units: [
          { name: "수사과", funcs: ["iv"] },
          { name: "형사과", funcs: ["cr"] },
          { name: "사이버수사과", funcs: ["iv"] },
          { name: "과학수사과", funcs: ["cr"] },
          { name: "반부패·경제범죄수사대", funcs: ["iv"] },
          { name: "형사기동대", funcs: ["cr"] },
          { name: "안보수사과", funcs: ["ns"] },
          ...(opts.extraInv ?? []),
        ],
      },
      {
        id: "life-safety",
        title: "생활안전부",
        rank: "경무관 · 자치경찰사무",
        units: [
          { name: "범죄예방대응과", divisions: ["기동순찰대"], funcs: ["cp"] },
          { name: "여성청소년과", funcs: ["lt"] },
          { name: "교통과", funcs: ["lt"] },
        ],
      },
    ],
    directUnits: opts.directUnits,
    note: opts.note,
  };
}

/** 18개 시·도경찰청 공식 직제 기반 조직구성도 */
export const SIDO_ORG_CHARTS: SidoOrgChart[] = [
  // 1. 서울특별시경찰청 — 유일한 3차장(복수차장) 체제
  {
    code: "서울",
    officialName: "서울특별시경찰청",
    headRank: "치안정감",
    structureLabel: "복수차장(3차장) · 8부·단 체제",
    staff: COMMON_STAFF,
    pillars: [
      {
        id: "seoul-public",
        title: "공공안전차장",
        rank: "치안감",
        units: [
          { name: "경무부", divisions: ["경무기획과", "인사교육과", "정보화장비과"], funcs: ["ad", "fp"] },
          { name: "경비부", divisions: ["경비과", "위기관리경호과"], funcs: ["gd"] },
          { name: "치안정보부", divisions: ["치안정보상황과", "치안정보분석과", "치안정보외사과"], funcs: ["in", "ic"] },
        ],
      },
      {
        id: "seoul-inv",
        title: "수사차장",
        rank: "치안감",
        units: [
          { name: "수사부", divisions: ["수사과", "형사과", "사이버수사과", "과학수사과"], funcs: ["iv", "cr"] },
          {
            name: "광역수사단",
            divisions: ["반부패수사대", "공공범죄수사대", "금융범죄수사대", "형사기동대", "마약범죄수사대"],
            funcs: ["iv", "cr"],
          },
          { name: "안보수사부", divisions: ["안보수사지원과", "안보수사1과", "안보수사2과"], funcs: ["ns"] },
        ],
      },
      {
        id: "seoul-life",
        title: "생활안전차장",
        rank: "치안감 · 자치경찰사무",
        units: [
          { name: "범죄예방대응부", divisions: ["범죄예방대응과", "기동순찰대", "지하철경찰대"], funcs: ["cp"] },
          { name: "생활안전교통부", divisions: ["생활안전과", "여성안전과", "청소년보호과", "교통관리과", "교통안전과"], funcs: ["lt"] },
        ],
      },
    ],
    directUnits: ["101경비단", "202경비단", "제1~8기동단", "경찰특공대", "22경찰경호대"],
    note: "전국 18개 시·도경찰청 중 유일하게 3차장(공공안전·수사·생활안전차장) 복수차장 체제로 운영됩니다.",
  },

  // 2. 부산광역시경찰청
  metroLargeChart("부산", "부산광역시경찰청", {
    headRank: "치안정감",
    extraInv: [{ name: "마약범죄수사대", funcs: ["cr"] }],
    directUnits: ["기동대", "경찰특공대", "고속도로순찰대"],
    note: "대규모 광역청 편제로 경무기획과·정보화장비과 분리 및 마약·반부패·형사기동대 등 광역수사 기능을 운영합니다.",
  }),

  // 3. 대구광역시경찰청
  standard3DeptChart("대구", "대구광역시경찰청", {
    hasCyber: true,
    hasAntiCorruption: true,
    directUnits: ["기동대", "경찰특공대", "고속도로순찰대"],
  }),

  // 4. 인천광역시경찰청
  metroLargeChart("인천", "인천광역시경찰청", {
    headRank: "치안정감",
    directUnits: ["기동대", "경찰특공대", "인천국제공항경찰단", "고속도로순찰대"],
    note: "공항 치안과 대테러·외사 수요가 높아 인천국제공항경찰단과 경찰특공대를 함께 운영합니다.",
  }),

  // 5. 광주광역시경찰청
  standard3DeptChart("광주", "광주광역시경찰청", {
    hasCyber: true,
    directUnits: ["기동대", "경찰특공대"],
  }),

  // 6. 대전광역시경찰청
  standard3DeptChart("대전", "대전광역시경찰청", {
    hasCyber: true,
    directUnits: ["기동대", "경찰특공대", "고속도로순찰대"],
  }),

  // 7. 울산광역시경찰청
  standard3DeptChart("울산", "울산광역시경찰청", {
    directUnits: ["기동대", "경찰특공대"],
  }),

  // 8. 세종특별자치시경찰청 — 부(部) 없는 직속 5과 체제
  {
    code: "세종",
    officialName: "세종특별자치시경찰청",
    headRank: "치안감 또는 경무관",
    structureLabel: "단일 도시형 직속 5과 체제 (부 미설치)",
    staff: [{ name: "청문감사인권담당관", funcs: ["au"] }, { name: "112치안종합상황실", funcs: ["cp"] }],
    pillars: [
      {
        id: "sejong-direct",
        title: "청장 직속 과",
        units: [
          { name: "경무기획과", funcs: ["ad"] },
          { name: "공공안전과", note: "경비·치안정보·안보 통합", funcs: ["gd", "in", "ns"] },
          { name: "수사과", note: "수사·형사·사이버·과학수사 통합", funcs: ["iv", "cr"] },
          { name: "범죄예방대응과", funcs: ["cp"] },
          { name: "생활안전교통과", note: "여성청소년·교통 통합", funcs: ["lt"] },
        ],
      },
    ],
    directUnits: ["세종경찰특공대", "세종기동대", "정부세종청사경비대"],
    note: "행정중심복합도시 특성에 맞춰 별도 ‘부’ 없이 5개 직속 과와 정부청사 경비 직할대로 간결하게 편제되어 있습니다.",
  },

  // 9. 경기도남부경찰청 — 대규모 5부·단 체제
  {
    code: "경기남부",
    officialName: "경기도남부경찰청",
    headRank: "치안정감",
    structureLabel: "대규모 5부·단 체제 (경무·공공안전·수사·광역수사단·생활안전)",
    staff: COMMON_STAFF,
    pillars: [
      {
        id: "ggn-admin",
        title: "경무부 · 공공안전부",
        rank: "경무관",
        units: [
          { name: "경무부", divisions: ["경무기획과", "인사교육과", "정보화장비과"], funcs: ["ad", "fp"] },
          { name: "공공안전부", divisions: ["경비과", "치안정보과"], funcs: ["gd", "in"] },
        ],
      },
      {
        id: "ggn-inv",
        title: "수사부 · 광역수사단",
        rank: "경무관",
        units: [
          { name: "수사부", divisions: ["수사과", "형사과", "사이버수사과", "과학수사과", "안보수사과"], funcs: ["iv", "cr", "ns"] },
          { name: "광역수사단", divisions: ["반부패·경제범죄수사대", "형사기동대", "마약범죄수사대"], funcs: ["iv", "cr"] },
        ],
      },
      {
        id: "ggn-life",
        title: "생활안전부",
        rank: "경무관 · 자치경찰사무",
        units: [
          { name: "범죄예방대응과", divisions: ["기동순찰대"], funcs: ["cp"] },
          { name: "여성안전과", funcs: ["lt"] },
          { name: "청소년보호과", funcs: ["lt"] },
          { name: "교통과", funcs: ["lt"] },
        ],
      },
    ],
    directUnits: ["기동단(제1~3기동단)", "경찰특공대", "고속도로순찰대"],
    note: "전국 최대 관할 인구(경기 남부권)를 담당하며 경무부·광역수사단을 독립 운영합니다.",
  },

  // 10. 경기도북부경찰청
  standard3DeptChart("경기북부", "경기도북부경찰청", {
    hasCyber: true,
    hasAntiCorruption: true,
    directUnits: ["기동대", "경찰특공대", "고속도로순찰대"],
    note: "접경지역 특성을 반영해 안보·경비와 광역 범죄예방 대응을 병행합니다.",
  }),

  // 11. 강원특별자치도경찰청
  standard3DeptChart("강원", "강원특별자치도경찰청", {
    hasCyber: true,
    directUnits: ["기동대", "경찰특공대", "고속도로순찰대"],
  }),

  // 12. 충청북도경찰청
  standard3DeptChart("충북", "충청북도경찰청", {
    hasCyber: true,
    directUnits: ["기동대", "고속도로순찰대"],
  }),

  // 13. 충청남도경찰청
  standard3DeptChart("충남", "충청남도경찰청", {
    hasCyber: true,
    hasAntiCorruption: true,
    directUnits: ["기동대", "경찰특공대", "고속도로순찰대"],
  }),

  // 14. 전북특별자치도경찰청
  standard3DeptChart("전북", "전북특별자치도경찰청", {
    hasCyber: true,
    directUnits: ["기동대", "경찰특공대", "고속도로순찰대"],
  }),

  // 15. 전라남도경찰청
  standard3DeptChart("전남", "전라남도경찰청", {
    hasCyber: true,
    directUnits: ["기동대", "경찰특공대", "고속도로순찰대"],
  }),

  // 16. 경상북도경찰청
  standard3DeptChart("경북", "경상북도경찰청", {
    hasCyber: true,
    hasAntiCorruption: true,
    directUnits: ["기동대", "경찰특공대", "고속도로순찰대"],
  }),

  // 17. 경상남도경찰청
  standard3DeptChart("경남", "경상남도경찰청", {
    hasCyber: true,
    hasAntiCorruption: true,
    directUnits: ["기동대", "경찰특공대", "고속도로순찰대"],
  }),

  // 18. 제주특별자치도경찰청 — 차장 직속 8과 체제
  {
    code: "제주",
    officialName: "제주특별자치도경찰청",
    headRank: "치안감",
    structureLabel: "차장 직속 8과 체제 (부 미설치 · 자치경찰 연계)",
    staff: COMMON_STAFF,
    pillars: [
      {
        id: "jeju-deputy",
        title: "차장 직속 과",
        rank: "경무관",
        units: [
          { name: "경무기획정보화장비과", funcs: ["ad", "fp"] },
          { name: "치안정보과", funcs: ["in"] },
          { name: "수사과", funcs: ["iv"] },
          { name: "형사과", funcs: ["cr"] },
          { name: "안보수사과", funcs: ["ns"] },
          { name: "범죄예방대응과", funcs: ["cp"] },
          { name: "여성청소년과", funcs: ["lt"] },
          { name: "경비교통과", funcs: ["gd", "lt"] },
        ],
      },
    ],
    directUnits: ["제주해안경비단", "경찰특공대", "기동대"],
    note: "별도의 ‘부’ 대신 차장 직속 8개 과 체제로 운영되며, 제주자치경찰단과 생활안전·교통 사무를 연계합니다.",
  },
];

/** 일선 경찰서 표준 과 편제 (1급지 단일 과 + 2·3급지 통합 과 포함) */
export const POLICE_STATION_DEPTS: { group: string; unit: OrgUnit }[] = [
  { group: "서장 직속", unit: { name: "청문감사인권관", funcs: ["au"] } },
  { group: "서장 직속", unit: { name: "112치안종합상황실", funcs: ["cp"] } },
  { group: "행정·예방", unit: { name: "경무과", funcs: ["ad"] } },
  { group: "행정·예방", unit: { name: "범죄예방대응과", funcs: ["cp"] } },
  { group: "행정·예방", unit: { name: "여성청소년과", funcs: ["lt"] } },
  { group: "행정·예방", unit: { name: "생활안전교통과 (통합 · 2·3급지)", funcs: ["lt"] } },
  { group: "수사 기능", unit: { name: "수사과", funcs: ["iv"] } },
  { group: "수사 기능", unit: { name: "형사과", funcs: ["cr"] } },
  { group: "수사 기능", unit: { name: "수사·형사과 (통합 · 2·3급지)", funcs: ["iv", "cr"] } },
  { group: "경비·교통·정보", unit: { name: "경비과", funcs: ["gd"] } },
  { group: "경비·교통·정보", unit: { name: "교통과", funcs: ["lt"] } },
  { group: "경비·교통·정보", unit: { name: "경비교통과 (통합 · 2·3급지)", funcs: ["gd", "lt"] } },
  { group: "경비·교통·정보", unit: { name: "치안정보안보과", funcs: ["in", "ns"] } },
];

/** 지구대·파출소 현장 편제 */
export const SUB_UNIT_DEPTS: { group: string; unit: OrgUnit }[] = [
  { group: "지역경찰 현장", unit: { name: "순찰팀", funcs: ["cp"] } },
  { group: "지역경찰 현장", unit: { name: "관리반", funcs: ["cp", "ad"] } },
  { group: "지역경찰 현장", unit: { name: "지역경찰 전체", funcs: ["cp"] } },
];

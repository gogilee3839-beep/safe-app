import CFG from "@/content/data/CFG.json";

/** 해석 기준값. 교재에 없는 값이므로 조·기관 기준으로 고쳐 쓸 수 있다. */
export type Cfg = typeof CFG;
export type CfgKey = keyof Cfg;

export const DEFAULT_CFG: Cfg = Object.freeze({ ...CFG });

export function resolveCfg(overrides?: Partial<Record<string, unknown>> | null): Cfg {
  const out: Record<string, number> = { ...DEFAULT_CFG };
  if (overrides) {
    for (const [k, v] of Object.entries(overrides)) {
      if (k in DEFAULT_CFG && typeof v === "number" && Number.isFinite(v)) out[k] = v;
    }
  }
  return out as Cfg;
}

/** 설정 화면에 노출할 기준값 설명 (이번 단계에서 다루는 장 위주). */
export const CFG_LABELS: Partial<Record<CfgKey, { ch: number; label: string; unit?: string }>> = {
  gapBig: { ch: 1, label: "브랜드 갭 ‘큰 차이’ 기준", unit: "점" },
  gapWarn: { ch: 1, label: "브랜드 갭 ‘주의’ 기준", unit: "점" },
  q2Hi: { ch: 1, label: "Ⅱ분면 비율 ‘양호’ 기준", unit: "%" },
  q2Mid: { ch: 1, label: "Ⅱ분면 비율 ‘주의’ 기준", unit: "%" },
  unexp: { ch: 1, label: "돌발 업무 비율 경고 기준", unit: "%" },
  invWeak: { ch: 1, label: "인식 자가 점검 취약 영역 기준", unit: "%" },
  redNow: { ch: 2, label: "경고 신호 ‘뚜렷’ 개수 → 즉시 점검", unit: "개" },
  redWatch: { ch: 2, label: "경고 신호 ‘뚜렷+일부’ 개수 → 주의", unit: "개" },
  posHi: { ch: 2, label: "긍정 문화 합계 ‘긍정 쪽’ 기준", unit: "점" },
  posMid: { ch: 2, label: "긍정 문화 합계 ‘혼재’ 기준", unit: "점" },
  slow: { ch: 3, label: "병목으로 볼 전달 시간", unit: "분" },
  hubMin: { ch: 3, label: "허브로 볼 최소 연결 수", unit: "개" },
  spanTypes: { ch: 3, label: "경계 연결자로 볼 기능 수", unit: "개" },
  hopMax: { ch: 3, label: "리더십까지 허용 단계 수", unit: "단계" },
  reach: { ch: 3, label: "파이프라인 도달률 경고 기준", unit: "%" },
  visMax: { ch: 4, label: "비전 문장 최대 어절 수", unit: "어절" },
  g1: { ch: 5, label: "6대 요소 ‘정착’ 평균", unit: "점" },
  g2: { ch: 5, label: "6대 요소 ‘운영’ 평균", unit: "점" },
  g3: { ch: 5, label: "6대 요소 ‘도입’ 평균", unit: "점" },
  sysMin: { ch: 7, label: "책임 체계 최소 요소 수", unit: "개" },
  att8: { ch: 8, label: "회의 참석률 경고 기준", unit: "%" },
  gap8: { ch: 8, label: "회의 주기 지연 배수", unit: "배" },
  q8: { ch: 8, label: "헌장 질문 ‘보완’ 기준", unit: "개" },
  au8: { ch: 8, label: "권한 범위 최소 글자 수", unit: "자" },
  fail8: { ch: 8, label: "실패 요인 ‘위험’ 개수", unit: "개" },
  rMid: { ch: 10, label: "위험 점수 ‘줄여야 함’ 기준", unit: "점" },
  rHi: { ch: 10, label: "위험 점수 ‘용납 불가’ 기준", unit: "점" },
  walk11: { ch: 11, label: "순회 시간 상한", unit: "분" },
  eqMax11: { ch: 11, label: "장비 점검 항목 최대 수", unit: "개" },
  new12: { ch: 12, label: "신규 직무 가산점", unit: "점" },
  top12: { ch: 12, label: "먼저 분석할 상위 직무 수", unit: "개" },
  pre12: { ch: 12, label: "오류 전조 경고 개수", unit: "개" },
  rev12: { ch: 12, label: "JHA 재검토 주기", unit: "일" },
  low14: { ch: 14, label: "원리 점수 ‘낮음’ 기준", unit: "%" },
  dis14: { ch: 14, label: "출처 간 차이 경고", unit: "%p" },
  pg14: { ch: 14, label: "관리자–직원 인식 차이 경고", unit: "%p" },
  stale15: { ch: 15, label: "오래된 자료 기준", unit: "년" },
  q15: { ch: 15, label: "품질 경고 기준", unit: "개" },
  top15: { ch: 15, label: "최근·자주 조회 표시 개수", unit: "개" },
  ver16: { ch: 16, label: "검증 단계 통과 사실 확인 수", unit: "개" },
};

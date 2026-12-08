/* 경찰청(본청) 및 18개 시·도경찰청 조직구성도 조회·관서 단계별 부서 선택·안전 신호등 매핑 헬퍼 */
import { functionNameById } from "@/content/functions";
import {
  NPA_ORG_CHART,
  POLICE_STATION_DEPTS,
  SIDO_ORG_CHARTS,
  SUB_UNIT_DEPTS,
  type OrgPillar,
  type OrgUnit,
  type SidoOrgChart,
  type SignalFuncId,
} from "@/content/org-chart";
import type { Level } from "./org";
import { funcSignalCounts, type SignalsData } from "./signal";

export { NPA_ORG_CHART, POLICE_STATION_DEPTS, SIDO_ORG_CHARTS, SUB_UNIT_DEPTS };
export type { OrgPillar, OrgUnit, SidoOrgChart, SignalFuncId };

const SIDO_MAP = new Map<string, SidoOrgChart>(SIDO_ORG_CHARTS.map((c) => [c.code, c]));

export function getSidoOrgChart(code: string): SidoOrgChart | null {
  return SIDO_MAP.get(code) ?? null;
}

export function officialSidoName(code: string): string {
  if (!code) return "";
  if (code === "본청") return NPA_ORG_CHART.name;
  return SIDO_MAP.get(code)?.officialName ?? `${code}경찰청`;
}

/** "경찰서 › 경비교통과 (통합 · 2·3급지)" 같은 저장값에서 표시용 부서명만 추출 */
export function shortDeptLabel(dept: string): string {
  if (!dept.trim()) return "";
  const afterArrow = dept.includes("›") ? dept.split("›").pop()!.trim() : dept.trim();
  return afterArrow.replace(/\s*\([^)]*\)\s*$/, "").trim();
}

/** 선택된 시·도청 / 경찰서 / 지구대·파출소 / 부서를 조합해 기본 기관명을 생성 */
export function buildSuggestedOrgName(m: { sido: string; ps: string; sub: string; dept: string }): string {
  const dept = shortDeptLabel(m.dept);
  if (m.sub.trim()) return [m.sub.trim(), dept].filter(Boolean).join(" ");
  if (m.ps.trim()) return [m.ps.trim(), dept].filter(Boolean).join(" ");
  if (m.sido === "본청") return ["경찰청", dept].filter(Boolean).join(" ");
  if (m.sido) return [officialSidoName(m.sido), dept].filter(Boolean).join(" ");
  return "";
}

export interface DeptOption {
  /** 저장값 예: "범죄예방대응국 › 지역경찰운영과", "경찰서 › 경비교통과 (통합 · 2·3급지)" */
  value: string;
  /** optgroup 제목 */
  group: string;
  /** 표시 이름 */
  label: string;
  /** 대표 안전 신호등 기능명 */
  recommendedFn: string;
  /** 겹치는 담당 안전 기능명 전체 목록 */
  recommendedFnNames: string[];
  funcs: SignalFuncId[];
}

function toFnNames(funcs: SignalFuncId[]): string[] {
  return funcs.map((id) => functionNameById(id)).filter(Boolean);
}

function unitOptions(group: string, unit: OrgUnit): DeptOption[] {
  const funcs = unit.funcs ?? [];
  const recommendedFnNames = toFnNames(funcs);
  const recommendedFn = recommendedFnNames[0] ?? "";
  if (!unit.divisions || !unit.divisions.length) {
    return [{ value: `${group} › ${unit.name}`, group, label: unit.name, recommendedFn, recommendedFnNames, funcs }];
  }
  return [
    { value: `${group} › ${unit.name}`, group, label: `${unit.name} (전체)`, recommendedFn, recommendedFnNames, funcs },
    ...unit.divisions.map((div) => ({
      value: `${unit.name} › ${div}`,
      group: `${group} · ${unit.name}`,
      label: div,
      recommendedFn,
      recommendedFnNames,
      funcs,
    })),
  ];
}

/**
 * 선택한 시도코드("본청" 또는 18개 시도코드)와 관서 단계(level)에 맞는 부서 선택 목록을 반환한다.
 * - 지구대·파출소 → 현장 편제 (순찰팀·관리반 등)
 * - 경찰서 → 경찰서 표준 과·통합과 편제
 * - 본청 → 경찰청 본청 조직구성도 (차장 2관6국·국가수사본부·부속기관)
 * - 시도경찰청 → 해당 시·도경찰청 직제 조직구성도
 */
export function deptOptionsFor(sidoCode: string, level?: Level | string): DeptOption[] {
  if (level === "지구대·파출소") {
    return SUB_UNIT_DEPTS.flatMap((item) => unitOptions(item.group, item.unit));
  }

  if (level === "경찰서") {
    return POLICE_STATION_DEPTS.flatMap((item) => unitOptions(item.group, item.unit));
  }

  if (!sidoCode) return [];

  if (sidoCode === "본청" || level === "경찰청(본청)") {
    const out: DeptOption[] = [];
    for (const s of NPA_ORG_CHART.staff) out.push(...unitOptions("청장 직속", s));
    for (const p of NPA_ORG_CHART.pillars) {
      if (p.direct) for (const d of p.direct) out.push(...unitOptions(p.title, d));
      for (const u of p.units) out.push(...unitOptions(p.title, u));
    }
    for (const aff of NPA_ORG_CHART.affiliated) {
      const names = toFnNames(aff.funcs);
      out.push({
        value: `부속기관 › ${aff.name}`,
        group: "부속기관",
        label: `${aff.name} (${aff.kind})`,
        recommendedFn: names[0] ?? "경무인사기획관·기획조정관",
        recommendedFnNames: names.length ? names : ["경무인사기획관·기획조정관"],
        funcs: aff.funcs,
      });
    }
    return out;
  }

  const chart = getSidoOrgChart(sidoCode);
  if (!chart) return [];
  const out: DeptOption[] = [];
  for (const s of chart.staff) out.push(...unitOptions("청장 직속", s));
  for (const p of chart.pillars) {
    if (p.direct) for (const d of p.direct) out.push(...unitOptions(p.title, d));
    for (const u of p.units) out.push(...unitOptions(p.title, u));
  }
  if (chart.directUnits?.length) {
    for (const du of chart.directUnits) {
      const funcs: SignalFuncId[] = /경비|특공대|기동단|기동대/.test(du) ? ["gd"] : /고속도로/.test(du) ? ["lt"] : ["cp"];
      const names = toFnNames(funcs);
      out.push({
        value: `직할대 › ${du}`,
        group: "직할대",
        label: du,
        recommendedFn: names[0] ?? "경비국",
        recommendedFnNames: names,
        funcs,
      });
    }
  }
  return out;
}

/** 부서(OrgUnit)에 매핑된 안전 신호등 기능들의 [괜찮음, 빈틈 있음, 바로 손봐야 함, 미입력] 합산 */
export function aggregateUnitSignals(signals: SignalsData | null, funcs: SignalFuncId[] | undefined): [number, number, number, number] {
  const sum: [number, number, number, number] = [0, 0, 0, 0];
  if (!signals || !funcs?.length) return sum;
  for (const fid of funcs) {
    const c = funcSignalCounts(signals, fid);
    sum[0] += c[0];
    sum[1] += c[1];
    sum[2] += c[2];
    sum[3] += c[3];
  }
  return sum;
}

import { describe, expect, it } from "vitest";
import SIDO from "@/content/data/SIDO.json";
import {
  PROFILE_ROLE_PRESETS,
  SAFETY_FUNCTIONS,
  assignedChapterSetForFuncs,
  normalizeFunctionList,
  normalizeFunctionName,
  recommendedChaptersForFuncs,
  resolveAssignedFuncIds,
  rolePresetFnNames,
} from "@/content/functions";
import {
  NPA_ORG_CHART,
  SIDO_ORG_CHARTS,
  aggregateUnitSignals,
  buildSuggestedOrgName,
  deptOptionsFor,
  getSidoOrgChart,
  officialSidoName,
  shortDeptLabel,
} from "@/domain/org-chart";
import { defaultSignals } from "@/domain/signal";
import { MemoryRepository } from "@/server/repositories/memory";
import { WorkspaceService } from "@/server/services/workspace";

describe("직제 법정 관·국 12개 기능 & 공식 조직구성도", () => {
  it("「경찰청과 그 소속기관 직제」 12개 관·국(46개 업무)에 기존 37개 업무 ID와 1~16장 전체 매핑이 포함된다", () => {
    expect(SAFETY_FUNCTIONS.map((f) => f[0])).toEqual(["cp", "lt", "gd", "in", "fp", "ic", "iv", "cr", "ns", "sp", "ad", "au"]);
    const totalTasks = SAFETY_FUNCTIONS.reduce((a, f) => a + f[2].length, 0);
    expect(totalTasks).toBe(46);

    // 1~16장 전 장이 1개 이상의 기능에 매핑되어야 함
    const allChapters = assignedChapterSetForFuncs(SAFETY_FUNCTIONS.map((f) => f[0]));
    expect(allChapters).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16]);

    // 구 기능 명칭 별칭 변환
    expect(normalizeFunctionName("생활안전")).toBe("범죄예방대응국");
    expect(normalizeFunctionName("범죄예방·생활안전")).toBe("범죄예방대응국");
    expect(normalizeFunctionName("경비")).toBe("경비국");
    expect(normalizeFunctionName("정보·안보")).toBe("치안정보국");
    expect(normalizeFunctionName("경무·교육")).toBe("경무인사기획관·기획조정관");
    expect(normalizeFunctionList(["생활안전", "교통", "생활안전"])).toEqual(["범죄예방대응국", "생활안전교통국"]);
  });

  it("경찰청 본청에 차장 산하 2관 6국과 국가수사본부 1조정관 3국, 부속기관 5곳이 포함된다", () => {
    expect(NPA_ORG_CHART.head).toBe("경찰청장");
    expect(NPA_ORG_CHART.staff.map((s) => s.name)).toEqual(["대변인", "인권감사관"]);

    const deputy = NPA_ORG_CHART.pillars.find((p) => p.id === "deputy");
    expect(deputy?.units.map((u) => u.name)).toEqual([
      "기획조정관",
      "경무인사기획관",
      "미래치안정책국",
      "범죄예방대응국",
      "생활안전교통국",
      "치안정보국",
      "경비국",
      "국제치안협력국",
    ]);

    const noi = NPA_ORG_CHART.pillars.find((p) => p.id === "noi");
    expect(noi?.direct?.map((d) => d.name)).toEqual(["수사인권담당관", "전기통신금융사기통합대응단"]);
    expect(noi?.units.map((u) => u.name)).toEqual(["수사기획조정관", "수사국", "형사국", "안보수사국"]);
    expect(NPA_ORG_CHART.affiliated).toHaveLength(5);
  });

  it("SIDO.json의 18개 시도청 코드가 모두 1:1로 매핑된다", () => {
    const codes = SIDO_ORG_CHARTS.map((c) => c.code);
    expect(codes).toHaveLength(18);
    expect(codes).toEqual(SIDO);
    for (const code of SIDO as string[]) {
      const chart = getSidoOrgChart(code);
      expect(chart).not.toBeNull();
      expect(chart!.officialName.length).toBeGreaterThan(4);
    }
    expect(officialSidoName("본청")).toBe("경찰청(본청)");
    expect(officialSidoName("서울")).toBe("서울특별시경찰청");
    expect(officialSidoName("제주")).toBe("제주특별자치도경찰청");
  });

  it("서울(3차장제)·경기남부(광역수사단)·세종(직속5과)·제주(차장직속8과) 편제가 정확하다", () => {
    const seoul = getSidoOrgChart("서울")!;
    expect(seoul.pillars.map((p) => p.title)).toEqual(["공공안전차장", "수사차장", "생활안전차장"]);
    expect(seoul.directUnits).toContain("101경비단");

    const ggn = getSidoOrgChart("경기남부")!;
    expect(ggn.pillars.flatMap((p) => p.units).some((u) => u.name === "광역수사단")).toBe(true);

    const sejong = getSidoOrgChart("세종")!;
    expect(sejong.pillars).toHaveLength(1);
    expect(sejong.pillars[0].units).toHaveLength(5);

    const jeju = getSidoOrgChart("제주")!;
    expect(jeju.pillars).toHaveLength(1);
    expect(jeju.pillars[0].units).toHaveLength(8);
  });

  it("관서 단계별 부서 옵션(본청·시도청·경찰서·지구대)과 복수 기능 매핑이 동작한다", () => {
    const npaOpts = deptOptionsFor("본청", "경찰청(본청)");
    expect(npaOpts.some((o) => o.label === "지역경찰운영과" && o.recommendedFnNames.includes("범죄예방대응국"))).toBe(true);
    expect(npaOpts.some((o) => o.label.includes("경찰대학"))).toBe(true);

    // 세종청 생활안전교통과는 직제상 생활안전교통국에 매핑
    const sejongLife = deptOptionsFor("세종", "시도경찰청").find((o) => o.label === "생활안전교통과");
    expect(sejongLife?.recommendedFnNames).toEqual(["생활안전교통국"]);

    // 경찰서 단계면 시도청 부서가 아닌 경찰서 표준 과·통합과가 나와야 함
    const psOpts = deptOptionsFor("서울", "경찰서");
    expect(psOpts.some((o) => o.label.includes("101경비단"))).toBe(false);
    const psTraffic = psOpts.find((o) => o.label === "경비교통과 (통합 · 2·3급지)");
    expect(psTraffic?.recommendedFnNames).toEqual(["경비국", "생활안전교통국"]);

    // 지구대·파출소 단계면 순찰팀·관리반 등 현장 편제가 나와야 함
    const subOpts = deptOptionsFor("서울", "지구대·파출소");
    expect(subOpts.map((o) => o.label)).toEqual(["순찰팀", "관리반", "지역경찰 전체"]);

    const sig = defaultSignals();
    sig.fm.gd1 = { who: "경비계", st: 2, rk: "위험", nx: "조치" };
    sig.fm.tr1 = { who: "교통계", st: 1, rk: "보완", nx: "점검" };
    const counts = aggregateUnitSignals(sig, ["gd", "lt"]);
    expect(counts[2]).toBe(1);
    expect(counts[1]).toBe(1);
  });

  it("담당 기능 복수 선택(fns) 저장, 추천 장 계산 및 기존 백업 하위 호환을 유지한다", async () => {
    const repo = new MemoryRepository();
    const svc = new WorkspaceService(repo);
    const p = await repo.createProfile("담당자 1");

    await svc.patch(p.id, {
      meta: { sido: "서울", ps: "서울중부경찰서", dept: "경비·교통·정보 › 경비교통과 (통합 · 2·3급지)", fns: ["경비국", "생활안전교통국"] },
    });
    const ws1 = await repo.getWorkspace(p.id);
    expect(ws1.meta.fns).toEqual(["경비국", "생활안전교통국"]);
    expect(ws1.meta.fn).toBe("경비국");

    const ids = resolveAssignedFuncIds(ws1.meta);
    expect(ids).toEqual(["gd", "lt"]);
    expect(recommendedChaptersForFuncs(ids).length).toBeGreaterThan(0);

    const text = await svc.summaryText(p.id, p.name);
    expect(text).toContain("담당 기능: 경비국, 생활안전교통국");

    // 구 명칭 단일 fn만 있는 기존 백업도 현행 관·국 명칭 + fns 배열로 변환되어야 함
    const legacySingleFn = JSON.stringify({
      format: "police-safety-platform-v1",
      exportedAt: "2026-11-28T00:00:00.000Z",
      meta: { org: "부산진경찰서", who: "홍길동", date: "2026-11-28", sido: "부산", lv: "경찰서", ps: "부산진경찰서", sub: "", fn: "생활안전" },
      learned: {},
      cfg: {},
      chapters: {},
      signals: defaultSignals(),
      aggregate: { mode: "org", packs: [] },
      report: { ti: "제목", who: "", ai: "Claude", url: "", com: "", pol: "", ch: {} },
    });
    const imp = await svc.importBackup(p.id, legacySingleFn);
    expect(imp).not.toBeNull();
    const ws = await repo.getWorkspace(p.id);
    expect(ws.meta.fn).toBe("범죄예방대응국");
    expect(ws.meta.fns).toEqual(["범죄예방대응국"]);
  });

  it("기관명 자동 생성, 보직 프리셋, 관서·기준값 상속 생성 및 담당자 요약을 지원한다", async () => {
    expect(shortDeptLabel("경비·교통·정보 › 경비교통과 (통합 · 2·3급지)")).toBe("경비교통과");
    expect(
      buildSuggestedOrgName({ sido: "서울", ps: "종로경찰서", sub: "", dept: "생활안전 › 생활안전과" }),
    ).toBe("종로경찰서 생활안전과");
    expect(
      buildSuggestedOrgName({ sido: "서울", ps: "종로경찰서", sub: "세종로파출소", dept: "현장 › 순찰팀" }),
    ).toBe("세종로파출소 순찰팀");
    expect(buildSuggestedOrgName({ sido: "본청", ps: "", sub: "", dept: "경비국 › 경비과" })).toBe("경찰청 경비과");

    expect(PROFILE_ROLE_PRESETS.length).toBeGreaterThanOrEqual(7);
    const ltPreset = PROFILE_ROLE_PRESETS.find((pr) => pr.id === "lt")!;
    expect(rolePresetFnNames(ltPreset)).toEqual(["생활안전교통국"]);

    const repo = new MemoryRepository();
    const svc = new WorkspaceService(repo);
    const [baseProfile] = await svc.ensureProfiles();
    await svc.patch(baseProfile.id, {
      meta: { sido: "서울", ps: "종로경찰서", org: "종로경찰서 범죄예방대응과", fns: ["범죄예방대응국"] },
      cfg: { rHi: 20 },
    });

    const child = await svc.createProfile({
      name: "생활안전·여청·교통 담당",
      copyFromProfileId: baseProfile.id,
      fns: rolePresetFnNames(ltPreset),
    });
    const childWs = await repo.getWorkspace(child.id);
    expect(childWs.meta.sido).toBe("서울");
    expect(childWs.meta.ps).toBe("종로경찰서");
    expect(childWs.meta.lv).toBe("경찰서");
    expect(childWs.meta.who).toBe("생활안전·여청·교통 담당");
    expect(childWs.meta.fns).toEqual(["생활안전교통국"]);
    expect(childWs.cfg.rHi).toBe(20);

    const view = await svc.view(child.id);
    expect(view.profileSummaries).toHaveLength(2);
    expect(view.profileSummaries.find((s) => s.id === child.id)).toMatchObject({
      name: "생활안전·여청·교통 담당",
      lv: "경찰서",
      fnCount: 1,
      avgProgress: 0,
      urgentCount: 0,
    });
  });
});

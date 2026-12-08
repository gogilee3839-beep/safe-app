import { describe, expect, it } from "vitest";
import { ch02 } from "@/domain/chapters/ch02";
import { ch05 } from "@/domain/chapters/ch05";
import { ch06, newTask6 } from "@/domain/chapters/ch06";
import { ch08 } from "@/domain/chapters/ch08";
import { ch09 } from "@/domain/chapters/ch09";
import { ch10, newRiskItem } from "@/domain/chapters/ch10";
import { ch11, newFollowup } from "@/domain/chapters/ch11";
import { ch14 } from "@/domain/chapters/ch14";
import { DEFAULT_CFG } from "@/domain/config";
import { diagnoseWorkspace, diagnosticsToText, evaluateSafetySystemCoverage } from "@/domain/diagnostics";
import { buildOfficialBriefText, deriveNextActions } from "@/domain/official-report";
import { defaultSignals } from "@/domain/signal";
import { emptyMeta, type Workspace } from "@/domain/workspace";
import { MemoryRepository } from "@/server/repositories/memory";
import { WorkspaceService } from "@/server/services/workspace";

function emptyWorkspace(): Workspace {
  return {
    profileId: "p1",
    meta: emptyMeta(),
    learned: {},
    cfg: {},
    chapters: {},
    signals: { ...defaultSignals(), version: 0, updatedAt: "" },
    version: 0,
    updatedAt: "",
  };
}

describe("내실화 3단계: 관서 우선 조치 TOP 5 교차 진단", () => {
  it("빈 작업 공간에서는 우선 조치 항목이 0건으로 계산된다", () => {
    const diag = diagnoseWorkspace(emptyWorkspace(), DEFAULT_CFG, "2026-11-28");
    expect(diag.top5).toEqual([]);
    expect(diag.allCount).toBe(0);
    expect(diag.counts).toEqual({ bad: 0, warn: 0 });
    expect(diag.checkedSources).toBe(0);
    expect(diag.totalSources).toBe(9);
    expect(diagnosticsToText(diag)).toBe("");
  });

  it("신호등 긴급 + 6·10장 미이관 교차 경고 및 각 장 핵심 리스크를 감지해 상위 5건으로 정렬한다", () => {
    const ws = emptyWorkspace();

    // 1. 안전 신호등 긴급 항목 (rk, nx 미입력 -> 최고 점수 98점) + 교차 미연계 경고 (88점)
    ws.signals!.fm.lp1 = { who: "순찰1팀", st: 2, rk: "", nx: "" };

    // 2. 9장: 상사 합의 안 됨 (89점) + 이력 미합의 (79점)
    const d09 = ch09.normalize({});
    d09.task = "심야 흉기 난동 대응";
    d09.p = 2;
    d09.s = 2;
    d09.f = 2;
    d09.agree = 1;
    d09.hist.push({
      d: "2026-11-20",
      t: "단독 야간 순찰",
      pl: "높음",
      sl: "심각",
      fl: "자주",
      sc: 3,
      gl: "상",
      gc: "bad",
      rc: "조치",
      ag: "합의 안 됨",
      ct: "",
      md: "기본",
      top: 1,
    });
    ws.chapters[9] = { data: d09, version: 1, updatedAt: "" };

    // 3. 2장: 경고 신호 뚜렷 3건 (redNow=2 이상 -> bad)
    const d02 = ch02.normalize({});
    d02.wf[0].l = 2;
    d02.wf[1].l = 2;
    d02.wf[2].l = 2;
    ws.chapters[2] = { data: d02, version: 1, updatedAt: "" };

    // 4. 5장: 첫 번째 요소(경영진 리더십) 평균 1.4점 (< g3)
    const d05 = ch05.normalize({});
    d05.a[0] = 1;
    d05.a[1] = 2;
    d05.a[2] = 1;
    ws.chapters[5] = { data: d05, version: 1, updatedAt: "" };

    // 5. 11장: 후속 조치 기한 경과
    const d11 = ch11.normalize({});
    d11.fu.push({ ...newFollowup("방검복 보충 요청", 0, "2026-11-10"), due: "2026-11-20", st: 0 });
    ws.chapters[11] = { data: d11, version: 1, updatedAt: "" };

    // 6. 8장: 위원회 실패 요인 3건 이상
    const d08 = ch08.normalize({});
    d08.fail[0] = 1;
    d08.fail[1] = 1;
    d08.fail[2] = 1;
    ws.chapters[8] = { data: d08, version: 1, updatedAt: "" };

    // 7. 14장: 감사 미이행 3건 이상
    const d14 = ch14.normalize({});
    d14.au[0].s = 0;
    d14.au[1].s = 0;
    d14.au[2].s = 0;
    ws.chapters[14] = { data: d14, version: 1, updatedAt: "" };

    const diag = diagnoseWorkspace(ws, DEFAULT_CFG, "2026-11-28");
    expect(diag.checkedSources).toBe(7);
    expect(diag.allCount).toBeGreaterThanOrEqual(7);
    expect(diag.top5).toHaveLength(5);

    // 점수 내림차순 정렬 확인
    for (let i = 1; i < diag.top5.length; i++) {
      expect(diag.top5[i - 1].score).toBeGreaterThanOrEqual(diag.top5[i].score);
    }

    expect(diag.top5[0].source).toBe("신호등");
    expect(diag.top5[0].score).toBe(98);
    expect(diag.top5.some((f) => f.source === "교차")).toBe(true);
    expect(diag.top5.some((f) => f.source === "9장")).toBe(true);
    expect(diagnosticsToText(diag)).toContain("[관서 우선 조치 TOP 5]");
  });

  it("10장 고위험 미통제와 6장 기한 경과를 감지하고 WorkspaceService.view/summaryData에 반영한다", async () => {
    const repo = new MemoryRepository();
    const svc = new WorkspaceService(repo);
    const [profile] = await svc.ensureProfiles();

    const d10 = ch10.normalize({});
    d10.items.push({ ...newRiskItem(), n: "유치장 자해 위험 방치", p: 5, i: 4, ctl: "" });
    await svc.saveChapter(profile.id, 10, d10, 0);

    const d06 = ch06.normalize({});
    d06.tasks.push({ ...newTask6(), t: "순찰차 경광등 일제 점검", e: "2026-01-10", st: 0 });
    await svc.saveChapter(profile.id, 6, d06, 0);

    const view = await svc.view(profile.id);
    expect(view.diagnostics.top5.some((f) => f.source === "10장" && f.title === "유치장 자해 위험 방치")).toBe(true);
    expect(view.diagnostics.top5.some((f) => f.source === "6장")).toBe(true);

    const summary = await svc.summaryData(profile.id, profile.name);
    expect(summary.diagnostics.top5.length).toBe(2);
    expect(summary.text).toContain("[관서 우선 조치 TOP 2]");
    expect(summary.chapters.some((c) => c.no === 10 && c.progress > 0)).toBe(true);
    expect(summary.safetySystemCoverage).toHaveLength(7);
    expect(summary.text).toContain("[안전보건관리체계 7대 핵심 요소 점검 현황");

    // 위험 발굴·개선 환류율 & 7대 핵심 요소 1~16장 전 장 매핑 검증
    const sig = await svc.getSignals(profile.id);
    await svc.saveSignals(
      profile.id,
      {
        fm: {
          ...sig.fm,
          lp1: { who: "순찰1팀", st: 2, rk: "야간 피습", nx: "2인 출동" },
          lp2: { who: "", st: 1, rk: "미비", nx: "" },
        },
        fx: [],
      },
      sig.version,
    );
    const updatedView = await svc.view(profile.id);
    expect(updatedView.diagnostics.followupHealth).toMatchObject({
      discoveredCount: 2,
      documentedCount: 1,
      linkedToolItems: 2,
      followupRate: 50,
    });

    const sysRows = evaluateSafetySystemCoverage(summary.chapters);
    const covered = new Set(sysRows.flatMap((r) => r.chapters));
    expect([...covered].sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16]);
  });

  it("1클릭 샘플 관서(loadDemo)로 시연용 관서·신호등·핵심 6개 장·취합 비교 데이터를 채운다", async () => {
    const repo = new MemoryRepository();
    const svc = new WorkspaceService(repo);
    const [profile] = await svc.ensureProfiles();

    const loaded = await svc.loadDemo(profile.id);
    expect(loaded.org).toBe("서울종로경찰서 범죄예방대응과");

    const view = await svc.view(profile.id);
    expect(view.meta.sido).toBe("서울");
    expect(view.meta.lv).toBe("경찰서");
    expect(view.signalSummary.set).toBe(16);
    expect(view.signalSummary.counts[2]).toBe(2);
    expect(view.diagnostics.top5.length).toBe(5);
    expect(view.diagnostics.followupHealth.discoveredCount).toBe(6);
    expect(view.diagnostics.followupHealth.followupRate).toBe(83);

    const summary = await svc.summaryData(profile.id, profile.name);
    expect(summary.safetySystemCoverage.some((x) => x.avgProgress > 0)).toBe(true);

    const agg = await svc.getAggregateView(profile.id);
    expect(agg.packs).toHaveLength(2);
  });

  it("온나라·한글 보고용 공문 개조식(□ / ○ / -) 요약과 향후 조치 계획을 생성한다", async () => {
    const repo = new MemoryRepository();
    const svc = new WorkspaceService(repo);
    const [profile] = await svc.ensureProfiles();
    await svc.loadDemo(profile.id);

    const summary = await svc.summaryData(profile.id, profile.name);
    const input = {
      meta: summary.meta,
      profileName: summary.profileName,
      avgPct: 42,
      coreAvgPct: 68,
      coreCount: 6,
      learnedCount: summary.learnedN,
      totalChapters: 16,
      diagnostics: summary.diagnostics,
      signalSummary: summary.signalSummary,
      safetySystemCoverage: summary.safetySystemCoverage,
      startedChapters: summary.chapters.filter((c) => c.progress > 0),
    };

    const actions = deriveNextActions(input);
    expect(actions.length).toBeGreaterThanOrEqual(2);

    const official = buildOfficialBriefText(input);
    expect(official).toContain("□ 진단 개요");
    expect(official).toContain("□ 주요 진단 결과 (우선 조치 TOP 5)");
    expect(official).toContain("□ 현장 위험 점검 및 개선 환류 현황");
    expect(official).toContain("□ 안전보건관리체계 7대 요소 현황");
    expect(official).toContain("□ 향후 조치 계획");
    expect(official).toContain("서울종로경찰서 범죄예방대응과");
    expect(official).toContain("담당 핵심 6장 평균 68%");
    expect(official).toContain("  ○ ");
    expect(official).toContain("    - ");
    expect(official).toContain("개인·부서 평가나 징계 근거로 사용하지 않음");
  });
});

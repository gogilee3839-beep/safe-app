import { describe, expect, it } from "vitest";
import ORG0 from "@/content/data/ORG0.json";
import { buildAggregatePack, compareAggregates, parseAggregateInput, upsertAggregatePack } from "@/domain/aggregate";
import { exportWorkspaceBackup, parseBackupPayload } from "@/domain/backup";
import { countOrgDirectory, decodeOrgBuffer, findStation, mergeOrgDirectory, parseOrgCsv, type OrgDirectory } from "@/domain/org";
import { defaultReport, normalizeReport, reportToMarkdown } from "@/domain/report";
import { FMAP, QUICK_RISK_PRESETS, actionPresetsForFunc, defaultSignals, funcSignalCounts, normalizeSignals, riskPresetsForFunc, signalBriefingText, signalsText, summarizeSignals } from "@/domain/signal";
import { MemoryRepository } from "@/server/repositories/memory";
import { VersionConflictError } from "@/server/repositories/types";
import { WorkspaceService } from "@/server/services/workspace";

describe("P3 도메인: 안전 신호등", () => {
  it("기본 12개 관·국 46개 업무를 초기화하고 구 기능 ID 마이그레이션·집계를 수행한다", () => {
    const sig = defaultSignals();
    const sum0 = summarizeSignals(sig);
    expect(sum0.total).toBe(46);
    expect(sum0.set).toBe(0);
    expect(sum0.unset).toBe(46);

    sig.fm.lp1 = { who: "순찰1팀장", st: 2, rk: "야간 시야 불량", nx: "반사조끼 보급" };
    sig.fm.lp2 = { who: "순찰2팀장", st: 1, rk: "단독 출동 우려", nx: "2인 출동 점검" };
    sig.fm.ls1 = { who: "", st: 0, rk: "", nx: "" };
    sig.fx.push({ id: "x1", f: "lp", n: "심야 편의점 점검" });
    sig.fm.x1 = { who: "지구대장", st: 2, rk: "주취자 폭행", nx: "비상벨 확인" };

    const norm = normalizeSignals(sig);
    expect(norm.fx[0].f).toBe("cp");
    const sum = summarizeSignals(norm);
    expect(sum.total).toBe(47);
    expect(sum.set).toBe(4);
    expect(sum.counts).toEqual([1, 1, 2]);
    expect(sum.whoCount).toBe(3);
    expect(sum.urgent).toHaveLength(2);
    expect(funcSignalCounts(norm, "cp")).toEqual([1, 1, 2, 6]);

    const txt = signalsText(norm, { org: "서울중부경찰서", sido: "서울", ps: "서울중부경찰서", lv: "경찰서" });
    expect(txt).toContain("서울중부경찰서");
    expect(txt).toContain("🔴 범죄예방대응국 › 도보·차량 순찰 (담당: 순찰1팀장)");
    expect(txt).toContain("심야 편의점 점검");
  });

  it("1분 안전 브리핑 텍스트와 현장 단골 위험 프리셋을 제공한다", () => {
    expect(QUICK_RISK_PRESETS.length).toBeGreaterThanOrEqual(5);

    const emptySig = defaultSignals();
    const emptyBrief = signalBriefingText(emptySig, { org: "서울중부경찰서" });
    expect(emptyBrief).toContain("■ [1분 안전 브리핑] 서울중부경찰서");
    expect(emptyBrief).toContain("현재 표시된 위험 항목이 없습니다");

    const sig = defaultSignals();
    sig.fm.lp1 = { who: "순찰1팀", st: 2, rk: "야간 교대·인계 누락", nx: "인계 체크표 확인" };
    sig.fm.tr1 = { who: "", st: 1, rk: "현장 시야·동선 불량", nx: "" };
    const brief = signalBriefingText(sig, { org: "서울중부경찰서", lv: "경찰서" });

    expect(brief).toContain("[바로 손봐야 함 — 최우선 조치]");
    expect(brief).toContain("범죄예방대응국 › 도보·차량 순찰 (담당: 순찰1팀) / 위험: 야간 교대·인계 누락 / 조치: 인계 체크표 확인");
    expect(brief).toContain("[빈틈 있음 — 주의·개선]");
    expect(brief).toContain("위험: 현장 시야·동선 불량 / 조치: 미입력");
  });

  it("12개 전 관·국 맞춤 위험 칩과 현장 조치 칩을 제공한다", () => {
    for (const f of FMAP) {
      expect(riskPresetsForFunc(f[0]).length).toBeGreaterThanOrEqual(4);
      expect(actionPresetsForFunc(f[0]).length).toBe(6);
    }
    expect(riskPresetsForFunc("lp")).toEqual(riskPresetsForFunc("cp"));
    expect(actionPresetsForFunc("lt")[0]).toContain("야간 단속");
  });
});

describe("P3 도메인: 취합·비교", () => {
  const dir = ORG0 as unknown as OrgDirectory;

  it("우리 관서 취합 패킷은 민감 정보(who·rk·nx)를 제외한다", () => {
    const sig = defaultSignals();
    sig.fm.lp1 = { who: "홍길동", st: 2, rk: "대외비 위험 메모", nx: "내부 조치" };
    const pack = buildAggregatePack({
      meta: { org: "을지지구대", who: "김담당", date: "2026-11-28", sido: "서울", lv: "지구대·파출소", ps: "서울중부경찰서", sub: "을지지구대", dept: "", fn: "지역경찰(지구대·파출소)", fns: [] },
      learned: { "1": true, "2": true },
      chapters: {},
      signals: sig,
    });

    const json = JSON.stringify(pack);
    expect(pack.k).toBe("police-agg-v1");
    expect(pack.fm.lp1).toBe(2);
    expect(pack.ln).toBe(2);
    expect(json).not.toContain("홍길동");
    expect(json).not.toContain("대외비 위험 메모");
    expect(json).not.toContain("김담당");
  });

  it("원본 HTML 백업 문자열도 취합 패킷으로 파싱하고 관서·경찰서·시도청별로 비교한다", () => {
    const legacyRaw = JSON.stringify({
      v: 1,
      meta: { org: "광희지구대", sido: "서울", lv: "지구대·파출소", ps: "중부서", date: "2026-11-28" },
      learn: { 1: 1, 5: 1 },
      fm: { lp1: { who: "비밀", st: 2, rk: "비밀위험", nx: "" }, tr1: { who: "", st: 1, rk: "", nx: "" } },
      fx: [],
      ch: {},
    });
    const p1 = parseAggregateInput(legacyRaw);
    expect(p1).not.toBeNull();
    expect(p1!.org).toBe("광희지구대");
    expect(p1!.fm.lp1).toBe(2);
    expect(p1!.ln).toBe(2);

    const p2 = parseAggregateInput(
      JSON.stringify({
        k: "police-agg-v1",
        org: "을지지구대",
        sido: "서울",
        lv: "지구대·파출소",
        ps: "서울중부경찰서",
        fn: "",
        date: "2026-11-28",
        fm: { lp1: 2, lp2: 0 },
        fx: [],
        ln: 4,
        pr: Array(16).fill(50),
      }),
    )!;

    let packs = upsertAggregatePack([], p1!);
    packs = upsertAggregatePack(packs, p2);
    expect(packs).toHaveLength(2);

    // 같은 관서·날짜 재삽입 시 중복 대신 갱신
    packs = upsertAggregatePack(packs, { ...p2, ln: 6 });
    expect(packs).toHaveLength(2);

    const byPs = compareAggregates(packs, "ps", dir);
    // "중부서"와 "서울중부경찰서" 모두 findStation으로 "서울중부경찰서" 하나로 묶여야 함
    expect(byPs.columns).toHaveLength(1);
    expect(byPs.columns[0].header).toBe("서울중부경찰서");
    expect(byPs.columns[0].byFunc.cp[2]).toBe(2);
    expect(byPs.funcRank[0].funcId).toBe("cp");
    expect(byPs.urgentItems[0].orgs).toHaveLength(2);
    expect(byPs.columns[0].inspectionRate).toBeGreaterThan(0);
    expect(byPs.columns[0].discoveryCount).toBe(1.5);
    expect(byPs.columns[0].actionToolAvg).toBe(25);
    expect(byPs.text).toContain("경찰서별");

    const bySido = compareAggregates(packs, "sido", dir);
    expect(bySido.columns[0].header).toBe("서울경찰청");
  });
});

describe("P3 도메인: 백업 및 원본 HTML 호환", () => {
  it("원본 HTML 백업(S)을 새 스키마로 변환하고 다시 앱 백업으로 내보낸다", async () => {
    const repo = new MemoryRepository();
    const svc = new WorkspaceService(repo);
    const p = await repo.createProfile("담당자 1");

    const legacyHtmlBackup = {
      v: 1,
      meta: { org: "서울강남경찰서", who: "박경위", date: "2026-11-20", sido: "서울", lv: "경찰서", ps: "", fn: "생활안전" },
      learn: { "1": true, "10": true },
      ch: {
        "1": { self: [5, 4, 4, 4, 4, 4, 4, 4, 4], oth: [3, 3, 3, 3, 3, 3, 3, 3, 3], tasks: [{ n: "순찰 계획", q: 2, u: 0, h: "4" }], bel: [0, 1, 0, 1, 0, 1], inv: [] },
      },
      fm: { ls1: { who: "생활안전계", st: 2, rk: "야간 순찰 공백", nx: "노선 조정" } },
      fx: [{ id: "xcustom1", f: "ls", n: "어린이보호구역 합동점검" }],
      aggMode: "ps",
      agg: [{ k: "police-agg-v1", org: "역삼지구대", sido: "서울", lv: "지구대·파출소", ps: "서울강남경찰서", fn: "", date: "2026-11-20", fm: { lp1: 1 }, fx: [], ln: 3, pr: Array(16).fill(10) }],
      rp: { ti: "원본 보고서 제목", who: "1조", ai: "Claude", url: "test.html", com: "공통", pol: "경찰판", ch: { "1": { p: "프롬프트1", r: "결과1", m: "수정1" } } },
    };

    const res = await svc.importBackup(p.id, JSON.stringify(legacyHtmlBackup));
    expect(res).toEqual({ source: "legacy-html", chapterCount: 1 });

    const ws = await repo.getWorkspace(p.id);
    expect(ws.meta.org).toBe("서울강남경찰서");
    expect(ws.meta.ps).toBe("서울강남경찰서");
    expect(ws.meta.lv).toBe("경찰서");
    expect(ws.learned["1"]).toBe(true);
    expect(ws.signals?.fm.ls1.st).toBe(2);
    expect(ws.signals?.fx).toHaveLength(1);
    expect(ws.aggregate?.mode).toBe("ps");
    expect(ws.aggregate?.packs).toHaveLength(1);
    expect(ws.report?.ti).toBe("원본 보고서 제목");
    expect(ws.report?.ch["1"].p).toBe("프롬프트1");

    // 다시 앱 포맷으로 내보내고 파싱해도 동일한 결과
    const exported = exportWorkspaceBackup(ws);
    expect(exported.format).toBe("police-safety-platform-v1");
    const reparsed = parseBackupPayload(JSON.stringify(exported));
    expect(reparsed?.source).toBe("app-v1");
    expect(reparsed?.meta.org).toBe("서울강남경찰서");
    expect(reparsed?.signals.fm.ls1.st).toBe(2);

    // 종합 결과 텍스트에 신호등 요약이 포함되어야 함
    const sumText = await svc.summaryText(p.id, p.name);
    expect(sumText).toContain("■ 업무별 안전 신호등");
    expect(sumText).toContain("범죄예방·지역 순찰 계획");

    // 전체 초기화
    await svc.resetWorkspace(p.id);
    const afterReset = await repo.getWorkspace(p.id);
    expect(afterReset.meta.org).toBe("");
    expect(Object.keys(afterReset.chapters)).toHaveLength(0);
    expect(afterReset.signals?.fm.ls1.st).toBe(-1);
  });
});

describe("P3 도메인: 프롬프트 보고서", () => {
  it("초기 시드를 채우고 Markdown으로 내보낸다", () => {
    const def = defaultReport();
    expect(def.com.length).toBeGreaterThan(50);
    expect(def.pol.length).toBeGreaterThan(50);
    expect(def.ch["1"].p.length).toBeGreaterThan(20);

    const norm = normalizeReport({ ti: "테스트 보고서", who: "홍길동", ch: { "1": { p: "P1", r: "R1", m: "M1" } } });
    const md = reportToMarkdown(norm, "2026-11-28");
    expect(md).toContain("# 테스트 보고서");
    expect(md).toContain("제출자: 홍길동");
    expect(md).toContain("### 1장 안전 인식의 정의");
    expect(md).toContain("P1");
    expect(md).toContain("## 경찰청판 개발 기록");
  });
});

describe("P3 도메인: 조직 목록 CSV 파싱·병합", () => {
  it("공공데이터 CSV를 파싱해 기존 ORG0에 병합하고 정식 명칭을 찾는다", () => {
    const base = ORG0 as unknown as OrgDirectory;
    const csv = [
      "시도청,경찰서명,관서명,구분",
      "서울특별시경찰청,서울중부경찰서,신설테스트지구대,지구대",
      "경기도남부경찰청,수원신설,광교테스트,파출소",
      "서울특별시경찰청,서울중부경찰서,임시치안센터,치안센터",
    ].join("\r\n");

    const decoded = decodeOrgBuffer(new TextEncoder().encode("\uFEFF" + csv));
    const parsed = parseOrgCsv(decoded);
    expect(parsed).not.toBeNull();
    expect(parsed!.stations).toBe(2);
    expect(parsed!.subUnits).toBe(2); // 치안센터 제외

    const merged = mergeOrgDirectory(base, parsed!, "경찰청_테스트_2026.csv");
    expect(merged.base).toBe(false);
    expect(merged.src).toContain("경찰청_테스트_2026");
    expect(findStation(merged, "경기남부", "수원신설")).toBe("수원신설경찰서");
    expect(merged.d["경기남부"]["수원신설경찰서"]).toEqual([["광교테스트파출소", "파출소"]]);

    const cBase = countOrgDirectory(base);
    const cMerged = countOrgDirectory(merged);
    expect(cMerged.stations).toBe(cBase.stations + 1);
    expect(cMerged.subUnits).toBe(cBase.subUnits + 2);
  });
});

describe("P4 보강: 신호등·보고서 낙관적 잠금(버전 충돌)", () => {
  it("신호등과 보고서 저장 시 구버전이면 VersionConflictError를 던지고 최신 버전을 반환한다", async () => {
    const repo = new MemoryRepository();
    const svc = new WorkspaceService(repo);
    const p = await repo.createProfile("담당자 1");

    const sig0 = await svc.getSignals(p.id);
    const sig1 = await svc.saveSignals(p.id, { fm: { ...sig0.fm, lp1: { who: "팀1", st: 2, rk: "위험", nx: "조치" } }, fx: [] }, sig0.version);
    expect(sig1.version).toBe(1);
    await expect(svc.saveSignals(p.id, { fm: sig0.fm, fx: [] }, 0)).rejects.toBeInstanceOf(VersionConflictError);

    const rep0 = await svc.getReport(p.id);
    const rep1 = await svc.saveReport(p.id, { ...rep0, ti: "변경1" }, rep0.version);
    expect(rep1.version).toBe(1);
    await expect(svc.saveReport(p.id, { ...rep0, ti: "충돌시도" }, 0)).rejects.toBeInstanceOf(VersionConflictError);
  });
});

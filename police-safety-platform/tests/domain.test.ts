import { describe, expect, it } from "vitest";
import { DEFAULT_CFG, resolveCfg } from "@/domain/config";
import { INVN, analyze1, ch01, gapLevel } from "@/domain/chapters/ch01";
import { averages5, ch05, grade5, lowest5, cycleMessage5 } from "@/domain/chapters/ch05";
import { ch09, evaluate9, record9, csv9, maxScore9 } from "@/domain/chapters/ch09";
import { band10, ch10, ranked10, warnings10, newRiskItem } from "@/domain/chapters/ch10";

const cfg = DEFAULT_CFG;

describe("config", () => {
  it("덮어쓴 값만 반영하고 모르는 키·잘못된 값은 버린다", () => {
    const c = resolveCfg({ rHi: 16, nope: 3, gapBig: "x" } as never);
    expect(c.rHi).toBe(16);
    expect(c.gapBig).toBe(DEFAULT_CFG.gapBig);
    expect("nope" in c).toBe(false);
  });
});

describe("1장", () => {
  it("빈 값 보정: 배열 길이를 맞춘다", () => {
    const d = ch01.normalize({ self: [3] });
    expect(d.self).toHaveLength(9);
    expect(d.inv).toHaveLength(INVN);
    expect(d.bel).toEqual(Array(6).fill(-1));
  });
  it("브랜드 갭과 사분면 비율을 계산한다", () => {
    const d = ch01.normalize({});
    d.self[0] = 5;
    d.oth[0] = 2;
    d.self[1] = 3;
    d.oth[1] = 4;
    d.tasks = [
      { n: "a", q: 2, u: 0, h: "3" },
      { n: "b", q: 1, u: 1, h: "7" },
    ];
    const R = analyze1(d);
    expect(R.top.map((x) => x.v)).toEqual([3, -1]);
    expect(gapLevel(3, cfg)[0]).toBe("bad");
    expect(R.q2Ratio).toBeCloseTo(30);
    expect(R.unexpRatio).toBeCloseTo(70);
    expect(ch01.toText(d, cfg)).toContain("Ⅱ분면 30%");
  });
  it("진행률은 0~1", () => {
    expect(ch01.progress(ch01.defaults(), cfg)).toBe(0);
    const d = ch01.defaults();
    d.self = Array(9).fill(3);
    expect(ch01.progress(d, cfg)).toBeGreaterThan(0);
  });
  it("예시 업무 5개", () => {
    expect(ch01.sample!(ch01.defaults()).tasks).toHaveLength(5);
  });
});

describe("5장", () => {
  it("요소 평균·등급·최저 요소", () => {
    const d = ch05.defaults();
    d.a.splice(0, 5, 5, 5, 5, 5, 5);
    d.a.splice(5, 5, 1, 2, 0, 0, 0);
    const a = averages5(d);
    expect(a[0]).toBe(5);
    expect(a[1]).toBe(1.5);
    expect(grade5(a[0], cfg)[1]).toBe("정착");
    expect(grade5(a[1], cfg)[1]).toBe("미비");
    expect(lowest5(a)[0].i).toBe(1);
  });
  it("검토 주기 문구", () => {
    expect(cycleMessage5([0, 0, 0, 0, 0, 0])).toContain("서면 안전 정책");
    expect(cycleMessage5([1, 0, 1, 0, 0, 0])).toContain("다음 단계");
    expect(cycleMessage5([1, 1, 0, 0, 0, 0])).toContain("목표와 세부 목표");
    expect(cycleMessage5([1, 1, 1, 1, 1, 1])).toContain("한 바퀴");
  });
});

describe("9장", () => {
  it("교재 3×3 매트릭스", () => {
    const d = ch09.normalize({ p: 2, s: 2, f: 0 });
    expect(evaluate9(d)!.score).toBe(3);
    expect(evaluate9(d)!.top).toBe(true);
    const e = ch09.normalize({ p: 0, s: 0, f: 2, up1: 1 });
    expect(evaluate9(e)!.bump).toBe(true);
    expect(evaluate9(e)!.score).toBe(1);
  });
  it("우리 조 척도: 점수 = 곱, 경계로 등급", () => {
    const d = ch09.normalize({ mode: 1, p: 4, s: 4, f: 2 });
    expect(maxScore9(d)).toBe(75);
    const r = evaluate9(d)!;
    expect(r.score).toBe(75);
    expect(r.G[1]).toBe("매우 높음");
  });
  it("단계 수를 줄이면 범위를 벗어난 선택은 해제", () => {
    const d = ch09.normalize({ mode: 1, p: 4, cu: { nP: 3 } });
    expect(d.p).toBe(-1);
  });
  it("이력 기록과 CSV 이스케이프", () => {
    const d = ch09.normalize({ task: '야간 "출동", 2인', p: 1, s: 1, f: 1, agree: 0, ctrl: "방검복" });
    const h = record9(d, "2026-11-28")!;
    expect(h.gl).toBe("2 주의하며 진행");
    d.hist.push(h);
    expect(csv9(d)).toContain('"야간 ""출동"", 2인"');
    expect(record9(ch09.defaults())).toBeNull();
  });
});

describe("10장", () => {
  it("점수 구간과 경고", () => {
    expect(band10(15, cfg)[0]).toBe("bad");
    expect(band10(8, cfg)[0]).toBe("warn");
    expect(band10(4, cfg)[0]).toBe("ok");
    const x = { ...newRiskItem(), n: "x", p: 4, i: 4, rs: 3 };
    const w = warnings10(x, cfg).map((y) => y[1]);
    expect(w).toContain("통제 수단 없음");
    expect(w).toContain("용납 불가 위험을 수용");
    expect(w).toContain("수용 근거 미기록");
  });
  it("우선순위는 점수 내림차순, 이름 없는 항목 제외", () => {
    const d = ch10.sample!(ch10.defaults());
    d.items.push(newRiskItem());
    const R = ranked10(d);
    expect(R).toHaveLength(6);
    expect(R[0].s).toBeGreaterThanOrEqual(R[1].s);
    expect(ch10.toText(d, cfg)).toContain("[위험 평가 8단계]");
  });
  it("선택 인덱스가 범위를 벗어나면 해제", () => {
    expect(ch10.normalize({ items: [], sel: 3 }).sel).toBe(-1);
  });
});

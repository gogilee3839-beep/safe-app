import { describe, expect, it } from "vitest";
import { CHAPTER_NOS } from "@/content/chapters";
import { FIELD_PRESETS } from "@/content/field-presets";
import { SAFETY_FUNCTIONS } from "@/content/functions";
import { getLearn } from "@/content/learn";
import { ch05 } from "@/domain/chapters/ch05";
import { ch09 } from "@/domain/chapters/ch09";
import { DEFAULT_CFG } from "@/domain/config";

describe("내실화 1단계: 전 장 경찰 사례·법령, 5·9장 예시, 기능별 현장 프리셋", () => {
  it("1~16장 전체 학습 탭에 경찰 사례와 관련 국내 법령이 1개 이상 모두 채워져 있다", () => {
    for (const no of CHAPTER_NOS) {
      const l = getLearn(no);
      expect(l.cases.length, `${no}장 cases`).toBeGreaterThanOrEqual(1);
      expect(l.laws.length, `${no}장 laws`).toBeGreaterThanOrEqual(1);
    }
  });

  it("5장과 9장에 경찰 관서 예시 데이터(sample)가 있고 진행률이 0보다 크다", () => {
    expect(typeof ch05.sample).toBe("function");
    const s5 = ch05.normalize(ch05.sample!(ch05.defaults()));
    expect(s5.hist.length).toBeGreaterThanOrEqual(2);
    expect(ch05.progress(s5, DEFAULT_CFG)).toBeGreaterThan(0.5);

    expect(typeof ch09.sample).toBe("function");
    const s9 = ch09.normalize(ch09.sample!(ch09.defaults()));
    expect(s9.task).toContain("출동");
    expect(s9.hist.length).toBeGreaterThanOrEqual(3);
    expect(ch09.progress(s9, DEFAULT_CFG)).toBeGreaterThan(0.5);
  });

  it("기능별 경찰 현장 프리셋 6종이 유효한 기능 ID와 9·10·12장 데이터를 가진다", () => {
    const validIds = new Set(SAFETY_FUNCTIONS.map((f) => f[0]));
    expect(FIELD_PRESETS).toHaveLength(6);
    for (const pr of FIELD_PRESETS) {
      expect(validIds.has(pr.funcId)).toBe(true);
      expect(pr.ch09.task.length).toBeGreaterThan(3);
      expect(pr.ch10.length).toBeGreaterThanOrEqual(2);
      expect(pr.ch12.steps.length).toBe(3);
    }
  });
});

import { describe, expect, it } from "vitest";
import { DEFAULT_CFG } from "@/domain/config";
import { CHAPTER_MODULES } from "@/domain/chapters/registry";
import { analyze2, ch02, deleteArtifact } from "@/domain/chapters/ch02";
import { addNode, analyze3, ch03, deleteNode, exportMap3, importMap3, pipe3 } from "@/domain/chapters/ch03";
import { ch04, objectiveWarnings, smartGrade } from "@/domain/chapters/ch04";
import { analyze6, ch06, whyCandidates } from "@/domain/chapters/ch06";
import { addExamples7, analyze7, ch07, deleteItem7 } from "@/domain/chapters/ch07";
import { analyze8, ch08, charterDoc } from "@/domain/chapters/ch08";
import { analyze11, ch11, week11 } from "@/domain/chapters/ch11";
import { ch12, rank12, score12, stepWarnings } from "@/domain/chapters/ch12";
import { ch13, guessType, importMandatory, objectiveWarnings13, verdict13 } from "@/domain/chapters/ch13";
import { ch14, gaps14, takeResponse } from "@/domain/chapters/ch14";
import { ch15, search15, transferOwner } from "@/domain/chapters/ch15";
import { gate16, move16, newCard16 } from "@/domain/chapters/ch16";

const cfg = DEFAULT_CFG;

describe("모든 장 공통", () => {
  it.each(Array.from({ length: 16 }, (_, i) => i + 1))("%i장: 빈 값·이상한 값도 보정하고, 진행률은 0~1", (n) => {
    const m = CHAPTER_MODULES[n];
    expect(m).toBeDefined();
    for (const raw of [undefined, null, 42, "x", [], {}, { foo: 1 }]) {
      const d = m.normalize(raw);
      const p = m.progress(d, cfg);
      expect(p).toBeGreaterThanOrEqual(0);
      expect(p).toBeLessThanOrEqual(1);
      expect(typeof m.toText(d, cfg)).toBe("string");
    }
    // 정규화는 멱등
    const once = m.normalize(m.defaults());
    expect(m.normalize(JSON.parse(JSON.stringify(once)))).toEqual(once);
  });

  it.each([2, 3, 4, 6, 8, 10, 11, 12, 13, 14, 15, 16])("%i장: 예시를 불러오면 진행률이 오른다", (n) => {
    const m = CHAPTER_MODULES[n];
    const d = m.sample!(m.defaults());
    expect(m.progress(m.normalize(d), cfg)).toBeGreaterThan(m.progress(m.defaults(), cfg));
    expect(m.toText(m.normalize(d), cfg)).toContain("(예시)");
  });
});

describe("2장", () => {
  it("말과 현실 불일치, 경고 신호 판정, 인공물 삭제 시 연결 정리", () => {
    let d = ch02.sample!(ch02.defaults());
    d.wf = d.wf.map((w, i) => ({ ...w, l: i < 3 ? 2 : -1 }));
    const R = analyze2(d, cfg);
    expect(R.pairs).toHaveLength(2);
    expect(R.st[0]).toBe("bad");
    d = deleteArtifact(d, 0);
    expect(d.val[0].l).toBe(-1);
    expect(d.val[1].l).toBe(0);
  });
});

describe("3장", () => {
  it("단절점·고립·리더십 거리·병목", () => {
    let d = ch03.defaults();
    d = addNode(addNode(addNode(addNode(d, "A", 0), "B", 1), "C", 2), "D", 3);
    const [a, b, c] = d.nodes.map((n) => n.id);
    d.links = [
      { a: b, b: a, bi: 0, f: 0, fq: 0, m: 5 },
      { a: c, b: b, bi: 0, f: 0, fq: 0, m: 45 },
    ];
    d.lead = a;
    const A = analyze3(d, cfg);
    expect(A.ap.map((n) => n.n)).toEqual(["B"]);
    expect(A.iso.map((n) => n.n)).toEqual(["D"]);
    expect(A.dist![c]).toBe(2);
    expect(A.slow).toHaveLength(1);
    expect(A.far.map((n) => n.n)).toEqual(["D"]);
    const del = deleteNode(d, a);
    expect(del.lead).toBe(-1);
    expect(del.links).toHaveLength(1);
  });
  it("파이프라인 도달률과 맵 문자열 왕복", () => {
    const d = ch03.defaults();
    d.pipe = [
      { n: "1", l: "20" },
      { n: "2", l: "50" },
      { n: "3", l: "" },
    ];
    const P = pipe3(d);
    expect(P.r).toBeCloseTo(0.4);
    expect(P.mx?.n).toBe("2");
    const s = ch03.sample!(ch03.defaults());
    const back = importMap3(ch03.defaults(), exportMap3(s))!;
    expect(back.nodes).toHaveLength(s.nodes.length);
    expect(importMap3(d, "not json")).toBeNull();
  });
});

describe("4장", () => {
  it("세부 목표 자동 점검과 SMART 등급", () => {
    expect(objectiveWarnings({ t: "무사고를 달성한다", o: "", r: "", d: "", s: [0, 0, 0, 0, 0], lk: 0 })).toEqual(["숫자 없음", "기한 없음", "책임자 없음", "자원 없음", "사고 결과 지표"]);
    expect(smartGrade(5)[1]).toBe("실행 가능");
    expect(smartGrade(3)[1]).toBe("보완 필요");
    expect(ch04.normalize({ goals: [] }).goals).toHaveLength(1);
  });
});

describe("6장", () => {
  it("지연·PDCA·SWOT·피쉬본", () => {
    const d = ch06.sample!(ch06.defaults());
    d.sw.S = "a\nb";
    d.fb.cats[0][1] = "x\ny\nz";
    const R = analyze6(d);
    expect(R.T).toHaveLength(4);
    expect(R.od.length).toBeGreaterThanOrEqual(1);
    expect(R.swn[0]).toBe(2);
    expect(R.top.n).toBe("사람");
    expect(whyCandidates(d)).toContain("사람 · x");
  });
});

describe("7장", () => {
  it("권한 없는 책임과 예시 연결", () => {
    const d = ch07.defaults();
    d.lv[0].items = [{ t: "책임 A", k: 0, l: -1, ind: 0 }];
    let A = analyze7(d);
    expect(A[0].w.map((w) => w[1])).toContain("권한 없는 책임");
    expect(A[0].w.map((w) => w[1])).toContain("최고 리더십의 책임성 없음");
    const l = addExamples7(d.lv[0], 0);
    expect(l.items.filter((x) => x.k !== 0).every((x) => x.l === 1)).toBe(true);
    d.lv[0] = l;
    A = analyze7(d);
    expect(A[0].n).toBe(5);
    expect(deleteItem7(l, 1).items.every((x) => x.l !== 1)).toBe(true);
  });
});

describe("8장", () => {
  it("헌장 답변 수·지연·문서", () => {
    const d = ch08.sample!(ch08.defaults());
    const A = analyze8(d, cfg);
    expect(A.q).toBeGreaterThanOrEqual(9);
    expect(A.late).toBeGreaterThanOrEqual(1);
    expect(charterDoc(d.ct)).toContain("보건안전 협의회 헌장");
  });
});

describe("11장", () => {
  it("주는 월요일부터, 빠진 근무 전 검토를 찾는다", () => {
    const w = week11("2026-11-28");
    expect(w[0]).toBe("2026-11-23");
    expect(w[6]).toBe("2026-11-29");
    const d = ch11.normalize({ date: "2026-11-28", days: { "2026-11-23": { br: { msg: "x" } } } });
    const A = analyze11(d, "2026-11-28");
    expect(A.miss.filter((m) => m[1] === "br").map((m) => m[0])).toEqual(["2026-11-24", "2026-11-25", "2026-11-26", "2026-11-27"]);
  });
});

describe("12장", () => {
  it("우선순위 점수와 단계 경고", () => {
    const d = ch12.sample!(ch12.defaults());
    expect(score12(d.jobs[0], cfg)).toBe(5 + 4 + 0 + 3);
    expect(rank12(d, cfg)[0].j.n).toContain("심야 주취자");
    expect(stepWarnings({ ...d.jobs[0].steps[0], ctl: "" }, cfg).map((w) => w[1])).toContain("통제 수단 없음");
  });
});

describe("13장", () => {
  it("메이거 트리 판정과 목표 점검", () => {
    const P = (a: Partial<Record<"k" | "d" | "o" | "c" | "b", number>>) => ({ ...ch13.defaults(), ...{ t: "", who: "", nt: "", ty: -1, tg: [], me: [], obj: [], a: { k: -1, d: -1, o: -1, c: -1, b: -1, ...a } } });
    expect(verdict13(P({ k: 0, d: 0 }))!.code).toBe("ft");
    expect(verdict13(P({ k: 0, d: 1, o: 0 }))!.code).toBe("pr");
    expect(verdict13(P({ k: 0, d: 1, o: 1 }))!.code).toBe("fb");
    expect(verdict13(P({ k: 1, c: 0, b: 1 }))!.rec).toHaveLength(2);
    expect(verdict13(P({ k: 1 }))).toBeNull();
    expect(objectiveWarnings13({ c: "a", b: "중요성을 이해한다", s: "3분 이내" }).map((w) => w[1])[0]).toContain("관찰하기 어려운 동사");
    expect(guessType("신규 전입자 오리엔테이션")).toBe(0);
    expect(guessType("재난대응 안전한국훈련")).toBe(4);
    expect(guessType("사격 훈련")).toBe(-1);
    const d = importMandatory({ ...ch13.defaults(), man: "사격 훈련\n사격 훈련\n재난대응 훈련" });
    expect(d.ml).toHaveLength(2);
  });
});

describe("14장", () => {
  it("응답 저장과 갭", () => {
    let d = ch14.defaults();
    expect(takeResponse(d)).toBeNull();
    d = { ...d, cur: { g: 0, a: [5] } };
    d = takeResponse(d)!;
    expect(d.resp).toHaveLength(1);
    const s = ch14.sample!(ch14.defaults());
    const G = gaps14(s, cfg);
    expect(G.length).toBeGreaterThan(0);
    expect(G.some((g) => g.k === "pg")).toBe(true);
  });
});

describe("15장", () => {
  it("검색과 인계", () => {
    const d = ch15.sample!(ch15.defaults());
    expect(search15({ ...d, f: { ...d.f, tag: "지구대" } })).toHaveLength(2);
    expect(search15({ ...d, f: { ...d.f, q: "폭염" } })).toHaveLength(1);
    const r = transferOwner({ ...d, ho: { who: "경무계 안전 담당", to: "새 담당", dt: "" } });
    expect(r.count).toBe(2);
    expect(r.next.docs.filter((x) => x.own === "새 담당")).toHaveLength(2);
  });
});

describe("16장", () => {
  it("단계 이동 조건", () => {
    const x = { ...newCard16(), t: "t" };
    expect(gate16(x, 1, cfg)).toContain("출처");
    const d = { cards: [{ ...x, src: "s" }], sel: -1 };
    let r = move16(d, 0, 1, cfg);
    expect(r.error).toBeUndefined();
    r = move16(r.next, 0, 2, cfg);
    expect(r.error).toContain("사실 확인");
    expect(r.next.sel).toBe(0);
  });
});

import { describe, expect, it } from "vitest";
import type { Ch6Data } from "@/domain/chapters/ch06";
import type { Ch10Data } from "@/domain/chapters/ch10";
import type { Ch12Data } from "@/domain/chapters/ch12";
import type { Ch15Data } from "@/domain/chapters/ch15";
import { WorkflowTransferSchema } from "@/domain/workflow";
import { MemoryRepository } from "@/server/repositories/memory";
import { WorkspaceService } from "@/server/services/workspace";

describe("내실화 2단계: 도구 간 원클릭 데이터 이관(Workflow Transfer)", () => {
  it("유효하지 않은 이관 요청은 스키마 검증에서 거부한다", () => {
    expect(
      WorkflowTransferSchema.safeParse({
        kind: "ch09_to_ch10",
        taskName: "야간 음주단속",
        p: 6,
        s: 3,
      }).success,
    ).toBe(false);

    expect(
      WorkflowTransferSchema.safeParse({
        kind: "signal_to_ch06",
        funcName: "지역경찰",
        taskName: "",
      }).success,
    ).toBe(false);
  });

  it("안전 신호등, 9장, 10장, 16장의 데이터를 6·10·12·15장으로 이관하고 중복 등록을 방지한다", async () => {
    const repo = new MemoryRepository();
    const svc = new WorkspaceService(repo);
    const [profile] = await svc.ensureProfiles();

    // 1. signal_to_ch10
    const r1 = await svc.transfer(profile.id, {
      kind: "signal_to_ch10",
      funcName: "지역경찰",
      taskName: "야간 112 단독 출동",
      owner: "순찰1팀",
      note: "피습 우려 / 2인 출동 전환",
      riskP: 4,
      riskS: 4,
    });
    expect(r1).toMatchObject({
      added: true,
      duplicate: false,
      targetChapter: 10,
      label: "[지역경찰] 야간 112 단독 출동",
      version: 1,
    });

    // 동일 항목 중복 이관 차단
    const r1Dup = await svc.transfer(profile.id, {
      kind: "signal_to_ch10",
      funcName: "지역경찰",
      taskName: "야간 112 단독 출동",
    });
    expect(r1Dup).toMatchObject({
      added: false,
      duplicate: true,
      targetChapter: 10,
      version: 1,
    });

    // 2. ch09_to_ch10 (같은 10장 버전이 1 -> 2로 증가해야 함)
    const r2 = await svc.transfer(profile.id, {
      kind: "ch09_to_ch10",
      taskName: "심야 주취자 대응",
      owner: "생활안전과",
      p: 5,
      s: 4,
      ctrl: "테이저건·방검복 사전 착용",
    });
    expect(r2).toMatchObject({ added: true, targetChapter: 10, version: 2 });

    const ch10 = (await svc.getChapter(profile.id, 10)).data as Ch10Data;
    expect(ch10.items).toHaveLength(2);
    expect(ch10.items[0]).toMatchObject({
      n: "[지역경찰] 야간 112 단독 출동",
      p: 4,
      i: 4,
      dep: "순찰1팀",
    });
    expect(ch10.items[1]).toMatchObject({
      n: "심야 주취자 대응",
      p: 5,
      i: 4,
      ctl: "테이저건·방검복 사전 착용",
    });

    // 3. signal_to_ch06 & ch10_to_ch06
    const r3 = await svc.transfer(profile.id, {
      kind: "signal_to_ch06",
      funcName: "교통",
      taskName: "고속도로 갓길 추돌 예방",
      owner: "교통안전계",
      nextAction: "LED 경광봉·불꽃신호기 배부",
    });
    const r4 = await svc.transfer(profile.id, {
      kind: "ch10_to_ch06",
      itemName: "심야 주취자 대응",
      owner: "생활안전과",
      ctl: "2인 1조 출동 원칙",
    });
    const r4Dup = await svc.transfer(profile.id, {
      kind: "ch10_to_ch06",
      itemName: "심야 주취자 대응",
    });
    expect(r3).toMatchObject({ added: true, targetChapter: 6, version: 1 });
    expect(r4).toMatchObject({ added: true, targetChapter: 6, version: 2 });
    expect(r4Dup).toMatchObject({ added: false, duplicate: true, targetChapter: 6, version: 2 });

    const ch06 = (await svc.getChapter(profile.id, 6)).data as Ch6Data;
    expect(ch06.tasks.map((t) => t.t)).toEqual([
      "[교통] 고속도로 갓길 추돌 예방",
      "심야 주취자 대응",
    ]);

    // 4. ch09_to_ch12 & ch10_to_ch12
    const r5 = await svc.transfer(profile.id, {
      kind: "ch09_to_ch12",
      taskName: "경비 집회 차벽 설치",
      owner: "경비과",
      ctrl: "지휘관 수신호 체계 통일",
    });
    const r6 = await svc.transfer(profile.id, {
      kind: "ch10_to_ch12",
      itemName: "압수물 화학물질 취급",
      owner: "과학수사계",
      ctl: "방독면·보호장갑 착용 점검",
    });
    const r6Dup = await svc.transfer(profile.id, {
      kind: "ch10_to_ch12",
      itemName: "압수물 화학물질 취급",
    });
    expect(r5).toMatchObject({ added: true, targetChapter: 12, version: 1 });
    expect(r6).toMatchObject({ added: true, targetChapter: 12, version: 2 });
    expect(r6Dup).toMatchObject({ added: false, duplicate: true, targetChapter: 12, version: 2 });

    const ch12 = (await svc.getChapter(profile.id, 12)).data as Ch12Data;
    expect(ch12.jobs).toHaveLength(2);
    expect(ch12.jobs[0].steps[0].ctl).toBe("지휘관 수신호 체계 통일");
    expect(ch12.jobs[1].team).toBe("과학수사계");

    // 5. ch16_to_ch15
    const r7 = await svc.transfer(profile.id, {
      kind: "ch16_to_ch15",
      title: "야간 순찰 삼중 방호 수칙 교훈",
      src: "경찰청 안전보건 지침",
      url: "https://example.go.kr/guide",
      tags: "#순찰 #야간",
      sum: "삼각대 설치 및 경광조끼 상시 착용",
      dep: "생활안전과",
      own: "경위 홍길동",
    });
    const r7Dup = await svc.transfer(profile.id, {
      kind: "ch16_to_ch15",
      title: "야간 순찰 삼중 방호 수칙 교훈",
    });
    expect(r7).toMatchObject({ added: true, targetChapter: 15, version: 1 });
    expect(r7Dup).toMatchObject({ added: false, duplicate: true, targetChapter: 15, version: 1 });

    const ch15 = (await svc.getChapter(profile.id, 15)).data as Ch15Data;
    expect(ch15.docs).toHaveLength(1);
    expect(ch15.docs[0]).toMatchObject({
      t: "야간 순찰 삼중 방호 수칙 교훈",
      v: 1,
      dep: "생활안전과",
      own: "경위 홍길동",
    });
  });
});

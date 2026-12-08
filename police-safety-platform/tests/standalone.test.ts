import { describe, expect, it } from "vitest";
import { ApiError, createLocalApiHandler } from "@/standalone/local-api";
import { LocalStorageRepository, type StorageLike } from "@/standalone/local-repo";
import type { SignalsRecord } from "@/domain/signal";
import type { WorkspaceView } from "@/domain/workspace";

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      map.set(k, v);
    },
  };
}

describe("Standalone 저장소 및 내장 API", () => {
  it("LocalStorageRepository는 새 인스턴스로 다시 읽어도 프로필·장·점검·보고서를 보존한다", async () => {
    const storage = createMemoryStorage();
    const repo1 = new LocalStorageRepository(storage);
    const profiles = await repo1.ensureDefaultProfile("담당자 1");
    expect(profiles).toHaveLength(1);
    const p1 = profiles[0];
    repo1.setActiveProfileId(p1.id);

    await repo1.updateWorkspace(p1.id, { meta: { org: "서울강남경찰서", sido: "서울", lv: "경찰서" } });
    await repo1.saveChapter(p1.id, 1, { brand: "예방 중심" }, 0);
    const sig = await repo1.addSignalItem(p1.id, "cp", "야간 순찰 점검");
    expect(sig.fx).toHaveLength(1);

    const repo2 = new LocalStorageRepository(storage);
    expect(repo2.getActiveProfileId()).toBe(p1.id);
    const ws = await repo2.getWorkspace(p1.id);
    expect(ws.meta.org).toBe("서울강남경찰서");
    expect(ws.chapters[1]?.version).toBe(1);
    expect(ws.signals?.fx[0]?.n).toBe("야간 순찰 점검");
  });

  it("createLocalApiHandler가 전체 API 라우트를 서버 없이 처리한다", async () => {
    const storage = createMemoryStorage();
    const repo = new LocalStorageRepository(storage);
    const { request } = createLocalApiHandler(repo);

    // 1. workspace & PATCH
    const v0 = await request<WorkspaceView>("/api/workspace");
    expect(v0.profiles).toHaveLength(1);
    await request("/api/workspace", {
      method: "PATCH",
      json: { meta: { sido: "서울", ps: "서울중부경찰서", org: "서울중부경찰서", fn: "범죄예방대응국" } },
    });

    // 2. demo
    const demoRes = await request<{ org: string }>("/api/demo", { method: "POST" });
    expect(demoRes.org).toBe("서울종로경찰서 범죄예방대응과");

    // 3. signals (GET / PUT / 409 conflict / items POST & DELETE)
    const sig0 = await request<SignalsRecord>("/api/signals");
    const sig1 = await request<SignalsRecord>("/api/signals", {
      method: "PUT",
      json: {
        fm: { ...sig0.fm, lp1: { who: "순찰팀", st: 2, rk: "야간 교대·인계 누락", nx: "1분 인계 체크표" } },
        fx: sig0.fx,
        version: sig0.version,
      },
    });
    expect(sig1.version).toBe(sig0.version + 1);

    await expect(
      request("/api/signals", {
        method: "PUT",
        json: { fm: sig0.fm, version: sig0.version },
      }),
    ).rejects.toMatchObject({ status: 409, code: "conflict" } satisfies Partial<ApiError>);

    const addedItem = await request<SignalsRecord>("/api/signals/items", {
      method: "POST",
      json: { funcId: "cp", name: "심야 취약지 순찰" },
    });
    const customId = addedItem.fx[0]?.id;
    expect(customId).toBeTruthy();
    const afterDel = await request<SignalsRecord>(`/api/signals/items?id=${encodeURIComponent(customId)}`, {
      method: "DELETE",
    });
    expect(afterDel.fx).toHaveLength(0);

    // 4. chapters & workflow transfer
    const ch10Before = await request<{ data: unknown; version: number }>("/api/chapters/10");
    await request("/api/chapters/10/sample", { method: "POST", json: { version: ch10Before.version } });
    const ch10Text = await request<{ text: string }>("/api/chapters/10/text");
    expect(ch10Text.text.length).toBeGreaterThan(0);

    const transferRes = await request<{ added: boolean; targetChapter: number }>("/api/workflow/transfer", {
      method: "POST",
      json: {
        kind: "signal_to_ch06",
        funcName: "범죄예방대응국",
        taskName: "도보·차량 순찰",
        owner: "순찰팀",
        nextAction: "2인 1조 점검",
      },
    });
    expect(transferRes.targetChapter).toBe(6);

    // 5. summary & content
    const summary = await request<{ meta: { org: string }; chapters: unknown[] }>("/api/summary");
    expect(summary.meta.org).toBe("서울종로경찰서 범죄예방대응과");
    expect(summary.chapters.length).toBeGreaterThan(0);

    const learn1 = await request<{ title?: string }>("/api/content/learn/1");
    expect(learn1).toBeTruthy();
    const manual1 = await request<{ what: string }>("/api/content/manual/1");
    expect(manual1.what.length).toBeGreaterThan(0);

    // 6. backup export / reset / import
    const exported = await request<{ json: string }>("/api/backup");
    await request("/api/backup", { method: "DELETE" });
    const afterReset = await request<WorkspaceView>("/api/workspace");
    expect(afterReset.meta.org).toBe("");

    await request("/api/backup", { method: "POST", json: { payload: exported.json } });
    const afterRestore = await request<WorkspaceView>("/api/workspace");
    expect(afterRestore.meta.org).toBe("서울종로경찰서 범죄예방대응과");

    // 7. aggregate
    const pack = await request<{ json: string }>("/api/aggregate/pack");
    await request("/api/aggregate/packs?all=1", { method: "DELETE" });
    await request("/api/aggregate/packs", { method: "POST", json: { text: pack.json } });
    const comp = await request<{ columns: unknown[] }>("/api/aggregate/compare");
    expect(comp.columns.length).toBe(1);

    // 8. report & org & profiles/session
    const rep = await request<{ ti: string; who: string; ai: string; url: string; com: string; pol: string; ch: Record<string, unknown>; version: number }>("/api/report");
    await request("/api/report", {
      method: "PUT",
      json: { ti: "테스트 보고서", who: rep.who, ai: rep.ai, url: rep.url, com: rep.com, pol: rep.pol, ch: rep.ch, version: rep.version },
    });
    const md = await request<{ markdown: string }>("/api/report/markdown");
    expect(md.markdown).toContain("테스트 보고서");

    const orgRes = await request<{ d: Record<string, Record<string, unknown[]>> }>("/api/org");
    expect(Object.keys(orgRes.d).length).toBeGreaterThan(0);
    await request("/api/org", {
      method: "POST",
      json: { files: [{ name: "extra.csv", text: "시도청,경찰서,관서명\n서울청,테스트경찰서,테스트지구대" }] },
    });
    const orgAfterReset = await request<{ base: boolean }>("/api/org", { method: "DELETE" });
    expect(orgAfterReset.base).toBe(true);

    const created = await request<{ id: string; name: string }>("/api/profiles", {
      method: "POST",
      json: { name: "담당자 2", inheritFromCurrent: true },
    });
    expect(created.name).toBe("담당자 2");
    await request(`/api/profiles/${created.id}`, { method: "PATCH", json: { name: "담당자 2-수정" } });
    await request("/api/session", { method: "POST", json: { profileId: created.id } });
    await request(`/api/profiles/${created.id}`, { method: "DELETE" });
    const listAfter = await request<{ id: string }[]>("/api/profiles");
    expect(listAfter).toHaveLength(1);
  });
});

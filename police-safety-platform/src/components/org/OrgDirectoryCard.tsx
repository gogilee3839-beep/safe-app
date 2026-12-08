"use client";
import { useRef, useState } from "react";
import { countOrgDirectory, findStation, sidoLabel, stationsOf, subUnitsOf, type OrgDirectory } from "@/domain/org";
import { setOrgDirectoryCache, useOrgDirectory } from "@/hooks/useOrgDirectory";
import { useWorkspace } from "@/stores/workspace";
import { toast } from "@/stores/toast";
import { Accordion, Button, Card, ConfirmButton, Pill, cx } from "@/components/ui";

export function OrgDirectoryCard() {
  const dir = useOrgDirectory();
  const meta = useWorkspace((s) => s.meta);
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  const counts = countOrgDirectory(dir);
  const sd = meta?.sido && meta.sido !== "본청" ? meta.sido : "";
  const mine = sd ? stationsOf(dir, sd) : [];
  const currentPs = sd ? findStation(dir, sd, meta?.ps || (meta?.lv === "경찰서" ? meta.org : "")) : "";

  const uploadFiles = async (files: FileList | null) => {
    if (!files || !files.length) return;
    setBusy(true);
    try {
      const fd = new FormData();
      Array.from(files).forEach((f) => fd.append("files", f));
      const res = await fetch("/api/org", { method: "POST", body: fd });
      const json = (await res.json()) as {
        ok: boolean;
        data?: { dir: OrgDirectory; okCount: number; failed: string[] };
        error?: { message: string };
      };
      if (!json.ok || !json.data) {
        toast(json.error?.message || "CSV를 읽지 못했습니다");
        return;
      }
      setOrgDirectoryCache(json.data.dir);
      const c = countOrgDirectory(json.data.dir);
      const failMsg = json.data.failed.length ? ` · 읽지 못한 파일: ${json.data.failed.join(", ")}` : "";
      toast(`${json.data.okCount}개 파일을 익혔습니다 · 경찰서 ${c.stations}곳, 지구대·파출소 ${c.subUnits}곳${failMsg}`);
    } catch {
      toast("CSV 업로드 중 오류가 났습니다");
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  const resetDir = async () => {
    setBusy(true);
    try {
      const res = await fetch("/api/org", { method: "DELETE" });
      const json = (await res.json()) as { ok: boolean; data?: OrgDirectory; error?: { message: string } };
      if (!json.ok || !json.data) {
        toast(json.error?.message || "초기화하지 못했습니다");
        return;
      }
      setOrgDirectoryCache(json.data);
      toast("기본 관서 목록(2025.12.31 기준)으로 되돌렸습니다");
    } catch {
      toast("초기화 중 오류가 났습니다");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card
      title="관서 목록 (경찰서·지구대·파출소)"
      desc="경찰청 공공데이터 CSV를 올리면 시도경찰청 → 경찰서 → 지구대·파출소 목록이 서버에 갱신되어 모든 담당자가 함께 씁니다."
    >
      {dir ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2 text-[14px]">
            <span>
              경찰서 <b className="tabular-nums">{counts.stations}</b>곳 · 지구대·파출소 <b className="tabular-nums">{counts.subUnits}</b>곳
            </span>
            <Pill tone={dir.base ? "mut" : "ok"}>{dir.base ? `기본 목록 (${dir.date})` : `${dir.date} 갱신`}</Pill>
          </div>
          {dir.src.length > 0 && <p className="text-[12px] text-mut">출처: {dir.src.join(", ")}</p>}

          {sd && (
            <Accordion title={`${sidoLabel(sd)} 소속 경찰서 ${mine.length}곳 보기`}>
              {mine.length ? (
                <div className="flex flex-wrap gap-1.5">
                  {mine.map((ps) => {
                    const n = subUnitsOf(dir, sd, ps).length;
                    const active = currentPs === ps;
                    return (
                      <span
                        key={ps}
                        className={cx(
                          "inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[12px]",
                          active ? "border-accent bg-accent-soft font-semibold text-accent" : "border-line bg-surface-2 text-ink",
                        )}
                      >
                        {ps}
                        {n > 0 && <span className="text-[11px] text-mut">{n}</span>}
                      </span>
                    );
                  })}
                </div>
              ) : (
                <p className="text-[13px] text-mut">이 시도경찰청 자료가 없습니다.</p>
              )}
            </Accordion>
          )}
        </div>
      ) : (
        <p className="text-[14px] text-mut">목록을 불러오는 중입니다…</p>
      )}

      <p className="mt-4 text-[12px] text-mut">
        목록이 바뀌면(신설·통폐합) 공공데이터포털(data.go.kr)의 ‘경찰청_전국 경찰서별 경찰관 현황’ 또는 ‘경찰청_전국 지구대 파출소 주소 현황’ CSV를 올려 갱신하세요.
        표 머리에 시도청·경찰서·관서명 열이 있으면 여러 파일을 한꺼번에 합칩니다.
      </p>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <input
          ref={inputRef}
          type="file"
          accept=".csv,text/csv"
          multiple
          className="hidden"
          onChange={(e) => uploadFiles(e.target.files)}
        />
        <Button variant="ghost" disabled={busy} onClick={() => inputRef.current?.click()}>
          {busy ? "처리 중…" : "CSV 파일 넣기"}
        </Button>
        {dir && !dir.base && (
          <ConfirmButton confirmLabel="한 번 더 누르면 기본 목록으로" onConfirm={resetDir}>
            기본 목록으로 되돌리기
          </ConfirmButton>
        )}
      </div>
      <p className="mt-2 text-[12px] text-mut">개인정보는 들어 있지 않으며 서버의 공용 관서 목록으로 저장됩니다.</p>
    </Card>
  );
}

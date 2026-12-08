"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { CHAPTER_MODULES } from "@/domain/chapters/registry";
import { useConflict } from "@/stores/conflict";
import { useWorkspace } from "@/stores/workspace";
import { toast } from "@/stores/toast";

const DEBOUNCE = 500;
const pendingKey = (profileId: string, no: number) => `psp-pending:${profileId}:${no}`;

interface Loaded<D> {
  data: D;
  version: number;
}

/**
 * 장 입력을 불러오고, 바뀌면 0.5초 뒤 서버에 저장한다.
 * - 화면은 update() 즉시 반영 (진행률도 즉시 계산)
 * - 오프라인이면 localStorage에 보관했다가 네트워크 복구·재진입 때 다시 보낸다
 * - 다른 창과 버전이 충돌하면 상단 배너에서 새로고침/덮어쓰기를 선택하게 한다
 */
export function useChapter<D>(no: number) {
  const mod = CHAPTER_MODULES[no];
  const profileId = useWorkspace((s) => s.current?.id);
  const epoch = useWorkspace((s) => s.epoch);
  const cfg = useWorkspace((s) => s.cfg);
  const setProgress = useWorkspace((s) => s.setProgress);
  const setSaveState = useWorkspace((s) => s.setSaveState);

  const [state, setState] = useState<Loaded<D> | null>(null);
  const ref = useRef<Loaded<D> | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const dirty = useRef(false);
  const inflight = useRef(false);
  const conflicted = useRef(false);
  const flushRef = useRef<() => Promise<void> | void>(() => {});
  const conflictKey = `ch:${no}`;

  const flush = useCallback(async () => {
    if (!profileId || !ref.current || !dirty.current || inflight.current || conflicted.current) return;
    inflight.current = true;
    dirty.current = false;
    const { data, version } = ref.current;
    setSaveState("saving");
    try {
      const r = await api<{ version: number; progress: number }>(`/api/chapters/${no}`, { method: "PUT", json: { data, version } });
      if (ref.current) ref.current = { ...ref.current, version: r.version };
      localStorage.removeItem(pendingKey(profileId, no));
      setProgress(no, r.progress);
      useConflict.getState().clear(conflictKey);
      setSaveState(dirty.current ? "saving" : "saved");
    } catch (e) {
      const err = e as ApiError;
      if (err.code === "conflict") {
        const cur = (err.extra?.current ?? {}) as { data?: unknown; version?: number };
        const serverData = mod.normalize(cur.data) as D;
        const serverVersion = cur.version ?? 0;
        conflicted.current = true;
        dirty.current = true;
        setSaveState("error");
        useConflict.getState().report({
          key: conflictKey,
          label: `${no}장 도구`,
          onReload: () => {
            const next = { data: serverData, version: serverVersion };
            ref.current = next;
            setState(next);
            setProgress(no, mod.progress(serverData, cfg));
            localStorage.removeItem(pendingKey(profileId, no));
            dirty.current = false;
            conflicted.current = false;
            setSaveState("saved");
            toast("서버의 최신 내용으로 새로고침했습니다");
          },
          onOverwrite: async () => {
            if (!ref.current) return;
            ref.current = { ...ref.current, version: serverVersion };
            conflicted.current = false;
            dirty.current = true;
            await flushRef.current();
            if (!conflicted.current) toast("내 입력으로 덮어썼습니다");
          },
        });
      } else {
        localStorage.setItem(pendingKey(profileId, no), JSON.stringify({ data, version }));
        dirty.current = true;
        setSaveState(err.code === "offline" ? "offline" : "error");
      }
    } finally {
      inflight.current = false;
      if (dirty.current && !conflicted.current && ref.current) {
        clearTimeout(timer.current);
        timer.current = setTimeout(() => flushRef.current(), DEBOUNCE * 4);
      }
    }
  }, [cfg, conflictKey, mod, no, profileId, setProgress, setSaveState]);

  useEffect(() => {
    flushRef.current = flush;
  }, [flush]);

  // 온라인 복구 시 대기 중인 저장 즉시 재시도
  useEffect(() => {
    const onOnline = () => {
      if (dirty.current && !conflicted.current) flushRef.current();
    };
    window.addEventListener("online", onOnline);
    return () => window.removeEventListener("online", onOnline);
  }, []);

  // 불러오기
  useEffect(() => {
    if (!profileId || !mod) return;
    let alive = true;
    conflicted.current = false;
    useConflict.getState().clear(conflictKey);
    (async () => {
      const r = await api<{ data: unknown; version: number }>(`/api/chapters/${no}`);
      if (!alive) return;
      let loaded: Loaded<D> = { data: mod.normalize(r.data) as D, version: r.version };
      // 오프라인에서 못 보낸 입력이 있으면 그걸 우선
      const raw = localStorage.getItem(pendingKey(profileId, no));
      if (raw) {
        try {
          const p = JSON.parse(raw) as Loaded<unknown>;
          if (p.version === r.version) {
            loaded = { data: mod.normalize(p.data) as D, version: r.version };
            dirty.current = true;
          } else localStorage.removeItem(pendingKey(profileId, no));
        } catch {
          localStorage.removeItem(pendingKey(profileId, no));
        }
      }
      ref.current = loaded;
      setState(loaded);
      if (dirty.current) flush();
    })().catch(() => toast("장 데이터를 불러오지 못했습니다"));
    return () => {
      alive = false;
    };
  }, [conflictKey, no, profileId, epoch, mod, flush]);

  // 화면을 떠날 때 남은 저장 처리 및 충돌 배너 정리
  useEffect(
    () => () => {
      clearTimeout(timer.current);
      if (!conflicted.current) flush();
      useConflict.getState().clear(conflictKey);
    },
    [conflictKey, flush],
  );

  const update = useCallback(
    (fn: (d: D) => D) => {
      if (!ref.current) return;
      const data = fn(ref.current.data);
      ref.current = { ...ref.current, data };
      setState(ref.current);
      setProgress(no, mod.progress(data, cfg));
      dirty.current = true;
      if (conflicted.current) return;
      setSaveState("saving");
      clearTimeout(timer.current);
      timer.current = setTimeout(flush, DEBOUNCE);
    },
    [cfg, flush, mod, no, setProgress, setSaveState],
  );

  /** 서버에서 예시 데이터로 채우기 */
  const loadSample = useCallback(async () => {
    if (!ref.current) return;
    clearTimeout(timer.current);
    if (!conflicted.current) await flush();
    const r = await api<{ data: unknown; version: number; progress: number }>(`/api/chapters/${no}/sample`, {
      method: "POST",
      json: { version: ref.current.version },
    });
    conflicted.current = false;
    useConflict.getState().clear(conflictKey);
    ref.current = { data: mod.normalize(r.data) as D, version: r.version };
    setState(ref.current);
    setProgress(no, r.progress);
    toast("예시를 불러왔습니다. 우리 내용으로 고쳐 쓰세요");
  }, [conflictKey, flush, mod, no, setProgress]);

  return { data: state?.data ?? null, update, loadSample, cfg };
}

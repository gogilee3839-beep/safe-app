"use client";
import { useEffect, useState } from "react";
import type { OrgDirectory } from "@/domain/org";
import { api } from "@/lib/api";

let cache: OrgDirectory | null = null;
let inflight: Promise<OrgDirectory> | null = null;
const listeners = new Set<(d: OrgDirectory) => void>();

function notify(d: OrgDirectory) {
  cache = d;
  listeners.forEach((fn) => fn(d));
}

export async function refreshOrgDirectory(): Promise<OrgDirectory> {
  inflight = api<OrgDirectory>("/api/org").then((d) => {
    inflight = null;
    notify(d);
    return d;
  });
  return inflight;
}

export function setOrgDirectoryCache(d: OrgDirectory) {
  notify(d);
}

/** 전국 경찰서·지구대·파출소 목록을 한 번만 불러와 공유한다 */
export function useOrgDirectory(): OrgDirectory | null {
  const [dir, setDir] = useState<OrgDirectory | null>(cache);
  useEffect(() => {
    listeners.add(setDir);
    if (!cache) {
      inflight ??= api<OrgDirectory>("/api/org").then((d) => {
        inflight = null;
        notify(d);
        return d;
      });
      inflight.then((d) => setDir(d)).catch(() => {});
    }
    return () => {
      listeners.delete(setDir);
    };
  }, []);
  return dir;
}

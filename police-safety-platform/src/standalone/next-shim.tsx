"use client";
import { useMemo, useSyncExternalStore, type AnchorHTMLAttributes, type MouseEvent } from "react";

function normalizeRoute(input: string): { route: string; anchor: string } {
  const cleaned = input.startsWith("#/") ? input.slice(1) : input;
  const hashIdx = cleaned.indexOf("#");
  const rawRoute = hashIdx >= 0 ? cleaned.slice(0, hashIdx) : cleaned;
  const anchor = hashIdx >= 0 ? cleaned.slice(hashIdx + 1) : "";
  const route = rawRoute.startsWith("/") ? rawRoute : `/${rawRoute}`;
  return { route, anchor };
}

function readInitialRoute(): string {
  if (typeof window === "undefined") return "/";
  const h = window.location.hash;
  if (h.startsWith("#/")) return normalizeRoute(h).route;
  return "/";
}

let currentRoute = readInitialRoute();
const listeners = new Set<() => void>();
let listenerAttached = false;

function notify() {
  for (const fn of listeners) fn();
}

function ensureHashListener() {
  if (listenerAttached || typeof window === "undefined") return;
  listenerAttached = true;
  window.addEventListener("hashchange", () => {
    const h = window.location.hash;
    if (!h || h === "#") {
      if (currentRoute !== "/") {
        currentRoute = "/";
        notify();
      }
      return;
    }
    if (h.startsWith("#/")) {
      const { route, anchor } = normalizeRoute(h);
      if (route !== currentRoute) {
        currentRoute = route;
        notify();
      }
      if (anchor) scrollToAnchor(anchor);
    }
  });
}

function scrollToAnchor(id: string) {
  if (typeof document === "undefined" || !id) return;
  const run = () => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: "smooth" });
  };
  requestAnimationFrame(() => setTimeout(run, 60));
}

export function navigateTo(to: string, opts?: { scroll?: boolean; replace?: boolean }) {
  if (to.startsWith("#") && !to.startsWith("#/")) {
    scrollToAnchor(to.slice(1));
    return;
  }

  const { route, anchor } = normalizeRoute(to);
  if (route !== currentRoute) {
    currentRoute = route;
    notify();
  }

  if (typeof window !== "undefined") {
    const targetHash = `#${route}`;
    if (window.location.hash !== targetHash) {
      if (opts?.replace) {
        const base = window.location.href.split("#")[0];
        try {
          window.location.replace(`${base}${targetHash}`);
        } catch {
          window.location.hash = targetHash;
        }
      } else {
        window.location.hash = targetHash;
      }
    }
    if (anchor) scrollToAnchor(anchor);
    else if (opts?.scroll !== false) window.scrollTo(0, 0);
  }
}

function subscribe(cb: () => void) {
  ensureHashListener();
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

function getSnapshot(): string {
  return currentRoute;
}

function getServerSnapshot(): string {
  return "/";
}

export function usePathname(): string {
  const full = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const q = full.indexOf("?");
  return (q >= 0 ? full.slice(0, q) : full) || "/";
}

export function useSearchParams(): URLSearchParams {
  const full = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const q = full.indexOf("?");
  const search = q >= 0 ? full.slice(q + 1) : "";
  return useMemo(() => new URLSearchParams(search), [search]);
}

const STABLE_ROUTER = {
  push: (href: string, opts?: { scroll?: boolean }) => navigateTo(href, opts),
  replace: (href: string, opts?: { scroll?: boolean }) => navigateTo(href, { ...opts, replace: true }),
  back: () => {
    if (typeof window !== "undefined") window.history.back();
  },
  refresh: () => notify(),
};

export function useRouter() {
  return STABLE_ROUTER;
}

export function notFound(): never | null {
  return null;
}

export interface LinkProps extends Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> {
  href: string;
  prefetch?: boolean;
  replace?: boolean;
  scroll?: boolean;
}

export default function Link({ href, onClick, target, replace, scroll, prefetch: _prefetch, ...rest }: LinkProps) {
  void _prefetch;
  const displayHref = href.startsWith("/") ? `#${href}` : href;

  const handleClick = (e: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e);
    if (e.defaultPrevented) return;
    if (target === "_blank" || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (/^(https?:|mailto:|tel:|blob:|data:)/i.test(href)) return;

    e.preventDefault();
    navigateTo(href, { scroll, replace });
  };

  return <a href={displayHref} target={target} onClick={handleClick} {...rest} />;
}

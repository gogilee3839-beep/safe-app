"use client";
import { useRef, useState } from "react";
import type { Cfg } from "@/domain/config";
import { FQ3, analyze3, nodeIndex, type Ch3Data } from "@/domain/chapters/ch03";

/**
 * 상황 정보 흐름 맵. 노드를 차례로 두 번 누르면 연결, 끌면 이동.
 * 이동 중에는 화면에서만 위치를 바꾸고, 손을 떼면 onMove로 한 번 저장한다.
 */
export function NetworkMap({ d, cfg, pending, onTap, onMove }: { d: Ch3Data; cfg: Cfg; pending: number | null; onTap: (id: number) => void; onMove: (id: number, x: number, y: number) => void }) {
  const svg = useRef<SVGSVGElement>(null);
  const drag = useRef<{ id: number; x0: number; y0: number; moved: boolean } | null>(null);
  const [live, setLive] = useState<{ id: number; x: number; y: number } | null>(null);
  const A = analyze3(d, cfg);
  const nodes = d.nodes.map((n) => (live && live.id === n.id ? { ...n, x: live.x, y: live.y } : n));
  const R = (id: number) => 17 + Math.min(A.deg[id] ?? 0, 6) * 2;

  const pt = (e: React.PointerEvent) => {
    const m = svg.current?.getScreenCTM();
    if (!m) return { x: 0, y: 0 };
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    return { x: p.x, y: p.y };
  };

  return (
    <svg
      ref={svg}
      viewBox="0 0 600 380"
      role="img"
      aria-label="상황 정보 흐름 맵"
      className="w-full touch-none select-none"
      onPointerMove={(e) => {
        const g = drag.current;
        if (!g) return;
        const p = pt(e);
        if (!g.moved && Math.hypot(p.x - g.x0, p.y - g.y0) < 6) return;
        g.moved = true;
        setLive({ id: g.id, x: Math.round(Math.max(30, Math.min(570, p.x))), y: Math.round(Math.max(30, Math.min(345, p.y))) });
      }}
      onPointerUp={() => {
        const g = drag.current;
        drag.current = null;
        if (!g) return;
        if (g.moved && live) onMove(live.id, live.x, live.y);
        else onTap(g.id);
        setLive(null);
      }}
    >
      <defs>
        {[
          ["ah", "var(--mut)", 9],
          ["ahr", "var(--bad)", 12],
        ].map(([id, c, s]) => (
          <marker key={id as string} id={`nm-${id}`} viewBox="0 0 10 10" refX="9" refY="5" markerUnits="userSpaceOnUse" markerWidth={s} markerHeight={s} orient="auto-start-reverse">
            <path d="M0 0L10 5L0 10z" fill={c as string} />
          </marker>
        ))}
      </defs>
      {!A.T && (
        <text x="300" y="185" textAnchor="middle" fill="var(--mut)" fontSize={14}>
          노드를 추가하거나 예시 맵을 불러오세요
        </text>
      )}
      {A.L.map((l, i) => {
        const p = nodes[nodeIndex(d, l.a)],
          q = nodes[nodeIndex(d, l.b)];
        const dx = q.x - p.x,
          dy = q.y - p.y,
          dd = Math.hypot(dx, dy) || 1,
          ux = dx / dd,
          uy = dy / dd;
        const rev = !l.bi && A.L.some((k) => !k.bi && k.a === l.b && k.b === l.a),
          o = rev ? 6 : 0,
          ox = -uy * o,
          oy = ux * o;
        const slow = +l.m >= cfg.slow,
          mk = `url(#nm-${slow ? "ahr" : "ah"})`;
        const x1 = p.x + ux * R(p.id) + ox,
          y1 = p.y + uy * R(p.id) + oy,
          x2 = q.x - ux * R(q.id) + ox,
          y2 = q.y - uy * R(q.id) + oy;
        return (
          <g key={i}>
            <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={slow ? "var(--bad)" : "var(--mut)"} strokeWidth={slow ? 4 : 1.8} strokeDasharray={l.f ? "7 5" : undefined} markerEnd={mk} markerStart={l.bi ? mk : undefined} />
            <text x={(x1 + x2) / 2} y={(y1 + y2) / 2 - 4} textAnchor="middle" className="chart-text">
              {l.m}분·{FQ3[l.fq]}
            </text>
          </g>
        );
      })}
      {nodes.map((n) => {
        const r = R(n.id),
          iso = !A.deg[n.id];
        const stroke = n.id === d.lead ? ["var(--accent)", 4, undefined] : n.id === d.me ? ["var(--ok)", 3, "4 3"] : iso ? ["var(--bad)", 2, "3 3"] : ["var(--ink)", 1.5, undefined];
        return (
          <g
            key={n.id}
            role="button"
            tabIndex={0}
            aria-label={`${n.n}, 연결 ${A.deg[n.id]}개`}
            className="cursor-pointer outline-none"
            onPointerDown={(e) => {
              const p = pt(e);
              drag.current = { id: n.id, x0: p.x, y0: p.y, moved: false };
              (e.currentTarget.ownerSVGElement as SVGSVGElement).setPointerCapture(e.pointerId);
              e.preventDefault();
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onTap(n.id);
              }
            }}
          >
            <circle cx={n.x} cy={n.y} r={r + 7} fill="transparent" />
            <circle cx={n.x} cy={n.y} r={r} fill="var(--surface)" stroke={stroke[0] as string} strokeWidth={stroke[1] as number} strokeDasharray={stroke[2] as string | undefined} />
            {pending === n.id && <circle cx={n.x} cy={n.y} r={r + 5} fill="none" stroke="var(--warn)" strokeWidth={3} />}
            <text x={n.x} y={n.y + 5} textAnchor="middle" fontSize={14} fontWeight={700} fill="var(--ink)">
              {A.deg[n.id]}
            </text>
            <text x={n.x} y={n.y + r + 14} textAnchor="middle" className="chart-label">
              {(n.n || "노드").slice(0, 10)}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

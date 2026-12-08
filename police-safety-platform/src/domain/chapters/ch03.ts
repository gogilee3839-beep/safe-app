/* 제3장 네트워크 분석 및 활용 */
import type { Cfg } from "../config";
import { type ChapterModule, type Tone, isObj, num, str } from "./types";

export const NT3 = ["지휘부(본부장·기관장)", "재난상황관리", "수색·구조·구급", "의료·방역", "긴급통신", "교통대책", "시설피해 응급복구", "에너지 기능복구", "재난관리자원 지원", "긴급생활안정 지원", "재난현장 환경정비", "자원봉사 지원·관리", "사회질서 유지", "재난수습 홍보", "안전 담당", "외부 기관", "기타"];
export const FQ3 = ["매일", "매주", "가끔"];
export const FM3 = ["공식", "비공식"];

export interface Node3 {
  id: number;
  n: string;
  t: number;
  x: number;
  y: number;
}
/** a→b, bi 양방, f 1=비공식, fq 빈도, m 평균 전달 시간(분) */
export interface Link3 {
  a: number;
  b: number;
  bi: number;
  f: number;
  fq: number;
  m: number;
}
export interface Ch3Data {
  nodes: Node3[];
  links: Link3[];
  nid: number;
  lead: number;
  me: number;
  dl: { f: number; bi: number; fq: number; m: number };
  pipe: { n: string; l: string }[];
}

const defaults = (): Ch3Data => ({
  nodes: [],
  links: [],
  nid: 1,
  lead: -1,
  me: -1,
  dl: { f: 0, bi: 1, fq: 1, m: 10 },
  pipe: [
    { n: "현장 대원 → 현장지휘관", l: "" },
    { n: "현장지휘관 → 상황실", l: "" },
    { n: "상황실 → 부서장", l: "" },
    { n: "부서장 → 기관장", l: "" },
  ],
});

function normalize(raw: unknown): Ch3Data {
  const o = isObj(raw) ? raw : {};
  const D = defaults();
  const nodes = Array.isArray(o.nodes) ? o.nodes.filter(isObj).map((n) => ({ id: num(n.id, 0), n: str(n.n), t: num(n.t, 0), x: num(n.x, 300), y: num(n.y, 190) })) : [];
  const links = Array.isArray(o.links)
    ? o.links.filter(isObj).map((l) => ({ a: num(l.a, 0), b: num(l.b, 0), bi: l.bi ? 1 : 0, f: l.f ? 1 : 0, fq: num(l.fq, 0), m: num(l.m, 0) }))
    : [];
  const dl0 = isObj(o.dl) ? o.dl : {};
  return {
    nodes,
    links,
    nid: Math.max(num(o.nid, 1), ...nodes.map((n) => n.id + 1), 1),
    lead: num(o.lead, -1),
    me: num(o.me, -1),
    dl: { f: num(dl0.f, D.dl.f), bi: num(dl0.bi, D.dl.bi), fq: num(dl0.fq, D.dl.fq), m: num(dl0.m, D.dl.m) },
    pipe: Array.isArray(o.pipe) ? o.pipe.filter(isObj).map((p) => ({ n: str(p.n), l: str(p.l) })) : D.pipe,
  };
}

export const nodeIndex = (d: Ch3Data, id: number) => d.nodes.findIndex((n) => n.id === id);
export const nodeName = (d: Ch3Data, id: number) => {
  const i = nodeIndex(d, id);
  return i < 0 ? "?" : d.nodes[i].n || "노드";
};

/** 원형 배치 */
export function autoLayout(d: Ch3Data): Ch3Data {
  const n = d.nodes.length;
  return {
    ...d,
    nodes: d.nodes.map((x, i) => {
      if (n === 1) return { ...x, x: 300, y: 190 };
      const a = -Math.PI / 2 + (2 * Math.PI * i) / n;
      return { ...x, x: Math.round(300 + 215 * Math.cos(a)), y: Math.round(190 + 145 * Math.sin(a)) };
    }),
  };
}

export function addNode(d: Ch3Data, name: string, t: number): Ch3Data {
  const k = d.nodes.length,
    a = -Math.PI / 2 + k * 2.4;
  const node = { id: d.nid, n: name, t, x: Math.round(300 + (80 + ((k * 12) % 140)) * Math.cos(a)), y: Math.round(190 + (60 + ((k * 9) % 100)) * Math.sin(a)) };
  return { ...d, nodes: [...d.nodes, node], nid: d.nid + 1 };
}

export function deleteNode(d: Ch3Data, id: number): Ch3Data {
  return {
    ...d,
    nodes: d.nodes.filter((n) => n.id !== id),
    links: d.links.filter((l) => l.a !== id && l.b !== id),
    lead: d.lead === id ? -1 : d.lead,
    me: d.me === id ? -1 : d.me,
  };
}

export function analyze3(d: Ch3Data, cfg: Cfg) {
  const N = d.nodes,
    L = d.links.filter((l) => nodeIndex(d, l.a) >= 0 && nodeIndex(d, l.b) >= 0),
    T = N.length;
  const deg: Record<number, number> = {},
    adj: Record<number, Set<number>> = {},
    out: Record<number, Set<number>> = {},
    types: Record<number, Set<number>> = {};
  N.forEach((n) => {
    deg[n.id] = 0;
    adj[n.id] = new Set();
    out[n.id] = new Set();
    types[n.id] = new Set();
  });
  L.forEach((l) => {
    deg[l.a]++;
    deg[l.b]++;
    adj[l.a].add(l.b);
    adj[l.b].add(l.a);
    out[l.a].add(l.b);
    if (l.bi) out[l.b].add(l.a);
  });
  N.forEach((n) => adj[n.id].forEach((m) => types[n.id].add(N[nodeIndex(d, m)].t)));
  const pairs = new Set(L.map((l) => [l.a, l.b].sort((x, y) => x - y).join("-"))).size,
    pot = (T * T - T) / 2,
    dens = pot ? (pairs / pot) * 100 : 0;
  const mx = T ? Math.max(...N.map((n) => deg[n.id])) : 0,
    hubs = mx >= cfg.hubMin ? N.filter((n) => deg[n.id] === mx) : [];
  const iso = N.filter((n) => !deg[n.id]),
    span = N.filter((n) => types[n.id].size >= cfg.spanTypes);
  const informal = N.filter((n) => deg[n.id] && L.filter((l) => l.a === n.id || l.b === n.id).every((l) => l.f === 1));
  const slow = L.filter((l) => +l.m >= cfg.slow);
  const oneway = L.filter((l) => !l.bi && !L.some((k) => k !== l && ((k.a === l.b && k.b === l.a) || (k.bi && ((k.a === l.a && k.b === l.b) || (k.a === l.b && k.b === l.a))))));
  // 단절점
  const disc: Record<number, number> = {},
    low: Record<number, number> = {},
    ap = new Set<number>();
  let tm = 0;
  const dfs = (u: number, p: number | null) => {
    disc[u] = low[u] = ++tm;
    let ch = 0;
    adj[u].forEach((v) => {
      if (!disc[v]) {
        ch++;
        dfs(v, u);
        low[u] = Math.min(low[u], low[v]);
        if (p !== null && low[v] >= disc[u]) ap.add(u);
      } else if (v !== p) low[u] = Math.min(low[u], disc[v]);
    });
    if (p === null && ch > 1) ap.add(u);
  };
  N.forEach((n) => {
    if (!disc[n.id] && deg[n.id]) dfs(n.id, null);
  });
  // 리더십까지의 거리 (정보가 흐르는 방향 기준)
  let dist: Record<number, number> | null = null;
  if (nodeIndex(d, d.lead) >= 0) {
    const dd: Record<number, number> = {};
    N.forEach((n) => (dd[n.id] = -1));
    dd[d.lead] = 0;
    const q = [d.lead];
    while (q.length) {
      const v = q.shift()!;
      N.forEach((n) => {
        if (dd[n.id] < 0 && out[n.id].has(v)) {
          dd[n.id] = dd[v] + 1;
          q.push(n.id);
        }
      });
    }
    dist = dd;
  }
  const far = dist ? N.filter((n) => n.id !== d.lead && (dist![n.id] < 0 || dist![n.id] > cfg.hopMax)) : [];
  return { N, L, T, deg, pairs, pot, dens, mx, hubs, iso, span, informal, slow, oneway, ap: N.filter((n) => ap.has(n.id)), dist, far };
}

export function pipe3(d: Ch3Data) {
  let r = 1,
    n = 0,
    mx: { n: string; l: number } | null = null;
  d.pipe.forEach((p) => {
    if (p.l !== "" && !isNaN(+p.l)) {
      const l = Math.min(100, Math.max(0, +p.l));
      r *= 1 - l / 100;
      n++;
      if (!mx || l > mx.l) mx = { n: p.n, l };
    }
  });
  return { r, n, mx: mx as { n: string; l: number } | null };
}

/** 해석 줄: [톤, 제목, 내용] */
export function lines3(d: Ch3Data, cfg: Cfg): [Tone, string, string][] {
  const A = analyze3(d, cfg),
    o: [Tone, string, string][] = [];
  if (!A.T) return o;
  const nm = (n: Node3) => n.n || "노드";
  if (A.hubs.length) o.push(["warn", "중심 연결자(허브)", `${A.hubs.map(nm).join(", ")} — 연결 ${A.mx}개. 정보가 몰리는 곳이라 막히면 흐름 전체가 끊깁니다. 우회 경로를 하나 이상 두세요.`]);
  if (A.span.length) o.push(["ok", "경계 연결자", `${A.span.map(nm).join(", ")} — 서로 다른 ${cfg.spanTypes}개 이상 기능과 이어져 부서의 벽을 넘어 정보를 옮깁니다.`]);
  if (A.ap.length) o.push(["warn", "정보 중개자(단일 연결 지점)", `${A.ap.map(nm).join(", ")} — 이 노드가 빠지면 네트워크가 둘 이상으로 갈라집니다. 대리자를 정해 두세요.`]);
  if (A.iso.length) o.push(["bad", "고립 노드", `${A.iso.map(nm).join(", ")} — 어떤 연결도 없어 안전 정보가 닿지 않습니다. 가장 가까운 허브와 연결하세요.`]);
  if (A.informal.length) o.push(["warn", "비공식 연결에만 의존", `${A.informal.map(nm).join(", ")} — 빠를 수 있지만 소문처럼 왜곡되기 쉽습니다. 공식 경로를 함께 두세요.`]);
  if (A.slow.length) o.push(["bad", `병목(${cfg.slow}분 이상)`, A.slow.map((l) => `${nodeName(d, l.a)}→${nodeName(d, l.b)} ${l.m}분`).join(", ") + " — 중간 확인 단계를 줄이거나 직통 연락 수단을 마련하세요."]);
  if (A.oneway.length) o.push(["warn", "일방 전달", A.oneway.map((l) => `${nodeName(d, l.a)}→${nodeName(d, l.b)}`).join(", ") + " — 받았다는 확인이 돌아오는 경로가 없습니다."]);
  if (A.dist) {
    const dist = A.dist;
    if (A.far.length) o.push(["bad", `리더십까지 ${cfg.hopMax}단계 밖`, A.far.map((n) => `${nm(n)}(${dist[n.id] < 0 ? "경로 없음" : dist[n.id] + "단계"})`).join(", ") + " — 중대한 위험 정보가 제때 올라가지 못할 수 있습니다."]);
    else o.push(["ok", "리더십 도달", `모든 노드가 ${cfg.hopMax}단계 안에 리더십(${nodeName(d, d.lead)})에 정보를 올릴 수 있습니다.`]);
    if (nodeIndex(d, d.me) >= 0) {
      const dm = dist[d.me],
        r = [...A.N].sort((a, b) => A.deg[b.id] - A.deg[a.id]).findIndex((n) => n.id === d.me) + 1;
      o.push([dm >= 0 && dm <= cfg.hopMax ? "ok" : "bad", "안전 담당의 위치", `리더십까지 ${dm < 0 ? "경로 없음" : dm + "단계"}, 연결 수 ${A.deg[d.me]}개(전체 ${A.T}개 중 ${r}위). 안전 담당은 초기에 네트워크를 묶는 중심 연결자 역할을 해야 합니다.`]);
    }
  } else o.push(["mut", "리더십 미지정", "② 기준 노드에서 리더십 노드를 고르면 단계 수를 계산합니다."]);
  if (A.T > 1) o.push(["mut", "연결 밀도", `가능한 연결 ${A.pot}쌍 중 ${A.pairs}쌍(${A.dens.toFixed(0)}%)이 이어져 있습니다. 노드가 늘수록 가능한 경로는 (T²−T)/2로 빠르게 늘어나 관리가 어려워집니다.`]);
  return o;
}

function toText(d: Ch3Data, cfg: Cfg): string {
  const A = analyze3(d, cfg),
    P = pipe3(d);
  let t = `■ 제3장 네트워크 분석 및 활용\n[맵] 노드 ${A.T} · 연결 ${A.L.length}` + (A.T > 1 ? ` · 밀도 ${A.dens.toFixed(0)}%` : "") + "\n";
  if (A.T) t += "연결 수: " + A.N.map((n) => `${n.n || "노드"}(${NT3[n.t]}) ${A.deg[n.id]}`).join(", ") + "\n";
  lines3(d, cfg).forEach((l) => (t += `- ${l[1]}: ${l[2]}\n`));
  t += "[의사소통 파이프라인] " + (P.n ? `도달률 ${(P.r * 100).toFixed(0)}% · ` + d.pipe.filter((p) => p.l !== "").map((p) => `${p.n} ${p.l}%`).join(", ") + "\n" : "미입력\n");
  return t;
}

function progress(d: Ch3Data): number {
  return Math.min(1, (d.nodes.length >= 3 ? 0.4 : d.nodes.length * 0.13) + (d.links.length >= 2 ? 0.3 : d.links.length * 0.15) + (nodeIndex(d, d.lead) >= 0 ? 0.15 : 0) + (pipe3(d).n ? 0.15 : 0));
}

function sample(d: Ch3Data): Ch3Data {
  const N: [string, number][] = [["(예시) 경찰서장", 0], ["(예시) 112치안종합상황실", 1], ["(예시) ○○지구대", 12], ["(예시) 소방서 상황실", 2], ["(예시) 시·군 재난상황실", 15], ["(예시) 경무과 안전 담당", 14], ["(예시) 교통과", 5]];
  const b = d.nid;
  const nodes = N.map((x, i) => ({ id: b + i, n: x[0], t: x[1], x: 0, y: 0 }));
  const links = [
    [1, 0, 1, 0, 0, 10],
    [2, 1, 1, 0, 0, 5],
    [3, 1, 0, 0, 1, 40],
    [4, 1, 0, 1, 2, 15],
    [5, 0, 1, 0, 0, 20],
    [5, 1, 1, 1, 0, 5],
  ].map((x) => ({ a: b + x[0], b: b + x[1], bi: x[2], f: x[3], fq: x[4], m: x[5] }));
  return autoLayout({ ...d, nodes, links, nid: b + N.length, lead: b, me: b + 5 });
}

export function exportMap3(d: Ch3Data): string {
  return JSON.stringify({ sdx3: 1, nodes: d.nodes, links: d.links, nid: d.nid, lead: d.lead, me: d.me });
}

/** 맵 문자열 불러오기. 형식이 틀리면 null */
export function importMap3(d: Ch3Data, text: string): Ch3Data | null {
  try {
    const o = JSON.parse(text);
    if (!o || !Array.isArray(o.nodes) || !Array.isArray(o.links)) return null;
    const n = normalize({ ...d, nodes: o.nodes, links: o.links, nid: o.nid, lead: o.lead, me: o.me });
    return { ...n, dl: d.dl, pipe: d.pipe };
  } catch {
    return null;
  }
}

export const ch03: ChapterModule<Ch3Data> = { no: 3, defaults, normalize, toText, progress, sample };

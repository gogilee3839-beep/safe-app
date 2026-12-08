/* 제15장 안전 정보 큐레이션 */
import type { Cfg } from "../config";
import { type ChapterModule, type Tone, isObj, num, numArr, str, today } from "./types";

export const TY15 = ["문서", "교훈", "사례", "외부 자료"];
export const KP15 = ["5년", "10년", "영구"];
export const QD15 = ["찾고 열 수 있다", "빠진 내용이 없다", "뜻이 분명하다", "사실과 맞다", "다른 자료와 모순되지 않다", "출처가 믿을 만하다", "최신이다"];
export const DMP15: [string, string, string][] = [
  ["nm", "파일·문서 이름 규칙", "예: 연도_부서_종류_제목_v번호"],
  ["keep", "보존 기간 기준", "예: 법정 기록 영구, 교훈 10년, 외부 자료 5년"],
  ["store", "저장 위치와 백업", "예: 부서 공유폴더 + 월 1회 외부 백업"],
  ["acc", "접근 권한", "예: 열람 전 직원, 수정 안전 담당"],
  ["own", "자료별 책임자", "예: 자료 등록자, 퇴직·전보 시 인계"],
  ["sec", "보안·개인정보 기준", "예: 개인 이름·연락처는 등록 금지"],
  ["share", "공유·공개 시점", "예: 확정 후 주간 회의에서 공유"],
];

export interface Doc15 {
  t: string;
  ty: number;
  src: string;
  url: string;
  tags: string;
  sum: string;
  dep: string;
  own: string;
  dd: string;
  dt: string;
  keep: number;
  q: number[];
  v: number;
  lv: string;
}
export interface Filter15 {
  q: string;
  tag: string;
  dep: string;
  ty: number;
  from: string;
  to: string;
}
export interface Ch15Data {
  tab: number;
  docs: Doc15[];
  ed: number;
  f: Filter15;
  ho: { who: string; to: string; dt: string };
  dmp: Record<string, string>;
}

export const newDoc = (): Doc15 => ({ t: "", ty: 0, src: "", url: "", tags: "", sum: "", dep: "", own: "", dd: "", dt: today(), keep: 1, q: [0, 0, 0, 0, 0, 0, 0], v: 0, lv: "" });
export const emptyFilter = (): Filter15 => ({ q: "", tag: "", dep: "", ty: -1, from: "", to: "" });
const defaults = (): Ch15Data => ({ tab: 0, docs: [], ed: -1, f: emptyFilter(), ho: { who: "", to: "", dt: "" }, dmp: {} });

function normalize(raw: unknown): Ch15Data {
  const o = isObj(raw) ? raw : {};
  const f = isObj(o.f) ? o.f : {};
  const ho = isObj(o.ho) ? o.ho : {};
  const dmp: Record<string, string> = {};
  if (isObj(o.dmp)) for (const [k, v] of Object.entries(o.dmp)) dmp[k] = str(v);
  const docs = Array.isArray(o.docs)
    ? o.docs.filter(isObj).map((d) => ({ t: str(d.t), ty: num(d.ty, 0), src: str(d.src), url: str(d.url), tags: str(d.tags), sum: str(d.sum), dep: str(d.dep), own: str(d.own), dd: str(d.dd), dt: str(d.dt) || today(), keep: num(d.keep, 1), q: numArr(d.q, 7, 0), v: num(d.v, 0), lv: str(d.lv) }))
    : [];
  const ed = num(o.ed, -1);
  return { tab: num(o.tab, 0), docs, ed: ed >= docs.length ? -1 : ed, f: { q: str(f.q), tag: str(f.tag), dep: str(f.dep), ty: num(f.ty, -1), from: str(f.from), to: str(f.to) }, ho: { who: str(ho.who), to: str(ho.to), dt: str(ho.dt) }, dmp };
}

export const tags15 = (d: Doc15) => d.tags.split(/[,#\s]+/).map((x) => x.trim()).filter(Boolean);
export const quality15 = (d: Doc15) => d.q.filter(Boolean).length;
export function stale15(d: Doc15, cfg: Cfg, T = today()) {
  const x = d.dd || d.dt;
  return !!x && (new Date(T + "T00:00").getTime() - new Date(x + "T00:00").getTime()) / 864e5 > cfg.stale15 * 365;
}

export function docWarnings(d: Doc15, all: Doc15[], cfg: Cfg): [Tone, string][] {
  const w: [Tone, string][] = [];
  if (!d.t.trim()) return w;
  if (!tags15(d).length) w.push(["warn", "태그 없음 — 찾을 수 없으면 없는 것과 같습니다"]);
  if (!d.dep.trim()) w.push(["warn", "담당 부서 없음"]);
  if (!d.src.trim() && !d.url.trim()) w.push(["warn", "출처 없음"]);
  if (stale15(d, cfg)) w.push(["warn", `${cfg.stale15}년 넘은 자료 — 최신인지 확인`]);
  if (quality15(d) < cfg.q15) w.push(["warn", `품질 ${quality15(d)}/7`]);
  if (all.filter((x) => x !== d && x.t.trim() && x.t.trim() === d.t.trim()).length) w.push(["bad", "같은 제목 자료가 있음(중복)"]);
  return w;
}

export function search15(d: Ch15Data) {
  const f = d.f,
    q = f.q.trim().toLowerCase();
  return d.docs
    .map((doc, i) => ({ d: doc, i }))
    .filter(({ d: x }) => x.t.trim() && (!q || [x.t, x.sum, x.src, x.tags, x.own].join(" ").toLowerCase().includes(q)) && (!f.tag || tags15(x).includes(f.tag)) && (!f.dep || x.dep.trim() === f.dep) && (f.ty < 0 || x.ty === f.ty) && (!f.from || x.dt >= f.from) && (!f.to || x.dt <= f.to));
}

export const handover15 = (d: Ch15Data) => d.docs.map((doc, i) => ({ d: doc, i })).filter((o) => o.d.t.trim() && d.ho.who && o.d.own.trim() === d.ho.who);

export function handoverText(d: Ch15Data, cfg: Cfg): string {
  const L = handover15(d);
  let t = `[안전 자료 인계 목록]\n이동자: ${d.ho.who || "-"} → 인수자: ${d.ho.to || "-"} / 인계일: ${d.ho.dt || "-"}\n번호\t제목\t종류\t보관 위치·링크\t보존\t최근 조회\t확인할 점\n`;
  L.forEach((o, k) => {
    const x = o.d;
    t += `${k + 1}\t${x.t}\t${TY15[x.ty]}\t${x.url || x.src || "-"}\t${KP15[x.keep]}\t${x.lv || "-"}\t${docWarnings(x, d.docs, cfg).map((w) => w[1]).join(", ")}\n`;
  });
  if (!L.length) t += "(해당 자료 없음)\n";
  return t;
}

/** 인계: 해당 자료의 관리 담당자를 인수자로 바꾼다 */
export function transferOwner(d: Ch15Data): { next: Ch15Data; count: number } {
  const L = new Set(handover15(d).map((o) => o.i));
  const to = d.ho.to.trim();
  return { next: { ...d, docs: d.docs.map((x, i) => (L.has(i) ? { ...x, own: to } : x)), ho: { ...d.ho, who: to } }, count: L.size };
}

export const isUrl = (u: string) => /^https?:\/\//i.test(u.trim());

function toText(d: Ch15Data): string {
  let t = "■ 제15장 안전 정보 큐레이션\n[자료 목록]\n제목\t종류\t출처\t위치·링크\t태그\t담당 부서\t관리 담당자\t등록일\t보존\t품질\t조회\n";
  d.docs.forEach((x) => {
    if (x.t.trim()) t += [x.t, TY15[x.ty], x.src, x.url, tags15(x).join(" "), x.dep, x.own, x.dt, KP15[x.keep], quality15(x) + "/7", x.v].join("\t") + "\n";
  });
  const m = DMP15.filter((q) => (d.dmp[q[0]] || "").trim());
  if (m.length) {
    t += "\n[자료 관리 계획]\n";
    m.forEach((q) => (t += `- ${q[1]}: ${d.dmp[q[0]].trim()}\n`));
  }
  return t;
}

function progress(d: Ch15Data): number {
  const D = d.docs.filter((x) => x.t.trim());
  return Math.min(1, Math.min(0.5, D.length * 0.08) + DMP15.filter((q) => (d.dmp[q[0]] || "").trim()).length * 0.05 + (D.some((x) => x.v) ? 0.15 : 0));
}

const ago = (n: number) => {
  const x = new Date();
  x.setDate(x.getDate() - n);
  return x.toISOString().slice(0, 10);
};

function sample(d: Ch15Data): Ch15Data {
  const D = (t: string, ty: number, src: string, url: string, tags: string, sum: string, dep: string, own: string, dd: string, dt: string, keep: number, q: number[], v: number): Doc15 => ({ t: "(예시) " + t, ty, src, url, tags, sum, dep, own, dd, dt, keep, q, v, lv: v ? today() : "" });
  return {
    ...d,
    ed: -1,
    docs: [
      D("112 출동 유형별 안전 수칙", 0, "(예시) 생활안전과 내부 문서", "(예시) 공유폴더/생활안전/출동안전_v3", "출동, 지구대, 안전 수칙", "유형별 2인 출동 기준과 보호장구 착용 순서", "생활안전과", "생활안전계 경위", ago(200), ago(30), 1, [1, 1, 1, 1, 1, 1, 1], 7),
      D("흉기 피습 사건 사후 검토 교훈", 1, "(예시) 경무과 사후 검토 회의", "", "피습, 교훈, 지구대", "지원 요청이 늦어진 원인과 다음 해 개선 과제", "경무과", "경무계 안전 담당", ago(90), ago(20), 2, [1, 1, 1, 1, 0, 1, 1], 4),
      D("타 관서 순찰차 사고 사례", 2, "(예시) 언론 보도 모음", "https://www.example.org", "순찰차, 교통사고, 사례", "야간 긴급 출동 중 교차로 충돌 사례 요약", "경무과", "경무계 안전 담당", ago(1400), ago(10), 0, [1, 0, 1, 0, 1, 0, 0], 2),
      D("폭염 교통 근무 지침", 0, "(예시) 교통과", "", "폭염, 교통 근무, 지침", "휴식 주기와 2인 1조 기준", "교통과", "교통안전계 경사", ago(500), ago(3), 1, [1, 1, 1, 1, 1, 1, 0], 0),
      D("테이저건 관리 매뉴얼", 0, "(예시) 제조사 매뉴얼", "", "", "", "", "장비 담당 경사", "", ago(1), 1, [0, 0, 0, 0, 0, 0, 0], 0),
    ],
    dmp: { nm: "(예시) 연도_부서_종류_제목_v번호", keep: "(예시) 절차 10년, 교훈 영구, 외부 자료 5년" },
  };
}

export const ch15: ChapterModule<Ch15Data> = { no: 15, defaults, normalize, toText, progress, sample };

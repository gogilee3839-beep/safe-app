/* 제16장 콘텐츠 제작 전략 — 큐레이션 보드 */
import type { Cfg } from "../config";
import { type ChapterModule, type Tone, isObj, num, numArr, str, today } from "./types";

export const COL16 = ["수집", "검증", "태깅", "발행 초안"];
export const VC16 = ["원출처(1차 자료)를 직접 확인했다", "다른 출처나 반대 관점으로 교차 확인했다", "날짜가 최신이다", "광고·홍보성 글이 아니다", "숫자·인용이 원문과 같다"];
export const CR16: [string, number][] = [["정부·공공기관", 5], ["학술지·동료 심사", 5], ["전문 협회·연구기관", 4], ["언론 보도", 3], ["기업·홍보 자료", 2], ["개인 블로그·SNS", 1], ["위키·집단 편집", 1]];
export const AU16 = ["리더십", "직원", "동료 전문가", "주민·외부"];
export const CH16 = ["내부 게시판", "업무 메신저", "회의 자료", "뉴스레터", "외부 SNS"];
export const RL16 = ["링크 공유", "직접 추천", "선별 추천(요약+해설)", "논평"];

export interface Publish16 {
  ttl: string;
  sum: string;
  au: number[];
  ch: number;
  rl: number;
  own: number;
  rv: string;
  exp: string;
}
export interface Card16 {
  t: string;
  src: string;
  url: string;
  memo: string;
  vc: number[];
  cr: number;
  tags: string;
  st: number;
  dt: string;
  p: Publish16;
  done: string;
}
export interface Ch16Data {
  cards: Card16[];
  sel: number;
}

export const newCard16 = (): Card16 => ({ t: "", src: "", url: "", memo: "", vc: [0, 0, 0, 0, 0], cr: -1, tags: "", st: 0, dt: today(), p: { ttl: "", sum: "", au: [], ch: -1, rl: -1, own: 0, rv: "", exp: "" }, done: "" });
const defaults = (): Ch16Data => ({ cards: [], sel: -1 });

function normalize(raw: unknown): Ch16Data {
  const o = isObj(raw) ? raw : {};
  const cards = Array.isArray(o.cards)
    ? o.cards.filter(isObj).map((x) => {
        const p = isObj(x.p) ? x.p : {};
        return {
          t: str(x.t),
          src: str(x.src),
          url: str(x.url),
          memo: str(x.memo),
          vc: numArr(x.vc, 5, 0),
          cr: num(x.cr, -1),
          tags: str(x.tags),
          st: Math.min(3, Math.max(0, num(x.st, 0))),
          dt: str(x.dt) || today(),
          p: { ttl: str(p.ttl), sum: str(p.sum), au: Array.isArray(p.au) ? p.au.map((v) => num(v, 0)) : [], ch: num(p.ch, -1), rl: num(p.rl, -1), own: num(p.own, 0), rv: str(p.rv), exp: str(p.exp) },
          done: str(x.done),
        };
      })
    : [];
  const sel = num(o.sel, -1);
  return { cards, sel: sel >= cards.length ? -1 : sel };
}

export const verified16 = (x: Card16) => x.vc.filter(Boolean).length;
export const credibility16 = (x: Card16) => (x.cr >= 0 ? CR16[x.cr][1] : 0);

/** to 단계로 옮길 수 없으면 이유 */
export function gate16(x: Card16, to: number, cfg: Cfg): string {
  if (to <= x.st) return "";
  if (to >= 1 && !x.t.trim()) return "제목을 적어야 검증으로 넘길 수 있습니다";
  if (to >= 1 && !x.src.trim() && !x.url.trim()) return "출처나 URL이 있어야 검증할 수 있습니다";
  if (to >= 2 && verified16(x) < cfg.ver16) return `사실 확인 ${cfg.ver16}개 이상이 필요합니다(현재 ${verified16(x)}개)`;
  if (to >= 2 && x.cr < 0) return "출처 신뢰도를 고르세요";
  if (to >= 2 && credibility16(x) <= 1 && !x.vc[0]) return "신뢰도가 낮은 출처는 원출처를 직접 확인해야 합니다";
  if (to >= 3 && !x.tags.trim()) return "태그를 하나 이상 붙이세요";
  return "";
}

export function warn16(x: Card16): [Tone, string][] {
  const w: [Tone, string][] = [];
  if (x.cr === 6) w.push(["bad", "위키는 인용 출처로 쓰지 않음 — 원출처로 바꾸세요"]);
  if (x.st >= 1 && x.cr >= 0 && credibility16(x) <= 2) w.push(["warn", "신뢰도 낮은 출처"]);
  if (x.st === 3) {
    if (!x.p.ttl.trim()) w.push(["warn", "발행 제목 없음"]);
    if (!x.p.sum.trim()) w.push(["warn", "요약 없음"]);
    if (!x.p.au.some(Boolean)) w.push(["warn", "대상 없음"]);
    if (x.p.ch < 0) w.push(["warn", "채널 없음"]);
    if (!x.p.own) w.push(["warn", "내 말로 요약·출처 표기 확인 전(표절 주의)"]);
    if (x.p.ch === 4) w.push(["warn", "외부 SNS — 기관 정책과 개인 계정 구분 확인"]);
    if (!x.p.rv.trim()) w.push(["warn", "게시 전 검토자 없음"]);
  }
  return w;
}

export function draft16(x: Card16): string {
  const p = x.p,
    tg = x.tags.split(/[,#\s]+/).filter(Boolean);
  return `${p.ttl || x.t}\n\n${p.sum || "(요약 작성 필요)"}\n\n출처: ${x.src || "-"}${x.url ? " " + x.url : ""} (${x.dt} 확인)\n대상: ${AU16.filter((_, k) => p.au[k]).join(", ") || "-"} / 채널: ${p.ch >= 0 ? CH16[p.ch] : "-"}${p.rl >= 0 ? ` / 방식: ${RL16[p.rl]}` : ""}${p.exp ? `\n유효 기간: ${p.exp}까지` : ""}${tg.length ? "\n" + tg.map((t) => "#" + t).join(" ") : ""}`;
}

/** 카드 이동. 조건을 못 채우면 { error } */
export function move16(d: Ch16Data, i: number, to: number, cfg: Cfg): { next: Ch16Data; error?: string } {
  const x = d.cards[i];
  if (!x) return { next: d };
  const t = Math.max(0, Math.min(3, to));
  if (t === x.st) return { next: d };
  const g = gate16(x, t, cfg);
  if (g) return { next: { ...d, sel: i }, error: g };
  return { next: { ...d, cards: d.cards.map((c, k) => (k === i ? { ...c, st: t, done: t < 3 ? "" : c.done } : c)) } };
}

function toText(d: Ch16Data): string {
  let t = "■ 제16장 콘텐츠 제작 전략 — 큐레이션 보드\n[보드 현황]\n단계\t제목\t출처\t신뢰도\t사실 확인\t태그\t주의\n";
  d.cards.forEach((x) => (t += `${COL16[x.st]}${x.done ? "(발행함)" : ""}\t${x.t}\t${x.src}\t${x.cr >= 0 ? CR16[x.cr][0] + " " + credibility16(x) : "-"}\t${verified16(x)}/5\t${x.tags}\t${warn16(x).map((w) => w[1]).join(", ")}\n`));
  const D = d.cards.filter((x) => x.st === 3);
  if (D.length) {
    t += "\n[발행 초안]\n";
    D.forEach((x, k) => (t += `--- ${k + 1} ---\n${draft16(x)}\n`));
  }
  return t;
}

function progress(d: Ch16Data): number {
  return Math.min(1, Math.min(0.4, d.cards.length * 0.08) + Math.min(0.4, d.cards.filter((x) => x.st === 3).length * 0.15) + (d.cards.some((x) => x.done) ? 0.2 : 0));
}

function sample(): Ch16Data {
  const C = (o: Partial<Card16>): Card16 => ({ ...newCard16(), ...o });
  return {
    sel: -1,
    cards: [
      C({ t: "(예시) 폭염 시 옥외 근무 휴식 기준 개정 소식", src: "(예시) 고용노동부 보도자료", url: "https://www.moel.go.kr", memo: "(예시) 교통 근무 지침에 반영 필요" }),
      C({ t: "(예시) 해외 경찰 흉기 대응 훈련 기사", src: "(예시) 언론 보도", url: "https://www.example.org", vc: [0, 1, 1, 0, 0], cr: 3, st: 1 }),
      C({ t: "(예시) 위키 문서: 열사병", src: "(예시) 위키백과", cr: 6, vc: [0, 0, 1, 0, 0], st: 1 }),
      C({ t: "(예시) 경찰관 직무 스트레스 연구", src: "(예시) 국내 학술지", cr: 1, vc: [1, 1, 1, 1, 0], st: 2 }),
      C({
        t: "(예시) 경찰청 순직·공상 경찰관 발생 현황",
        src: "(예시) 경찰청 경찰통계자료",
        url: "https://www.police.go.kr",
        cr: 0,
        vc: [1, 1, 1, 1, 1],
        tags: "공상, 안전사고, 지구대",
        st: 3,
        p: { ttl: "(예시) 우리가 가장 많이 다치는 곳은 ‘일상 안전사고’", sum: "(예시) 최근 5년 공상 원인 가운데 안전사고가 절반을 넘습니다. 순찰·장비 취급 중 미끄러짐과 부딪힘을 이번 주 근무 전 회의에서 함께 점검하세요.", au: [0, 1, 0, 0], ch: 1, rl: 2, own: 1, rv: "(예시) 경무과장", exp: "" },
      }),
    ],
  };
}

export const ch16: ChapterModule<Ch16Data> = { no: 16, defaults, normalize, toText, progress, sample };

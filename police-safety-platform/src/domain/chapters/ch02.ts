/* 제2장 조직 문화 분석 */
import type { Cfg } from "../config";
import { type ChapterModule, type Tone, isObj, num, numArr, str } from "./types";

export const STEP2 = ["조직을 직접 방문해 관찰했다", "뜻이 분명하지 않은 인공물·절차를 골라냈다", "내부 구성원에게 왜 그렇게 하는지 물었다", "표방된 가치를 찾고 실제로 어떻게 실행되는지 물었다", "표방된 가치와 인공물이 어긋나는 곳을 찾았다", "관찰된 행동을 움직이는 기본 가정을 정리했다"];
export const WF: [string, string][] = [
  ["과신", "사고가 없으니 위험도 낮다고 믿는다. 회의·점검·절차가 예전만큼 지켜지지 않는다."],
  ["고립", "다른 기관·전문 단체와 교류나 비교가 거의 없고, 남의 사고 교훈을 반영하지 않는다."],
  ["방어적·대립적 관계", "권고를 받으면 ‘의무 사항인지’부터 따지고 최소한만 한다. 직원 우려가 경청되지 않는다."],
  ["느슨한 운영", "표준절차·정비·정리정돈·품질 관리가 허술하고, 설계 단계에서 안전이 밀린다."],
  ["생산·일정 우선", "방호 장치·전기 설비 같은 중요한 수리가 업무 일정 때문에 미뤄진다."],
  ["변화 관리 부족", "개편·감원·이전을 영향 검토 없이 추진하고, 바뀐 뒤에도 절차를 고치지 않는다."],
  ["사고·이상 징후 경시", "손실 사건이 축소되거나 보고되지 않고, 원인을 깊이 따지지 않는다."],
  ["비효율적 리더", "문제를 지적하면 방어적이고, 현장에 관여하지 않으며 후속 조치를 챙기지 않는다."],
  ["자기 비판 부재", "외부의 눈이 없고 평가가 비공식적이어서, 운영 현실과 자체 평가가 따로 논다."],
];
export const LMP = ["○", "◐", "●"];
export const PC: [string, string][] = [["사명에 안전이 들어 있다", "공동의 목적이 없고 각자 이익을 챙긴다"], ["안전 노력의 역사와 목적을 알고 있다", "안전 노력에 대한 기억이 거의 없다"], ["안전이 바뀌지 않는 핵심 가치다", "안전은 상황 따라 바뀌는 우선순위일 뿐이다"], ["안전에 대한 믿음과 가정이 긍정적이다", "안전은 본업과 따로 노는 리더십만의 일이다"], ["안전 전통과 의식이 가치를 강화한다", "안전 전통이 없고 회의 안건에도 없다"], ["탁월함을 지향한다", "적당히 하는 것이 규범이다"], ["안전을 함께 책임진다", "공동체 의식이 약하다"], ["안전이 전문 분야로 인정받는다", "안전은 곁다리 업무로 취급된다"], ["소통망이 안전 이야기를 긍정적으로 흘려보낸다", "소통망이 단절되고 대립적이다"], ["리더십이 열려 있고 분명하게 개선을 이끈다", "고위 리더십의 분명한 방향이 없다"], ["서로 이어져 있고 미래를 믿는다", "절망과 의욕 상실이 퍼져 있다"], ["안전이 기관의 성과에 보탬이 된다고 본다", "안전을 비용이자 걸림돌로 본다"]];
export const CT: [string, string][] = [["착취적 권위형", "위에서 결정하고 지시하며, 직원 의견을 거의 묻지 않는다"], ["온정적 권위형", "위에서 결정하되 보살피는 태도를 보이고, 제한적으로 의견을 듣는다"], ["협의형", "결정 전에 직원과 상의하지만 최종 결정은 리더십이 한다"], ["참여형", "직원이 문제 해결과 결정에 참여하고 자원과 권한을 함께 받는다"]];
export const CTA = ["직원 참여형 방식을 바로 들이면 성공하기 어렵습니다. 리더십의 결정 방식에 맞춰 짧고 분명한 보고로 시작하고, 참여는 작은 과제부터 단계적으로 넓히세요.", "리더십이 받아들이기 쉬운 형식(요점 위주 보고)을 쓰고, 직원 의견은 리더십이 직접 듣는 자리를 만들어 전달하세요.", "협의 구조(회의·위원회)를 활용해 안전 안건을 정례화하고, 결정 뒤 후속 조치를 공개하세요.", "참여 구조가 이미 있으니 직원 팀에 예산·권한을 함께 주고 결과를 공유하는 방식이 잘 맞습니다."];
export const CP: [string, string, string][] = [["현상 그대로 유지", "지금 방식을 그대로 두고 안전 절차를 기존 문화에 맞춘다", "기존 문화에 맞추면 당장 마찰은 적지만, 프로그램이 굳어 버릴 위험이 있습니다. 주기적으로 효과를 다시 점검하세요."], ["계획된 변화", "바라는 문화를 정하고 변화 전략을 세운다", "변화의 속도와 방향을 우리가 정할 수 있는 가장 바람직한 경로입니다. 목표 문화와 첫 과제를 문서로 정하세요."], ["강제된 변화", "중대 사고·위기·외부 압력 때문에 바뀔 수밖에 없다", "변화의 성격을 거의 통제할 수 없습니다. 위기 전에 계획된 변화로 옮겨 탈 수 있는 과제를 먼저 찾으세요."]];

export interface Ch2Data {
  st: number[];
  art: { t: string }[];
  /** l: 어긋나는 인공물 인덱스, a: 추론한 기본 가정 */
  val: { t: string; l: number; a: string }[];
  wf: { l: number; m: string }[];
  pc: number[];
  cur: number;
  want: number;
  path: number;
}

const defaults = (): Ch2Data => ({ st: Array(6).fill(0), art: [], val: [], wf: WF.map(() => ({ l: -1, m: "" })), pc: Array(12).fill(0), cur: -1, want: -1, path: -1 });

function normalize(raw: unknown): Ch2Data {
  const o = isObj(raw) ? raw : {};
  const wf = Array.isArray(o.wf) ? o.wf.filter(isObj).map((w) => ({ l: num(w.l, -1), m: str(w.m) })) : [];
  while (wf.length < WF.length) wf.push({ l: -1, m: "" });
  return {
    st: numArr(o.st, 6, 0),
    art: Array.isArray(o.art) ? o.art.filter(isObj).map((a) => ({ t: str(a.t) })) : [],
    val: Array.isArray(o.val) ? o.val.filter(isObj).map((v) => ({ t: str(v.t), l: num(v.l, -1), a: str(v.a) })) : [],
    wf,
    pc: numArr(o.pc, 12, 0),
    cur: num(o.cur, -1),
    want: num(o.want, -1),
    path: num(o.path, -1),
  };
}

/** 인공물 i를 지우면 연결도 정리 */
export function deleteArtifact(d: Ch2Data, i: number): Ch2Data {
  return { ...d, art: d.art.filter((_, k) => k !== i), val: d.val.map((v) => ({ ...v, l: v.l === i ? -1 : v.l > i ? v.l - 1 : v.l })) };
}

export function analyze2(d: Ch2Data, cfg: Cfg) {
  const pairs = d.val.map((v, i) => ({ i, v })).filter((x) => x.v.l >= 0 && d.art[x.v.l]);
  const r = d.wf.filter((w) => w.l === 2).length,
    y = d.wf.filter((w) => w.l === 1).length,
    wn = d.wf.filter((w) => w.l >= 0).length;
  const st: [Tone, string] = r >= cfg.redNow ? ["bad", "즉시 점검 필요"] : r + y >= cfg.redWatch ? ["warn", "주의 관찰"] : ["ok", "현 수준 유지"];
  const ans = d.pc.filter(Boolean).length,
    tot = d.pc.reduce((a, b) => a + b, 0);
  const low = d.pc
    .map((v, i) => ({ v, i }))
    .filter((x) => x.v)
    .sort((a, b) => a.v - b.v || a.i - b.i)
    .slice(0, 3);
  const bd: [Tone, string] = tot >= cfg.posHi ? ["ok", "긍정 문화 쪽"] : tot >= cfg.posMid ? ["warn", "긍정·부정 혼재"] : ["bad", "부정 문화 쪽"];
  return { pairs, r, y, wn, st, ans, tot, low, bd };
}

function toText(d: Ch2Data, cfg: Cfg): string {
  const R = analyze2(d, cfg);
  let t = `■ 제2장 조직 문화 분석\n[문화의 세 수준] 인공물 ${d.art.length} · 표방된 가치 ${d.val.length} · 불일치 ${R.pairs.length}건\n`;
  R.pairs.forEach((x) => (t += `- 말: ${x.v.t || "-"} / 현실: ${d.art[x.v.l].t || "-"} / 기본 가정: ${x.v.a || "미입력"}\n`));
  t += "[경고 신호] " + (R.wn ? `● ${R.r} · ◐ ${R.y} → ${R.st[1]}\n` + d.wf.map((w, i) => (w.l > 0 ? `- ${LMP[w.l]} ${WF[i][0]}${w.m ? ": " + w.m : ""}\n` : "")).join("") : "미입력\n");
  t += "[긍정·부정 문화 12쌍] " + (R.ans === 12 ? `${R.tot}/60 → ${R.bd[1]}\n` + R.low.map((x) => `- 낮음 ${x.v}점: ${PC[x.i][1]}\n`).join("") : `${R.ans}/12 응답\n`);
  t += `[문화 유형] 현재 ${d.cur >= 0 ? CT[d.cur][0] : "미선택"} → 목표 ${d.want >= 0 ? CT[d.want][0] : "미선택"} / 변화 경로 ${d.path >= 0 ? CP[d.path][0] : "미선택"}\n`;
  return t;
}

function progress(d: Ch2Data, cfg: Cfg): number {
  const n = d.wf.filter((w) => w.l >= 0).length + d.pc.filter(Boolean).length + +(d.cur >= 0) + +(d.want >= 0) + +(d.path >= 0) + (analyze2(d, cfg).pairs.length ? 1 : 0);
  return n / (9 + 12 + 3 + 1);
}

function sample(d: Ch2Data): Ch2Data {
  return {
    ...d,
    art: [{ t: "(예시) 지구대 장비실 앞 통로에 상자가 쌓여 있다" }, { t: "(예시) 직장교육 출석은 꼼꼼히 챙기지만 내용은 매년 같다" }],
    val: [
      { t: "(예시) 관서 표어 ‘현장 경찰관의 안전이 최우선’", l: 0, a: "(예시) 출동이 늦어지면 안전 절차는 생략해도 된다" },
      { t: "(예시) 연간 계획의 ‘실효성 있는 직장교육’", l: 1, a: "(예시) 교육은 이수 시간을 채우는 것이 목적이다" },
    ],
  };
}

export const ch02: ChapterModule<Ch2Data> = { no: 2, defaults, normalize, toText, progress, sample };

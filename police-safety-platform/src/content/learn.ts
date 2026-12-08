import SUBN from "./data/SUBN.json";
import LEARN from "./data/LEARN.json";
import MAN from "./data/MAN.json";
import { POLICE_LEARN_EXTRA } from "./learn-police";

export interface LearnContent {
  objectives: string[];
  summary: string;
  easy: string[];
  terms: [string, string][];
  applications: string[];
  review: [string, string][];
  cases: [string, string, string][];
  laws: [string, string, string][];
}

export interface ManualContent {
  what: string;
  when: string[];
  steps: string[];
  reading: [string, string][];
  tips: string[];
  basis: string;
}

type Subn = { obj?: string[]; summ?: string; kid?: string[]; terms?: [string, string][]; app?: string[]; rev?: [string, string][] };
type Learn = { cases?: [string, string, string][]; law?: [string, string, string][] };
type Man = { w: string; wh: string[]; st: string[]; rd: [string, string][]; tp: string[]; b: string };

function mergeUnique(
  base: [string, string, string][] | undefined,
  extra: [string, string, string][] | undefined,
): [string, string, string][] {
  const out: [string, string, string][] = [];
  const seen = new Set<string>();
  for (const item of [...(base ?? []), ...(extra ?? [])]) {
    if (!item[0] || seen.has(item[0])) continue;
    seen.add(item[0]);
    out.push(item);
  }
  return out;
}

export function getLearn(n: number): LearnContent {
  const s = (SUBN as unknown as Record<string, Subn>)[n] ?? {};
  const l = (LEARN as unknown as Record<string, Learn>)[n] ?? {};
  const ex = POLICE_LEARN_EXTRA[n] ?? {};
  return {
    objectives: s.obj ?? [],
    summary: s.summ ?? "",
    easy: s.kid ?? [],
    terms: s.terms ?? [],
    applications: s.app ?? [],
    review: s.rev ?? [],
    cases: mergeUnique(l.cases, ex.cases),
    laws: mergeUnique(l.law, ex.law),
  };
}

export function getManual(n: number): ManualContent | null {
  const m = (MAN as unknown as Record<string, Man>)[n];
  if (!m) return null;
  return { what: m.w, when: m.wh, steps: m.st, reading: m.rd, tips: m.tp, basis: m.b };
}

export function formatManualText(no: number, title: string, m: ManualContent): string {
  const strip = (s: string) => s.replace(/\*\*(.+?)\*\*/g, "$1");
  const L = [
    `[${no}장 ${title} 사용 설명서]`,
    `1. 이 도구는 무엇인가요?\n${strip(m.what)}`,
    `2. 언제 쓰나요?\n${m.when.map((x) => `- ${strip(x)}`).join("\n")}`,
    `3. 이렇게 써요\n${m.steps.map((x, i) => `${i + 1}. ${strip(x)}`).join("\n")}`,
    `4. 결과 읽는 법\n${m.reading.map(([a, b]) => `- ${strip(a)}: ${strip(b)}`).join("\n")}`,
    `5. 자주 하는 실수와 꿀팁\n${m.tips.map((x) => `- ${strip(x)}`).join("\n")}`,
  ];
  if (m.basis) L.push(`교재 근거: ${strip(m.basis)}`);
  return L.join("\n\n");
}

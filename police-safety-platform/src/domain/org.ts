/* 조직 계층: 경찰청(본청) → 시도경찰청 → 경찰서 → 지구대·파출소 */
import SIDO from "@/content/data/SIDO.json";

/** [이름, "지구대" | "파출소"] */
export type SubUnit = [string, string];

export interface OrgDirectory {
  /** 기준일 */
  date: string;
  src: string[];
  /** 기본 내장 목록 여부 */
  base?: boolean;
  /** 시도 → 경찰서 → 지구대·파출소 */
  d: Record<string, Record<string, SubUnit[]>>;
}

export const LEVELS = ["경찰청(본청)", "시도경찰청", "경찰서", "지구대·파출소"] as const;
export type Level = (typeof LEVELS)[number] | "";

/** 고른 소속에서 관서 단계를 정한다 (가장 아래 단계 기준) */
export function deriveLevel(m: { sido: string; ps: string; sub: string }): Level {
  if (m.sido === "본청") return "경찰청(본청)";
  if (m.sub.trim()) return "지구대·파출소";
  if (m.ps.trim()) return "경찰서";
  if (m.sido) return "시도경찰청";
  return "";
}

export function stationsOf(dir: OrgDirectory | null, sido: string): string[] {
  return dir && sido && dir.d[sido] ? Object.keys(dir.d[sido]).sort((a, b) => a.localeCompare(b, "ko")) : [];
}

export function subUnitsOf(dir: OrgDirectory | null, sido: string, ps: string): SubUnit[] {
  const k = findStation(dir, sido, ps);
  return k && dir?.d[sido]?.[k] ? dir.d[sido][k] : [];
}

/** 화면·문서에 쓰는 소속 경로. 예: 서울경찰청 › 서울중부경찰서 › 을지지구대 */
export function orgPath(m: { sido: string; ps: string; sub: string }): string {
  const sido = m.sido ? (m.sido === "본청" ? "경찰청(본청)" : m.sido + "경찰청") : "";
  return [sido, m.sido === "본청" ? "" : m.ps, m.sido === "본청" ? "" : m.sub].filter(Boolean).join(" › ");
}

export function sidoLabel(sido: string, fallback = "소속 미입력"): string {
  return sido ? (sido === "본청" ? "경찰청(본청)" : sido + "경찰청") : fallback;
}

const norm = (s: unknown) => String(s ?? "").replace(/\s+/g, "").trim();

const SIDO_LIST = SIDO as string[];
const SIDO_BY_LEN = [...SIDO_LIST].sort((a, b) => b.length - a.length);
const SIDO_ALT: Record<string, string> = {
  경기도남부: "경기남부",
  경기도북부: "경기북부",
  충청북도: "충북",
  충청남도: "충남",
  전라북도: "전북",
  전라남도: "전남",
  경상북도: "경북",
  경상남도: "경남",
  강원도: "강원",
};

export function normalizeSido(raw: string): string {
  const s = norm(raw).replace(
    /^(서울특별시|부산광역시|대구광역시|인천광역시|광주광역시|대전광역시|울산광역시|세종특별자치시|제주특별자치도|강원특별자치도|전북특별자치도)/,
    (m) => m.slice(0, 2),
  );
  for (const k of SIDO_BY_LEN) if (s.startsWith(k)) return k;
  for (const [alt, k] of Object.entries(SIDO_ALT)) if (s.startsWith(alt)) return k;
  return "";
}

export function normalizeStation(raw: string): string {
  const s = norm(raw).replace(/^경남고성/, "고성");
  if (!s) return "";
  return /경찰서$/.test(s) ? s : s + "경찰서";
}

/** 관서명 표기가 조금 달라도 목록에서 정식 경찰서 이름을 찾는다 */
export function findStation(dir: OrgDirectory | null, sido: string, raw: string): string {
  const o = dir && sido ? dir.d[sido] : undefined;
  const s = norm(raw);
  if (!o || !s) return "";
  if (o[s]) return s;
  const b = s.replace(/경찰서$/, "");
  const cands = [b + "경찰서", b.replace(/서$/, "") + "경찰서", sido + b + "경찰서", sido + b.replace(/서$/, "") + "경찰서"];
  for (const k of cands) if (o[k]) return k;
  return "";
}

export function countOrgDirectory(dir: OrgDirectory | null): { stations: number; subUnits: number } {
  let stations = 0;
  let subUnits = 0;
  if (dir) {
    for (const sd of Object.keys(dir.d)) {
      for (const ps of Object.keys(dir.d[sd])) {
        stations += 1;
        subUnits += dir.d[sd][ps].length;
      }
    }
  }
  return { stations, subUnits };
}

function normalizeUnitType(name: string, rawType: string): string {
  const t = norm(rawType);
  if (/지구대/.test(t) || /지구대$/.test(name)) return "지구대";
  if (/파출소/.test(t) || /파출소$/.test(name)) return "파출소";
  if (/치안센터/.test(t) || /치안센터$/.test(name)) return "치안센터";
  return t || "";
}

/** RFC 4180 호환 CSV 행 파서 */
export function parseCsvRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += c;
      }
    } else if (c === '"') {
      inQuotes = true;
    } else if (c === ",") {
      row.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += c;
    }
  }
  if (field || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((x) => x.trim()));
}

/** UTF-8 우선, 깨진 문자가 많으면 EUC-KR로 재디코딩 */
export function decodeOrgBuffer(buf: ArrayBuffer | Uint8Array): string {
  const u8 = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let t = new TextDecoder("utf-8").decode(u8);
  if ((t.match(/\uFFFD/g) ?? []).length > 3) {
    try {
      t = new TextDecoder("euc-kr").decode(u8);
    } catch {
      // ignore if euc-kr unavailable
    }
  }
  return t.replace(/^\uFEFF/, "");
}

export interface ParsedOrgCsv {
  d: Record<string, Record<string, SubUnit[]>>;
  stations: number;
  subUnits: number;
}

/** 경찰청 공공데이터 CSV(경찰서/지구대·파출소) 파싱 */
export function parseOrgCsv(text: string): ParsedOrgCsv | null {
  const rows = parseCsvRows(text);
  const hi = rows.findIndex((r) => r.some((x) => /시도|지방청|시·도/.test(x)) && r.some((x) => /경찰서|관서/.test(x)));
  if (hi < 0) return null;
  const H = rows[hi].map(norm);
  const fi = (re: RegExp) => H.findIndex((h) => re.test(h));
  const cs = fi(/시도|지방청|시·도/);
  const cp = H.findIndex((h) => /^(경찰서|경찰서명|관할경찰서|소속경찰서|본서)$/.test(h));
  const cn = fi(/관서명|지구대|파출소|명칭|시설명/);
  const ct = fi(/^구분|유형|종류/);
  if (cs < 0 || (cp < 0 && cn < 0)) return null;

  const d: Record<string, Record<string, SubUnit[]>> = {};
  let stations = 0;
  let subUnits = 0;

  for (const r of rows.slice(hi + 1)) {
    const sd = normalizeSido(r[cs] ?? "");
    if (!sd) continue;
    let ps = cp >= 0 ? normalizeStation(r[cp] ?? "") : "";
    let nm = cn >= 0 ? norm(r[cn] ?? "") : "";
    if (!ps && /경찰서$/.test(nm)) {
      ps = nm;
      nm = "";
    }
    if (!ps) continue;
    const o = (d[sd] ??= {});
    if (!o[ps]) {
      o[ps] = [];
      stations += 1;
    }
    if (nm && nm !== ps && !/경찰서$/.test(nm)) {
      const ty = normalizeUnitType(nm, ct >= 0 ? (r[ct] ?? "") : "");
      if (ty === "치안센터") continue;
      if ((ty === "지구대" || ty === "파출소") && !/(지구대|파출소)$/.test(nm)) nm += ty;
      if (!o[ps].some((x) => x[0] === nm)) {
        o[ps].push([nm, ty]);
        subUnits += 1;
      }
    }
  }
  return stations ? { d, stations, subUnits } : null;
}

/** 기존 조직 목록에 CSV 파싱 결과를 병합한 새 목록을 반환한다 */
export function mergeOrgDirectory(base: OrgDirectory, parsed: ParsedOrgCsv, sourceName: string): OrgDirectory {
  const next: OrgDirectory = {
    date: new Date().toISOString().slice(0, 10),
    src: [...base.src],
    base: false,
    d: structuredClone(base.d),
  };
  for (const sd of Object.keys(parsed.d)) {
    const o = (next.d[sd] ??= {});
    for (const ps of Object.keys(parsed.d[sd])) {
      const a = (o[ps] ??= []);
      for (const item of parsed.d[sd][ps]) {
        if (!a.some((y) => y[0] === item[0])) a.push([item[0], item[1]]);
      }
    }
  }
  const cleanSrc = sourceName.replace(/\.csv$/i, "").trim();
  if (cleanSrc && !next.src.includes(cleanSrc)) next.src.push(cleanSrc);
  return next;
}

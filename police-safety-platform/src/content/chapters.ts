import CHT from "./data/CHT.json";
import TOOLN from "./data/TOOLN.json";
import MOD from "./data/MOD.json";

export const NCH = 16;
export const CHAPTER_NOS = Array.from({ length: NCH }, (_, i) => i + 1);

export interface ChapterInfo {
  no: number;
  title: string;
  short: string;
  pages?: string;
  tool: string;
}

const cht = CHT as unknown as Record<string, [string, string, string?]>;
const tooln = TOOLN as Record<string, string>;

export const CHAPTERS: ChapterInfo[] = CHAPTER_NOS.map((no) => {
  const [title, short, pages] = cht[no];
  return { no, title, short, pages, tool: tooln[no] };
});

export function chapterInfo(no: number): ChapterInfo | undefined {
  return CHAPTERS[no - 1];
}

/** 원본의 모듈 5묶음: [묶음 이름, 장 번호들] */
export const MODULES = (MOD as [string, number[]][]).map(([name, chapters]) => ({ name, chapters }));

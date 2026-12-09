/* 동아대학교 심벌(왼쪽)과 재난관리학과 DADEM 엠블럼(오른쪽). 원본: 워크스페이스 루트 '동아대학교 심벌.png/.jpg' */
import universitySymbol from "@/assets/brand/donga-university.png";
import deptSymbol from "@/assets/brand/dadem.png";
import { cx } from "@/components/ui";

function Symbol({ src, alt, className }: { src: string; alt: string; className?: string }) {
  return (
    // 단일 HTML판에서도 같은 코드가 돌아야 해서 next/image 대신 img를 쓴다 (128px 원본, 작은 크기로 표시)
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={alt} title={alt} width={36} height={36} draggable={false} className={cx("h-9 w-9 shrink-0 select-none rounded-full", className)} />
  );
}

export function UniversitySymbol({ className }: { className?: string }) {
  return <Symbol src={universitySymbol.src} alt="동아대학교 심벌" className={className} />;
}

export function DeptSymbol({ className }: { className?: string }) {
  return <Symbol src={deptSymbol.src} alt="동아대학교 재난관리학과(DADEM) 엠블럼" className={className} />;
}

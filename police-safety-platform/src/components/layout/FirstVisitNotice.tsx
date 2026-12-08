"use client";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui";

const STORAGE_KEY = "psp-notice-seen-v1";

export function FirstVisitNotice() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try {
      if (!localStorage.getItem(STORAGE_KEY)) {
        const id = requestAnimationFrame(() => setVisible(true));
        return () => cancelAnimationFrame(id);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  if (!visible) return null;

  const dismiss = () => {
    try {
      localStorage.setItem(STORAGE_KEY, new Date().toISOString());
    } catch {
      // ignore
    }
    setVisible(false);
  };

  return (
    <section
      role="region"
      aria-label="이용 안내"
      className="mb-5 rounded-xl border border-line bg-surface-2 px-4 py-3 text-[13px] text-ink"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1 space-y-1">
          <p className="text-[14px] font-bold text-ink">이용 안내 (내부 학습·자체 점검 시범판)</p>
          <ul className="list-disc space-y-1 pl-5 text-mut">
            <li>
              <b className="text-ink">용도</b>: 경찰 관서의 안전문화 학습과 자체 점검 참고 도구입니다. 개인·부서 평가나 징계 근거로 쓰지 말고, 법정 점검을 대체하지 않습니다.
            </li>
            <li>
              <b className="text-ink">보안·개인정보</b>: 작전·경비 계획, 국가중요시설, 비공개 문서, 개인을 알아볼 수 있는 실명·연락처는 입력하지 마세요.
            </li>
            <li>
              <b className="text-ink">저장</b>: 입력은 이 서버의 담당자별 공간에 자동 저장되며, ‘종합·저장’에서 JSON 백업으로 보관할 수 있습니다.
            </li>
          </ul>
        </div>
        <Button variant="ghost" size="sm" onClick={dismiss}>
          확인했습니다
        </Button>
      </div>
    </section>
  );
}

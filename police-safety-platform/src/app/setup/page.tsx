import type { Metadata } from "next";
import { Suspense } from "react";
import { SetupView } from "@/components/auth/AuthViews";

export const metadata: Metadata = { title: "최초 설정" };

export default function Page() {
  return (
    <Suspense fallback={null}>
      <SetupView />
    </Suspense>
  );
}

import type { Metadata } from "next";
import { Suspense } from "react";
import { AccountView } from "@/components/auth/AuthViews";

export const metadata: Metadata = { title: "내 계정" };

export default function Page() {
  return (
    <Suspense fallback={null}>
      <AccountView />
    </Suspense>
  );
}

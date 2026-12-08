import type { Metadata } from "next";
import { SignalBoard } from "@/components/signal/SignalBoard";

export const metadata: Metadata = { title: "현장 위험 빠른 점검" };

export default function Page() {
  return <SignalBoard />;
}

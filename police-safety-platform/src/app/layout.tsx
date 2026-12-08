import type { Metadata } from "next";
import { AppShell } from "@/components/layout/AppShell";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "경찰 안전문화 학습·진단 플랫폼", template: "%s · 경찰 안전문화 학습·진단" },
  description: "교재 16개 장의 구조로 경찰 관서의 안전문화를 배우고 점검하는 내부 학습용 플랫폼",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ko">
      <body>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}

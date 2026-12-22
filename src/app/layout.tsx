import type { Metadata, Viewport } from "next";
import { Gothic_A1, Hanken_Grotesk, Silkscreen, Spline_Sans_Mono } from "next/font/google";
import "./globals.css";
import { MeetingMirrorProvider } from "@/context/MeetingMirrorProvider";
import { HeaderNav } from "@/components/meetingmirror/HeaderNav";
import { LanguageProvider } from "@/i18n/LanguageProvider";

/* Print and UI. Korean glyphs arrive in many small slices, so they are never preloaded. */
const print = Hanken_Grotesk({ variable: "--font-print", subsets: ["latin"] });
const printKr = Gothic_A1({ variable: "--font-print-kr", weight: ["500", "700", "900"], preload: false });
/* Bitmap face: row and stage indices only. ASCII only, never prose or clock times. */
const pixel = Silkscreen({ variable: "--font-pixel", weight: "700", subsets: ["latin"] });
/* Timestamps only. */
const digits = Spline_Sans_Mono({ variable: "--font-digits", weight: "500", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "MeetingMirror · 회의록 실행 검증",
  description:
    "회의에서 한 말이 회의록에 얼마나 남았는지 점으로 보여줘요. 빠진 조건을 채우고, 내일 아침이 어떻게 흘러갈지 미리 확인해요.",
};

export const viewport: Viewport = {
  themeColor: "#E4E6E5",
  colorScheme: "light",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="ko"
      data-scroll-behavior="smooth"
      className={`${print.variable} ${printKr.variable} ${pixel.variable} ${digits.variable} h-full antialiased`}
    >
      <body className="relative flex min-h-[100dvh] flex-col text-ink">
        <LanguageProvider>
          <MeetingMirrorProvider>
            <HeaderNav />
            <main className="flex-1">{children}</main>
          </MeetingMirrorProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}

import type { Metadata, Viewport } from "next";
import { Gothic_A1, Hanken_Grotesk, Nanum_Pen_Script, Spline_Sans_Mono } from "next/font/google";
import "./globals.css";
import { MeetingMirrorProvider } from "@/context/MeetingMirrorProvider";
import { HeaderNav } from "@/components/meetingmirror/HeaderNav";
import { LanguageProvider } from "@/i18n/LanguageProvider";

/* Print and UI. Korean glyphs arrive in many small slices, so they are never preloaded. */
const print = Hanken_Grotesk({ variable: "--font-print", subsets: ["latin"] });
const printKr = Gothic_A1({ variable: "--font-print-kr", weight: ["500", "700", "900"], preload: false });
/* The pen: short handwritten phrases only. */
const pen = Nanum_Pen_Script({ variable: "--font-pen", weight: "400", preload: false });
/* Timestamps and row numbers only. */
const digits = Spline_Sans_Mono({ variable: "--font-digits", weight: "500", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "MeetingMirror · 회의록 교정",
  description:
    "회의록을 실제 대화와 대조해 빠진 줄을 찾고, 그 자리에 바로 써넣어 드려요. 팀에 보낼 확인 메시지까지 한 번에.",
};

export const viewport: Viewport = {
  themeColor: "#B5D5DF",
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
      className={`${print.variable} ${printKr.variable} ${pen.variable} ${digits.variable} h-full antialiased`}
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

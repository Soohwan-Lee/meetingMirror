import type { Metadata, Viewport } from "next";
import { JetBrains_Mono, Noto_Sans_KR, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { MeetingMirrorProvider } from "@/context/MeetingMirrorProvider";
import { HeaderNav } from "@/components/meetingmirror/HeaderNav";
import { LanguageProvider } from "@/i18n/LanguageProvider";

/* UI. Korean glyphs arrive in many small slices, so they are never preloaded. */
const sans = Plus_Jakarta_Sans({
  variable: "--font-print",
  weight: ["500", "600", "700", "800"],
  subsets: ["latin"],
});
const sansKr = Noto_Sans_KR({ variable: "--font-print-kr", weight: ["400", "500", "600", "700"], preload: false });
/* Timestamps and numeric chips only, never Korean. Used at 500 and 600; the variable file
   covers both, and Turbopack cannot load the fixed-weight ones. */
const digits = JetBrains_Mono({ variable: "--font-digits", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "MeetingMirror · 내일 아침 리허설",
  description:
    "회의록은 한 줄인데 내일 아침은 두 갈래일 수 있어요. 보내기 전에 1분만 미리 돌려보고, 빠진 조건을 채워 보세요.",
};

export const viewport: Viewport = {
  themeColor: "#F7F7F5",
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
      className={`${sans.variable} ${sansKr.variable} ${digits.variable} h-full antialiased`}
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

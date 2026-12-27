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
  title: "MeetingMirror · 회의 뒤 맞춰보기",
  description:
    "회의가 끝난 뒤 1분, 회의록에서 빠진 조건은 팀과 맞추고 내 예상은 혼자 돌아봐요.",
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

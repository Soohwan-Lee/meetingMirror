import type { Metadata, Viewport } from "next";
import { IBM_Plex_Mono, IBM_Plex_Sans, IBM_Plex_Sans_KR } from "next/font/google";
import "./globals.css";
import { MeetingMirrorProvider } from "@/context/MeetingMirrorProvider";
import { HeaderNav } from "@/components/meetingmirror/HeaderNav";
import { LanguageProvider } from "@/i18n/LanguageProvider";

/* One family in two scripts. Korean glyphs arrive in many small slices, so they are never
   preloaded. */
const sans = IBM_Plex_Sans({ variable: "--font-print", subsets: ["latin"] });
const sansKr = IBM_Plex_Sans_KR({ variable: "--font-print-kr", weight: ["400", "500", "600"], preload: false });
/* ASCII clock times and indices only, never Korean. */
const digits = IBM_Plex_Mono({ variable: "--font-digits", weight: ["500", "600"], subsets: ["latin"] });

export const metadata: Metadata = {
  title: "MeetingMirror · 회의 뒤 맞춰보기",
  description:
    "회의가 끝난 뒤 1분, 회의록에서 빠진 조건은 팀과 맞추고 내 예상은 혼자 돌아봐요.",
};

export const viewport: Viewport = {
  themeColor: "#EEE9DF",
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

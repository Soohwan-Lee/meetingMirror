import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, IBM_Plex_Sans_KR } from "next/font/google";
import "./globals.css";
import { MeetingMirrorProvider } from "@/context/MeetingMirrorProvider";
import { HeaderNav } from "@/components/meetingmirror/HeaderNav";
import { LanguageProvider } from "@/i18n/LanguageProvider";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const ibmPlexSansKr = IBM_Plex_Sans_KR({
  variable: "--font-kr",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "MeetingMirror — 회의 끝, 정말 다 같은 생각이었을까요?",
  description:
    "회의록을 보기 전에 각자의 기억을 먼저 적고 실제 대화와 비교해, 미처 말하지 못한 생각을 찾고 다음 회의를 준비하세요.",
};

export const viewport: Viewport = {
  themeColor: "#F7F6F3",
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
      className={`${geistSans.variable} ${geistMono.variable} ${ibmPlexSansKr.variable} h-full antialiased`}
    >
      <body className="flex min-h-[100dvh] flex-col bg-paper text-ink">
        <LanguageProvider>
          <MeetingMirrorProvider>
            <HeaderNav />
            <main className="flex-1">
              <div className="mx-auto max-w-[1360px] px-4 py-6 sm:px-8 lg:px-10">
                {children}
              </div>
            </main>
          </MeetingMirrorProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}

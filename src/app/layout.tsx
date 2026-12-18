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
    "회의록은 맞는데, 내일 할 일은 다를 수 있어요. 실제 대화에서 회의록이 빠뜨린 조건을 찾아 한 줄 보태고, 팀에 보낼 확인 메시지까지 만들어 드려요.",
};

export const viewport: Viewport = {
  themeColor: "#F5F7FA",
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
      <body className="relative flex min-h-[100dvh] flex-col text-ink">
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

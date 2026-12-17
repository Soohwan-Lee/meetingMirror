import type { Metadata } from "next";
import { Geist, Geist_Mono, IBM_Plex_Sans_KR, Space_Grotesk } from "next/font/google";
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

const spaceGrotesk = Space_Grotesk({
  variable: "--font-display",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
});

const ibmPlexSansKr = IBM_Plex_Sans_KR({
  variable: "--font-kr",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "MeetingMirror — Same Transcript, Different Meetings",
  description:
    "Expose post-meeting false consensus and silent dissent by overlaying blind participant recall onto a shared verbatim conversation score.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="ko"
      className={`${geistSans.variable} ${geistMono.variable} ${spaceGrotesk.variable} ${ibmPlexSansKr.variable} h-full antialiased`}
    >
      <body className="min-h-[100dvh] flex flex-col bg-[#0A0B0D] text-[#F4F5F7]">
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

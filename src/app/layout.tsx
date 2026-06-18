import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { MeetingMirrorProvider } from "@/context/MeetingMirrorProvider";
import { AppHeader, Stepper } from "@/components/meetingmirror/Stepper";
import { LanguageProvider } from "@/i18n/LanguageProvider";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "MeetingMirror",
  description:
    "Reflective AI feedback for meeting and collaboration behavior.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-[#f6f3ee] text-stone-950">
        <LanguageProvider>
          <MeetingMirrorProvider>
            <AppHeader />
            <Stepper />
            <main className="flex-1">
              <div className="mx-auto max-w-7xl px-5 py-8 sm:px-8 lg:px-10">
                {children}
              </div>
            </main>
          </MeetingMirrorProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}

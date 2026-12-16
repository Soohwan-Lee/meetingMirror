import type { Metadata } from "next";
import { AppHeader } from "@/components/AppHeader";
import { MeetingStoreProvider } from "@/context/MeetingStore";
import { LanguageProvider } from "@/i18n/LanguageProvider";
import "./globals.css";

export const metadata: Metadata = {
  title: "Meeting Mirror",
  description: "A quiet meeting reflection tool for seeing how you show up over time.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html className="h-full" lang="en">
      <body className="min-h-full bg-base text-ink antialiased">
        <LanguageProvider>
          <MeetingStoreProvider>
            <AppHeader />
            <main className="mx-auto min-h-[calc(100vh-65px)] min-w-0 max-w-3xl px-5 py-12 sm:px-8 sm:py-16">
              {children}
            </main>
          </MeetingStoreProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}

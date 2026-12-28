import type { Metadata, Viewport } from "next";
import { Geist_Mono, Noto_Sans_KR, Schibsted_Grotesk } from "next/font/google";
import "./globals.css";
import { MeetingMirrorProvider } from "@/context/MeetingMirrorProvider";
import { HeaderNav } from "@/components/meetingmirror/HeaderNav";
import { LanguageProvider } from "@/i18n/LanguageProvider";

/* One grotesque for Latin and one gothic for Hangul, both variable. Korean glyphs arrive in
   many small slices, so they are never preloaded. */
const latin = Schibsted_Grotesk({ variable: "--font-latin", subsets: ["latin"] });
const korean = Noto_Sans_KR({ variable: "--font-kr", preload: false });
/* ASCII clock times and indices only, never Korean. */
const digits = Geist_Mono({ variable: "--font-digits", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "MeetingMirror · 회의 뒤 맞춰보기",
  description:
    "회의가 끝난 뒤 1분, 회의록에서 빠진 조건은 팀과 맞추고 내 예상은 혼자 돌아봐요.",
};

export const viewport: Viewport = {
  themeColor: "#FFFFFF",
  colorScheme: "light",
};

const STUDY_PREPAINT_SCRIPT =
  '(function(){var d=document.documentElement,m=false;try{var p=new URLSearchParams(location.search),c=(p.get("condition")||"").trim().toUpperCase(),md=(p.get("mode")||"").trim().toLowerCase();m=/^C[012]$/.test(c)||md==="research";}catch(e){}if(!m){try{var ks=["meetingmirror:v7","meetingmirror:v6","meetingmirror:v5","meetingmirror:v4","meetingmirror:v3"],s="";for(var i=0;i<ks.length;i++){var v=sessionStorage.getItem(ks[i]);if(v){s=v;break;}}m=/"studyCondition":"C[012]"|"isResearchMode":true/.test(s);}catch(e){}}if(m){d.dataset.studyPending="true";d.dataset.ink="plain";}})();';

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="ko"
      data-surface="daylight"
      data-scroll-behavior="smooth"
      suppressHydrationWarning
      className={`${latin.variable} ${korean.variable} ${digits.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: STUDY_PREPAINT_SCRIPT }} />
      </head>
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

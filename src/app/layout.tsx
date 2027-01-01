import type { Metadata, Viewport } from "next";
import { Geist_Mono, Noto_Sans_KR } from "next/font/google";
import "./globals.css";
import { MeetingMirrorProvider } from "@/context/MeetingMirrorProvider";
import { HeaderNav } from "@/components/meetingmirror/HeaderNav";
import { LanguageProvider } from "@/i18n/LanguageProvider";

/* Latin uses the system stack Fluent 2 Web ships with (see --font-latin in globals.css).
   Korean glyphs arrive in many small slices, so they are never preloaded. */
const korean = Noto_Sans_KR({ variable: "--font-kr", preload: false });
/* ASCII clock times and indices only, never Korean. */
const digits = Geist_Mono({ variable: "--font-digits", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "MeetingMirror · 회의 뒤 맞춰보기",
  description:
    "회의가 끝난 뒤 1분, 회의록에서 빠진 조건은 팀과 맞추고 내 예상은 혼자 돌아봐요.",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fafafa" },
    { media: "(prefers-color-scheme: dark)", color: "#1f1f1f" },
  ],
  colorScheme: "light dark",
};

const STUDY_PREPAINT_SCRIPT =
  '(function(){var d=document.documentElement,m=false,l=false;try{var p=new URLSearchParams(location.search),c=(p.get("condition")||"").trim().toUpperCase(),md=(p.get("mode")||"").trim().toLowerCase();l=/^C[012]$/.test(c);m=l||md==="research";}catch(e){}if(!m){try{var ks=["meetingmirror:v7","meetingmirror:v6","meetingmirror:v5","meetingmirror:v4","meetingmirror:v3"],s="";for(var i=0;i<ks.length;i++){var v=sessionStorage.getItem(ks[i]);if(v){s=v;break;}}m=/"studyCondition":"C[012]"|"isResearchMode":true/.test(s);l=/"studyCondition":"C[012]"/.test(s);}catch(e){}}if(l){d.dataset.theme="light";}if(m){d.dataset.studyPending="true";d.dataset.ink="plain";}})();';

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="ko"
      data-scroll-behavior="smooth"
      suppressHydrationWarning
      className={`${korean.variable} ${digits.variable} h-full antialiased`}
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

import type { Metadata, Viewport } from "next";
import { Figtree, Unbounded } from "next/font/google";
import { Suspense } from "react";
import { AlertsWatcher } from "@/components/alerts";
import { FollowWatcher } from "@/components/follow-watcher";
import { QuickBuySheet } from "@/components/quick-buy";
import { SettingsSync } from "@/components/live";
import { ViewChooser, ViewProgress } from "@/components/mode";
import { NavProgress } from "@/components/nav-progress";
import { VIEW_COOKIE } from "@/lib/view-name";
import { shareMeta, SITE_DESCRIPTION, SITE_TITLE, SITE_URL } from "@/lib/site";
import { Shell } from "@/components/nav";
import { WalletProvider } from "@/components/wallet-provider";
import { WeekNotice } from "@/components/week-home";
import { MoneySync } from "@/components/local-money";
import "./globals.css";

const figtree = Figtree({ variable: "--font-figtree", subsets: ["latin"] });
const unbounded = Unbounded({ variable: "--font-unbounded", subsets: ["latin"], weight: ["500", "700"] });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: SITE_TITLE, template: "%s | Zolvy" },
  description: SITE_DESCRIPTION,
  // Pages that set only a title and a line share this card; token and coin pages set their own.
  ...shareMeta(SITE_TITLE, SITE_DESCRIPTION),
  applicationName: "Zolvy",
  appleWebApp: { capable: true, title: "Zolvy", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F4F5FB" },
    { media: "(prefers-color-scheme: dark)", color: "#0F1020" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" suppressHydrationWarning className={`${figtree.variable} ${unbounded.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col pb-[calc(56px+env(safe-area-inset-bottom))] lg:pb-0 lg:pl-[232px]">
        {/*
          Before the first paint: the view from its cookie (and, with no cookie yet, the first visit dialog),
          then a theme forced in Settings and the other display choices, so the page never flashes the wrong one.
        */}
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){var r=document.documentElement;var v=(document.cookie.match(/(?:^|;\\s*)${VIEW_COOKIE}=(simple|full)/)||[])[1];r.dataset.mode=v==="full"?"full":"simple";if(!v)r.dataset.choose="1";try{var s=JSON.parse(localStorage.getItem("zolvy.settings.v1")||"{}");if(s.theme==="light"||s.theme==="dark")r.dataset.theme=s.theme;if(s.tape===false)r.dataset.tape="off";if(s.dense===true)r.dataset.dense="on";if(s.safeColors===true)r.dataset.colors="safe"}catch(e){}})()`,
          }}
        />
        <ViewProgress />
        <NavProgress />
        <SettingsSync />
        <WalletProvider>
          <Suspense>
            <Shell />
          </Suspense>
          {children}
          <FollowWatcher />
          <AlertsWatcher />
          <Suspense>
            <WeekNotice />
          </Suspense>
          <MoneySync />
          <QuickBuySheet />
        </WalletProvider>
        <ViewChooser />
      </body>
    </html>
  );
}

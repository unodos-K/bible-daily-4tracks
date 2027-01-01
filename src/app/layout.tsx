import type { Metadata, Viewport } from "next";
import "./globals.css";
import { uiVersions } from "@/lib/uiVersions";
import { SettingsProvider } from "@/contexts/SettingsContext";
import KakaoInit from "@/components/KakaoInit";
import NicknameGuard from "@/components/NicknameGuard";
import MainLayout from "@/components/MainLayout";
import Script from "next/script";
import AuthProvider from "@/components/AuthProvider";
import { UIVersionProvider } from "@/contexts/UIVersionContext";

export const metadata: Metadata = {
  title: "One Verse 성경읽기",
  description: "하루 네 장, 내게 남은 한 구절",
  manifest: "/manifest.json",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/icon.png", type: "image/png" },
    ],
    apple: "/icons/icon-192x192.png",
  },
  appleWebApp: {
    capable: true,
    title: "One Verse 성경읽기",
    statusBarStyle: "black-translucent",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko" suppressHydrationWarning className="bg-canvas">
      <head>
        <meta name="theme-color" content="#f7f9f9" suppressHydrationWarning data-app-theme-color="true" />
        <Script id="apply-initial-theme" strategy="beforeInteractive">{`
          try {
            const root = document.documentElement;
            const style = localStorage.getItem("one-verse-ui-version");
            root.dataset.uiVersion = ${JSON.stringify(uiVersions)}.includes(style) ? style : "classic";
            const savedTheme = localStorage.getItem("bible_app_theme");
            const isDark = savedTheme === "dark" || (!savedTheme && window.matchMedia("(prefers-color-scheme: dark)").matches) || (savedTheme === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
            root.classList.toggle("dark", isDark);
            const canvas = getComputedStyle(root).getPropertyValue("--ov-canvas").trim();
            if (canvas) document.querySelector('meta[data-app-theme-color="true"]')?.setAttribute("content", canvas);
          } catch (_) {}
        `}</Script>
        <Script
          src="https://t1.kakaocdn.net/kakao_js_sdk/2.7.2/kakao.min.js"
          strategy="beforeInteractive"
        />
      </head>
      <body className="bg-canvas text-ink selection:bg-mark selection:text-mark-ink">
        <KakaoInit />
        <UIVersionProvider><AuthProvider>
          <NicknameGuard />
          <SettingsProvider><MainLayout>{children}</MainLayout></SettingsProvider>
        </AuthProvider></UIVersionProvider>
      </body>
    </html>
  );
}

"use client";

import React from "react";
import { usePathname } from "next/navigation";
import { BottomNavigation } from "./BottomNavigation";
import NotificationProvider from "./notifications/NotificationProvider";

export default function MainLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isMemoPage = pathname?.startsWith("/memo");

  const isVersePage = pathname?.startsWith("/verse");
  const isSettingsPage = pathname?.startsWith("/settings");
  const isReadPage = pathname === "/read" || pathname?.startsWith("/read");
  const isFriendsPage = pathname === "/friends" || pathname?.startsWith("/friends/");
  const isFriendDetailPage = pathname?.startsWith("/friend/");
  const isCollection = pathname === "/one-verse";
  const isGuidePage = pathname === "/journey" || pathname === "/guide" || pathname === "/guide/reading";
  const isHomePage = pathname === "/home";
  const isMainTab = isHomePage || pathname === "/read" || isCollection || pathname === "/friends";
  const isAdminPage = pathname === "/admin" || pathname?.startsWith("/admin/");
  const hideBottomNav = isMemoPage || isVersePage || isSettingsPage || isGuidePage;
  const showBottomNav = !hideBottomNav && pathname !== "/" && pathname !== "/login";
  const hasPageScrollContainer = isReadPage || isMemoPage || isFriendsPage || isFriendDetailPage || isCollection;

  // Home grows with its content. Let gestures reach the document scroll area.
  const scrollClass = isAdminPage || isGuidePage
    ? "overflow-visible"
    : hasPageScrollContainer
      ? "flex flex-col overflow-hidden"
      : isHomePage
        ? "overflow-y-auto"
        : "overflow-y-auto overscroll-y-contain";

  // Keep the status bar inset outside each tab's content and add breathing room on phones.
  const tabInset = isMainTab
    ? "pt-[env(safe-area-inset-top,0px)] max-sm:pt-[calc(env(safe-area-inset-top,0px)+12px)]"
    : "";

  return (
    <NotificationProvider>
      <div className={`relative mx-auto flex ${hasPageScrollContainer && showBottomNav ? 'h-dvh' : 'min-h-screen'} w-full ${isAdminPage ? 'max-w-6xl' : 'max-w-2xl'} flex-col border-x border-line bg-canvas ${isMainTab ? 'sm:shadow-xl' : 'shadow-xl'}`}>
        <main className={`app-main flex-1 min-h-0 w-full ${tabInset} ${showBottomNav ? 'pb-[calc(4rem+env(safe-area-inset-bottom))]' : ''} ${scrollClass} bg-canvas`}>
          {children}
        </main>
      </div>
      {showBottomNav && <BottomNavigation />}
    </NotificationProvider>
  );
}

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
  const isAdminPage = pathname === "/admin" || pathname?.startsWith("/admin/");
  const hideBottomNav = isMemoPage || isVersePage || isSettingsPage;
  const showBottomNav = !hideBottomNav && pathname !== "/" && pathname !== "/login";
  const hasPageScrollContainer = isReadPage || isMemoPage || isFriendsPage || isFriendDetailPage || isCollection;

  return (
    <NotificationProvider>
      <div className={`relative mx-auto flex ${hasPageScrollContainer && showBottomNav ? 'h-dvh' : 'min-h-screen'} w-full ${isAdminPage ? 'max-w-6xl' : 'max-w-2xl'} flex-col border-x border-stone-200 bg-stone-50 shadow-xl dark:border-stone-800 dark:bg-stone-950`}>
        <main className={`app-main flex-1 min-h-0 w-full ${showBottomNav ? 'pb-[calc(4rem+env(safe-area-inset-bottom))]' : ''} ${isAdminPage ? 'overflow-visible' : hasPageScrollContainer ? 'flex flex-col overflow-hidden' : 'overflow-y-auto overscroll-y-contain'} bg-stone-50 dark:bg-stone-950`}>
          {children}
        </main>
      </div>
      {showBottomNav && <BottomNavigation />}
    </NotificationProvider>
  );
}

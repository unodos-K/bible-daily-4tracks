"use client";
import { Bell } from 'lucide-react';
import { useNotifications } from './NotificationProvider';

export default function NotificationBell() {
  const notifications = useNotifications();
  if (!notifications) return null;
  return <button type="button" data-notification-bell="true" onClick={(event) => notifications.openPanel(event.currentTarget)} aria-haspopup="dialog"
    aria-label={`알림${notifications.count ? `, 읽지 않은 알림 ${notifications.count}개` : ''}`}
    className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:bg-line focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-action">
    <Bell size={21} strokeWidth={1.8} />
    {notifications.count > 0 && <span aria-hidden="true" className="absolute right-0 top-0 min-w-4 rounded-full bg-action px-1 text-center text-[10px] font-bold leading-4 text-on-action">{notifications.count > 99 ? '99+' : notifications.count}</span>}
  </button>;
}

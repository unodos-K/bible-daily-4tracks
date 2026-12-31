"use client";
import NotificationBell from '@/components/notifications/NotificationBell';

import React from "react";
import Link from "next/link";
import { AlertCircle, ArrowRight, BookMarked, BookOpen, CalendarDays, CheckCircle2, ChevronDown, ChevronRight, Footprints, Heart, Pin, Settings } from "lucide-react";
import { useHomeDashboard } from "@/hooks/useHomeDashboard";
import { calculateDaysSince, clampReadingDay } from "@/hooks/bible-reader/dayUtils";
import { getReadingProgress } from "@/lib/readingRecords";
import ScheduleBottomSheet from "@/components/home/ScheduleBottomSheet";
import OneVerseJourney from "@/components/home/OneVerseJourney";
import SplashScreen from "@/components/home/SplashScreen";
import { formatSchedule } from "@/lib/bibleFormat";
import type { OneVerseRecordsMap } from "@/lib/storage";
import scheduleData from "@/data/Bible_Reading_Schedule_365.json";

function getSafeDayIndex(dayIndex: number) {
  return Math.min(Math.max(dayIndex, 1), scheduleData.length);
}

function getScheduleParts(dayIndex: number) {
  return formatSchedule(scheduleData[getSafeDayIndex(dayIndex) - 1]);
}

function ReadingAction({ day, mode }: { day: number; mode: "today" | "resume" | "resumeToday" }) {
  const [expanded, setExpanded] = React.useState(false);
  const panelId = React.useId();
  const today = mode !== "resume";
  const Icon = today ? CalendarDays : BookOpen;
  const label = { today: "오늘 본문 읽기", resume: "이어서 읽기", resumeToday: "오늘 이어서 읽기" }[mode];
  const title = today ? "오늘의 분량" : "마지막 읽은 본문";

  return (
    <div>
      <div
        data-v2-home-read-primary={today || undefined}
        data-v2-home-read-secondary={!today || undefined}
        className={`flex min-h-14 rounded-xl border shadow-sm ${today
          ? "border-transparent bg-emerald-700 text-white dark:bg-emerald-800"
          : "border-emerald-600 bg-emerald-50 text-emerald-900 dark:border-emerald-600 dark:bg-emerald-950 dark:text-emerald-100"}`}
      >
        <Link
          href={`/read?day=${day}`}
          prefetch={false}
          className="flex min-w-0 flex-1 items-center gap-2 rounded-l-xl px-3 py-3 hover:bg-black/5 active:bg-black/10 focus-visible:outline-offset-2 sm:px-4"
        >
          <Icon size={20} className="shrink-0" aria-hidden="true" />
          <span className="break-keep text-base font-extrabold">{label}</span>
          <span className="ml-auto shrink-0 text-xs font-medium tabular-nums">Day {day}</span>
        </Link>
        <button
          type="button"
          aria-label={`${title} Day ${day} ${expanded ? "접기" : "펼치기"}`}
          aria-expanded={expanded}
          aria-controls={panelId}
          onClick={() => setExpanded(!expanded)}
          className="relative flex w-12 shrink-0 items-center justify-center rounded-r-xl hover:bg-black/5 active:bg-black/10 focus-visible:outline-offset-2"
        >
          <span aria-hidden="true" className="absolute left-0 h-6 w-px bg-current opacity-25" />
          <ChevronDown size={20} aria-hidden="true" className={`motion-safe:transition-transform ${expanded ? "rotate-180" : ""}`} />
        </button>
      </div>
      <div id={panelId} hidden={!expanded} className="px-1 pb-1 pt-3">
        <p className="mb-2 text-xs font-medium text-stone-600 dark:text-stone-400">{title}</p>
        <ul className="flex flex-wrap gap-1.5">
          {getScheduleParts(day).map((part) => (
            <li key={part.category} className="rounded-md bg-stone-100 px-2 py-1 text-sm font-bold text-stone-800 dark:bg-stone-800 dark:text-stone-100">
              <span className="sr-only">{part.category} </span>{part.text}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function getLatestOneVerseRecord(oneVerseRecords: OneVerseRecordsMap) {
  return Object.values(oneVerseRecords).sort((a, b) => {
    const bTime = new Date(b.completedAt ?? b.readDate).getTime();
    const aTime = new Date(a.completedAt ?? a.readDate).getTime();
    return bTime - aTime || b.dayIndex - a.dayIndex;
  })[0] ?? null;
}

function hasMemo(value: unknown) {
  if (!value) return false;
  if (typeof value === "string") return value.trim().length > 0;
  if (typeof value !== "object") return false;
  return Object.values(value as Record<string, unknown>).some((entry) => {
    if (Array.isArray(entry)) return entry.length > 0;
    return typeof entry === "string" ? entry.trim().length > 0 : Boolean(entry);
  });
}

function countFootprints(oneVerseRecords: OneVerseRecordsMap) {
  return Object.values(oneVerseRecords).filter((record) => hasMemo(record.oneVerse.memo)).length;
}

function getIncompletePastReadings(oneVerseRecords: OneVerseRecordsMap, currentDay: number) {
  return Object.values(oneVerseRecords)
    .filter((record) => (
      record.dayIndex < currentDay &&
      record.completedAt === null &&
      Boolean(record.readDate || record.oneVerse)
    ))
    .sort((a, b) => a.dayIndex - b.dayIndex);
}

function getTodayStatus(isTodayRead: boolean, pastMissedDays: number) {
  if (isTodayRead) {
    return {
      icon: CheckCircle2,
      label: "오늘의 통독을 완료했어요",
      tone: "text-emerald-600 dark:text-emerald-400",
    };
  }

  if (pastMissedDays >= 2) {
    return {
      icon: AlertCircle,
      label: `${pastMissedDays}일의 읽을 분량이 기다리고 있어요`,
      tone: "text-amber-700 dark:text-amber-400",
    };
  }

  return {
    icon: BookOpen,
    label: "오늘 분량을 읽을 차례예요",
    tone: "text-sky-700 dark:text-sky-400",
  };
}

function DashboardSkeleton() {
  return (
    <div className="flex w-full animate-pulse flex-col gap-6">
      <div className="space-y-1">
        <div className="h-4 w-40 rounded bg-stone-200 dark:bg-stone-800" />
        <div className="h-6 w-56 max-w-full rounded bg-stone-200 dark:bg-stone-800" />
      </div>
      <div className="space-y-3 border-y border-stone-200 py-5 dark:border-stone-800">
        <div className="h-4 w-32 rounded bg-stone-200 dark:bg-stone-800" />
        <div className="h-24 w-full rounded bg-stone-100 dark:bg-stone-900" />
      </div>
      <div className="space-y-3">
        <div className="h-14 rounded-xl bg-stone-100 dark:bg-stone-900" />
        <div className="h-14 rounded-xl bg-stone-100 dark:bg-stone-900" />
      </div>
      <div className="h-40 rounded-xl bg-stone-100 dark:bg-stone-900" />
    </div>
  );
}

export default function HomePage() {
  const {
    router,
    settings,
    records,
    oneVerseRecords,
    authUser,
    lastReadingDay: resumeDay,
    isScheduleSheetOpen,
    setIsScheduleSheetOpen,
    isLoading,
    targetDayRef
  } = useHomeDashboard();

  const [showSplash, setShowSplash] = React.useState(false);
  const [isMounted, setIsMounted] = React.useState(false);

  React.useEffect(() => {
    setIsMounted(true);
    const hasSeenSplash = sessionStorage.getItem('hasSeenSplash');
    if (!hasSeenSplash) {
      setShowSplash(true);
      sessionStorage.setItem('hasSeenSplash', 'true');
    }
  }, []);

  if (!isMounted) {
    return (
      <div className="w-full min-h-full flex flex-col items-center bg-stone-50 dark:bg-stone-950 pb-10 px-6 pt-24">
        <div className="w-full max-w-xl">
          <DashboardSkeleton />
        </div>
      </div>
    );
  }

  if (showSplash) {
    return <SplashScreen onFinish={() => setShowSplash(false)} />;
  }

  const { totalReadDays, achievementRate, memorizedCount } = getReadingProgress(records);
  const daysSince = settings ? clampReadingDay(calculateDaysSince(settings.startDate)) : 1;
  const latestOneVerseRecord = getLatestOneVerseRecord(oneVerseRecords);
  const latestOneVerse = latestOneVerseRecord?.oneVerse ?? null;
  const footprintCount = countFootprints(oneVerseRecords);
  const incompletePastReadings = getIncompletePastReadings(oneVerseRecords, daysSince);
  const visibleIncompleteReadings = incompletePastReadings.slice(0, 3);
  const hiddenIncompleteCount = Math.max(0, incompletePastReadings.length - visibleIncompleteReadings.length);
  
  const isTodayRead = !!(records[daysSince]?.completedAt || records[daysSince]?.readDate);
  let pastMissedDays = 0;
  for (let d = 1; d < daysSince; d++) {
    const hasStartedReading = Boolean(oneVerseRecords[d]?.readDate || oneVerseRecords[d]?.oneVerse);
    if (!records[d]?.completedAt && !hasStartedReading) {
      pastMissedDays++;
    }
  }
  const todayStatus = getTodayStatus(isTodayRead, pastMissedDays);
  const TodayStatusIcon = todayStatus.icon;
  const formattedToday = new Date().toLocaleDateString("ko-KR", {
    month: "long",
    day: "numeric",
    weekday: "long",
  });

  return (
    <div data-v2-home className="w-full min-h-full flex flex-col items-center bg-transparent pb-10">
      <div className="w-full max-w-xl flex flex-col">
        <main className="flex flex-col gap-6 px-6 pb-6 pt-[calc(1.25rem+env(safe-area-inset-top))]">
          {isLoading ? (
            <DashboardSkeleton />
          ) : (
            <>
              <header data-v2-home-greeting className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2">
                {authUser && (
                  <span className="truncate text-sm font-medium text-stone-600 dark:text-stone-400">
                    {(authUser.nickname || authUser.name).split("#")[0]}님,
                  </span>
                )}
                <div className="col-start-2 row-start-1 -mr-2 flex items-center min-[390px]:row-end-3">
                  <NotificationBell />
                  <Link
                    href="/settings"
                    aria-label="환경 설정"
                    className="flex h-11 w-11 items-center justify-center rounded-full text-stone-600 hover:bg-stone-200/60 dark:text-stone-300 dark:hover:bg-stone-800"
                  >
                    <Settings size={21} strokeWidth={1.8} aria-hidden="true" />
                  </Link>
                </div>
                <span className="col-span-2 break-keep text-[0.9375rem] font-medium leading-6 tracking-tight text-stone-600 dark:text-stone-300 min-[390px]:col-span-1">
                  오늘도 말씀을 마음에 <span className="whitespace-nowrap">새겨볼까요? <span aria-hidden="true">✨</span></span>
                </span>
              </header>

              <section data-v2-home-latest aria-labelledby="latest-verse-heading" className="border-y border-stone-200 py-5 dark:border-stone-800">
                <h1 id="latest-verse-heading" className="mb-3 flex items-center gap-2 text-sm font-semibold text-amber-700 dark:text-amber-400">
                  <BookMarked size={17} aria-hidden="true" />
                  최근 마음에 새긴 말씀
                </h1>
                {latestOneVerse ? (
                  <Link href={`/one-verse?day=${latestOneVerseRecord.dayIndex}`} className="group block space-y-3">
                    <blockquote data-v2-home-scripture className="break-keep text-pretty text-2xl font-semibold leading-relaxed tracking-tight text-stone-900 [overflow-wrap:anywhere] dark:text-stone-100">
                      &ldquo;{latestOneVerse.displayText || latestOneVerse.rawText}&rdquo;
                    </blockquote>
                    <p className="flex items-center gap-1 text-sm font-medium text-stone-600 group-hover:underline dark:text-stone-400">
                      {latestOneVerse.reference || `${latestOneVerse.book} ${latestOneVerse.chapter}:${latestOneVerse.verse}`}
                      <ChevronRight size={15} aria-hidden="true" />
                    </p>
                  </Link>
                ) : (
                  <div className="space-y-2">
                    <p className="text-lg font-bold text-stone-800 dark:text-stone-100">아직 마음에 새긴 말씀이 없어요.</p>
                    <p className="break-keep text-sm leading-relaxed text-stone-500 dark:text-stone-400">
                      오늘 말씀을 읽으며 마음에 남는 한 구절을 선택해 보세요.
                    </p>
                  </div>
                )}
              </section>

              <section data-v2-home-reading aria-label="말씀 읽기" className="space-y-3">
                <ReadingAction day={daysSince} mode={resumeDay === daysSince ? "resumeToday" : "today"} />
                {resumeDay && resumeDay !== daysSince && (
                  <ReadingAction day={resumeDay} mode="resume" />
                )}
              </section>

              <section data-v2-home-journey className="mt-3 space-y-5 rounded-xl border border-stone-200 bg-white p-5 shadow-sm dark:border-stone-800 dark:bg-stone-900">
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-[0.14em] text-stone-500 dark:text-stone-400">나의 통독 여정</p>
                      <h2 className="mt-1 text-lg font-black text-stone-900 dark:text-stone-100">{formattedToday}</h2>
                    </div>
                    <span className="shrink-0 rounded-full bg-amber-100 px-2.5 py-1 text-xs font-bold text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">
                      Day {daysSince}
                    </span>
                  </div>
                  <div data-v2-home-status className={`flex items-center gap-2 text-sm font-bold ${todayStatus.tone}`}>
                    <TodayStatusIcon size={17} className="shrink-0" aria-hidden="true" />
                    <span className="break-keep">{todayStatus.label}</span>
                  </div>
                </div>

                <p className="text-sm font-semibold text-stone-600 dark:text-stone-400">
                  통독 완료 {totalReadDays}일 · 달성률 {achievementRate}%
                </p>
                <OneVerseJourney openThrough={daysSince} oneVerseRecords={oneVerseRecords} records={records} />

                <div className="grid grid-cols-3 divide-x divide-stone-200 border-y border-stone-200 py-4 text-center dark:divide-stone-800 dark:border-stone-800">
                  <div className="space-y-1 px-2">
                    <p className="flex items-center justify-center gap-1 text-xs font-bold text-stone-500 dark:text-stone-400"><Footprints size={14} />발자국</p>
                    <p className="text-lg font-black text-stone-900 dark:text-stone-100">{footprintCount}</p>
                  </div>
                  <div className="space-y-1 px-2">
                    <p className="flex items-center justify-center gap-1 text-xs font-bold text-stone-500 dark:text-stone-400"><Heart size={14} />암송</p>
                    <p className="text-lg font-black text-stone-900 dark:text-stone-100">{memorizedCount}절</p>
                  </div>
                  <div className="space-y-1 px-2">
                    <p className="flex items-center justify-center gap-1 text-xs font-bold text-stone-500 dark:text-stone-400"><Pin size={14} />현재 진도</p>
                    <p className="text-lg font-black text-stone-900 dark:text-stone-100">Day {daysSince}</p>
                  </div>
                </div>

                {incompletePastReadings.length > 0 && (
                  <div data-v2-home-incomplete className="space-y-3 border-t border-stone-200 pt-4 dark:border-stone-800">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 space-y-1">
                        <p className="break-keep text-sm font-bold text-stone-800 dark:text-stone-100">
                          완료하지 않은 읽기가 {incompletePastReadings.length}일 있어요
                        </p>
                        <p className="break-keep text-xs leading-relaxed text-stone-500 dark:text-stone-400">
                          읽던 Day로 돌아가 마지막 완료만 확인할 수 있어요.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => router.push(`/read?day=${incompletePastReadings[0].dayIndex}`)}
                        className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-lg border border-stone-200 bg-stone-100 px-3 text-xs font-bold text-stone-700 transition-colors hover:bg-stone-200 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-200 dark:hover:bg-stone-700"
                      >
                        이어 확인하기
                        <ArrowRight size={14} />
                      </button>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {visibleIncompleteReadings.map((record) => (
                        <button
                          key={record.dayIndex}
                          type="button"
                          onClick={() => router.push(`/read?day=${record.dayIndex}`)}
                          className="min-h-9 rounded-md bg-stone-100 px-2.5 text-sm font-bold text-stone-800 transition-colors hover:bg-stone-200 dark:bg-stone-800 dark:text-stone-100 dark:hover:bg-stone-700"
                        >
                          Day {record.dayIndex}
                        </button>
                      ))}
                      {hiddenIncompleteCount > 0 && (
                        <span className="inline-flex min-h-9 items-center rounded-md bg-stone-100 px-2.5 text-sm font-bold text-stone-600 dark:bg-stone-800 dark:text-stone-300">
                          외 {hiddenIncompleteCount}일
                        </span>
                      )}
                    </div>
                  </div>
                )}
              </section>

              <section data-v2-home-guide className="mb-8 flex flex-col gap-3 text-sm leading-relaxed text-stone-500 dark:text-stone-400 break-keep">
                <h3 className="font-semibold text-stone-700 dark:text-stone-300">💡 One Verse 100% 활용 가이드</h3>
                <ul className="flex flex-col space-y-3 pl-0.5">
                  <li className="flex items-start gap-2">
                    <span className="mt-[1px]">•</span>
                    <span><strong>말씀 읽기:</strong> 매일 구약, 신약, 시편, 잠언으로 구성된 분량을 읽으며 1년 1독에 도전해 보세요. 마음에 와닿는 단 하나의 구절(One Verse)에 나만의 묵상 발자국을 남기고 카카오톡으로 나눌 수도 있습니다.</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="mt-[1px]">•</span>
                    <span><strong>친구:</strong> 카카오톡 친구를 앱으로 초대해 보세요. 서로가 선택한 One Verse와 묵상을 나누며 함께 은혜를 풍성하게 누릴 수 있습니다.</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="mt-[1px]">•</span>
                    <span><strong>암송 기능:</strong> 빈칸 채우기 기반의 &apos;뇌새김&apos; 방식을 통해, 오늘 내게 주신 말씀을 하루 종일 머리와 가슴에 깊이 새겨보세요.</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="mt-[1px]">•</span>
                    <span><strong>홈 화면 설치:</strong> 브라우저 메뉴에서 &apos;홈 화면에 추가&apos;를 누르면 네이티브 앱처럼 편하게 쓸 수 있어요. (Safari: 하단 나눔 아이콘 ➔ 홈 화면에 추가 / Chrome: 우측 상단 메뉴 ➔ 앱 설치)</span>
                  </li>
                </ul>
              </section>
            </>
          )}
        </main>
      </div>

      {/* 365일 바텀 시트 */}
      {isScheduleSheetOpen && (
        <ScheduleBottomSheet
          daysSince={daysSince}
          records={records}
          setIsScheduleSheetOpen={setIsScheduleSheetOpen}
          targetDayRef={targetDayRef}
        />
      )}
    </div>
  );
}

import { useState, useEffect, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import { 
  ReadingSettings, 
  ReadRecordsMap, 
  fetchReadingSettings, 
  fetchReadRecords,
  fetchOneVerseRecords,
  OneVerseRecordsMap,
} from "@/lib/storage";
import { useAuth } from "@/components/AuthProvider";
import { getLastReadingDay } from "@/lib/readingProgress";
import { getMaxAllowedDay } from "@/hooks/bible-reader/dayUtils";

function getResumeDay(userId: string, settings: ReadingSettings, records: ReadRecordsMap) {
  const maxDay = getMaxAllowedDay(settings, records);
  const savedDay = getLastReadingDay(userId);
  if (savedDay && savedDay <= maxDay) return savedDay;

  // 기기에 읽던 위치가 없으면 가장 최근에 완료한 본문을 엽니다.
  const latest = Object.values(records)
    .filter(record => record.dayIndex >= 1 && record.dayIndex <= maxDay)
    .sort((a, b) => Date.parse(b.completedAt) - Date.parse(a.completedAt))[0];
  return latest?.dayIndex ?? null;
}

export function useHomeDashboard() {
  const router = useRouter();
  
  const [settings, setSettings] = useState<ReadingSettings | null>(null);
  const [records, setRecords] = useState<ReadRecordsMap>({});
  const [oneVerseRecords, setOneVerseRecords] = useState<OneVerseRecordsMap>({});
  const { authUser, isAuthLoading } = useAuth();
  const [isClient, setIsClient] = useState(false);
  const [lastReadingDay, setLastReadingDay] = useState<number | null>(null);
  const [isScheduleSheetOpen, setIsScheduleSheetOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const targetDayRef = useRef<HTMLDivElement>(null);

  const clearDashboard = useCallback(() => {
    setSettings(null);
    setRecords({});
    setOneVerseRecords({});
    setLastReadingDay(null);
  }, []);

  const loadDashboard = useCallback(async (showLoading = true) => {
    if (showLoading) setIsLoading(true);

    if (authUser) {
      const s = await fetchReadingSettings(authUser.id);
      if (s && s.hasStarted) {
        setSettings(s);
        const [r, oneVerseR] = await Promise.all([
          fetchReadRecords(authUser.id),
          fetchOneVerseRecords(authUser.id),
        ]);
        setRecords(r);
        setOneVerseRecords(oneVerseR);
        setLastReadingDay(getResumeDay(authUser.id, s, r));
      } else {
        clearDashboard();
      }
    } else {
      clearDashboard();
    }

    setIsLoading(false);
  }, [authUser, clearDashboard]);

  useEffect(() => {
    setIsClient(true);
    if (isAuthLoading) return;
    void loadDashboard();
  }, [isAuthLoading, loadDashboard]);

  useEffect(() => {
    if (isAuthLoading) return;
    const handleRecordsUpdated = () => {
      void loadDashboard(false);
    };
    window.addEventListener('records_updated', handleRecordsUpdated);
    return () => window.removeEventListener('records_updated', handleRecordsUpdated);
  }, [isAuthLoading, loadDashboard]);

  useEffect(() => {
    if (isScheduleSheetOpen && targetDayRef.current) {
      setTimeout(() => {
        targetDayRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      }, 100);
    }
  }, [isScheduleSheetOpen]);

  return {
    router,
    settings,
    records,
    oneVerseRecords,
    authUser,
    isClient,
    lastReadingDay,
    isScheduleSheetOpen,
    setIsScheduleSheetOpen,
    isLoading,
    targetDayRef
  };
}

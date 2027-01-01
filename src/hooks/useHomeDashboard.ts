import { useState, useEffect, useRef } from "react";
import { fetchReadingSettings, fetchReadingSnapshot, type ReadingSettings,
  type ReadRecordsMap, type OneVerseRecordsMap } from "@/lib/storage";
import { useAuth } from "@/components/AuthProvider";
import { getResumeDay } from "@/hooks/bible-reader/dayUtils";

type Dashboard = {
  owner: string;
  settings: ReadingSettings | null;
  records: ReadRecordsMap;
  oneVerseRecords: OneVerseRecordsMap;
  lastReadingDay: number | null;
};

export function useHomeDashboard() {
  const { authUser, isAuthLoading } = useAuth();
  const id = authUser?.id;
  const [snapshot, setSnapshot] = useState<Dashboard | null>(null);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const [isScheduleSheetOpen, setIsScheduleSheetOpen] = useState(false);
  const targetDayRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setFailed(false);
    if (!id || isAuthLoading) {
      setSnapshot(null);
      return;
    }
    const owner = id;
    let version = 0;
    async function refresh() {
      const current = ++version;
      try {
        const settings = await fetchReadingSettings(owner);
        if (version !== current) return;
        const { records, oneVerseRecords } = settings?.hasStarted
          ? await fetchReadingSnapshot(owner)
          : { records: {}, oneVerseRecords: {} };
        if (version !== current) return;
        setSnapshot({ owner, settings, records, oneVerseRecords,
          lastReadingDay: getResumeDay(owner, settings, records) });
        setFailed(false);
      } catch {
        if (version === current) setFailed(true);
      }
    }
    void refresh();
    window.addEventListener("records_updated", refresh);
    window.addEventListener("online", refresh);
    return () => {
      version++;
      window.removeEventListener("records_updated", refresh);
      window.removeEventListener("online", refresh);
    };
  }, [id, isAuthLoading, retry]);

  useEffect(() => {
    if (!isScheduleSheetOpen) return;
    const timer = setTimeout(() => {
      targetDayRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 100);
    return () => clearTimeout(timer);
  }, [isScheduleSheetOpen]);

  const data = snapshot?.owner === id ? snapshot : null;
  return {
    authUser,
    settings: data?.settings ?? null,
    records: data?.records ?? {},
    oneVerseRecords: data?.oneVerseRecords ?? {},
    lastReadingDay: data?.lastReadingDay ?? null,
    isLoading: isAuthLoading || (!!id && !data && !failed),
    failed,
    hasSnapshot: !!data,
    reload: () => setRetry(n => n + 1),
    isScheduleSheetOpen, setIsScheduleSheetOpen, targetDayRef,
  };
}

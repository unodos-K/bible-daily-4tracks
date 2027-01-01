import { DAY_MS, kstDay } from "@/lib/kst";
import type { ReadRecordsMap, ReadingSettings } from "@/lib/storage";
import { getLastReadingDay } from "@/lib/readingProgress";
import { getNextUnreadDay } from "@/lib/readingRecords";

export const MIN_READING_DAY = 1;
export const MAX_READING_DAY = 365;

export function calculateDaysSince(startDateStr: string, now = Date.now()): number {
  const start = Date.parse(startDateStr + "T00:00:00Z");
  if (!Number.isFinite(start)) return MIN_READING_DAY;
  return Math.max(MIN_READING_DAY, kstDay(now) - start / DAY_MS + 1);
}

export function getMaxAllowedDay(settings: ReadingSettings | null, records: ReadRecordsMap): number {
  return Math.min(MAX_READING_DAY, settings ? calculateDaysSince(settings.startDate) : getNextUnreadDay(records));
}

export function clampReadingDay(day: number): number {
  return Math.max(MIN_READING_DAY, Math.min(MAX_READING_DAY, day));
}

export function getResumeDay(userId: string | undefined, settings: ReadingSettings | null, records: ReadRecordsMap) {
  if (!userId) return null;
  const maxDay = getMaxAllowedDay(settings, records);
  const savedDay = getLastReadingDay(settings?.journeyId ? `${userId}:${settings.journeyId}` : userId);
  if (savedDay && savedDay <= maxDay) return savedDay;

  // 기기에 읽던 위치가 없으면 가장 최근에 완료한 본문을 엽니다.
  const latest = Object.values(records)
    .filter(record => record.dayIndex >= 1 && record.dayIndex <= maxDay)
    .sort((a, b) => Date.parse(b.completedAt) - Date.parse(a.completedAt))[0];
  return latest?.dayIndex ?? null;
}

import { rate } from "./journey";
import type { DayRecord, ReadRecordsMap } from "./storage";

export function getRecordValues(records: ReadRecordsMap): DayRecord[] {
  return Object.values(records);
}

// `ReadRecordsMap` only contains persisted completion records.
export function getNextUnreadDay(records: ReadRecordsMap): number {
  const maxDay = getRecordValues(records).reduce((max, record) => Math.max(max, record.dayIndex), 0);
  return Math.min(maxDay + 1, 365);
}

export function getReadingProgress(records: ReadRecordsMap) {
  const completedRecords = getRecordValues(records);
  const totalReadDays = completedRecords.length;
  return {
    totalReadDays,
    achievementRate: rate(totalReadDays),
  };
}

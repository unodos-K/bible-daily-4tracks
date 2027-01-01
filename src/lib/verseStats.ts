import type { OneVerse } from "./storage";

export function noteLines({ memo }: OneVerse) {
  if (!memo) return [];
  if (typeof memo === "string") return memo.trim() ? [memo.trim()] : [];
  return [
    memo.meditation, memo.prayer, memo.thanks,
    ...((memo.application ?? []).map(item => item.text)),
  ].flatMap(line => line?.trim() ? [line.trim()] : []);
}

export function verseStats(records: { oneVerse: OneVerse }[]) {
  return {
    memorizedCount: records.filter(({ oneVerse }) => oneVerse.isMemorized === true).length,
    footprintCount: records.filter(({ oneVerse }) => noteLines(oneVerse).length > 0).length,
  };
}

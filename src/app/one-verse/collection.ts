import { BIBLE_ABBREVIATIONS } from "@/lib/bibleFormat";
import type { OneVerse, OneVerseRecord } from "@/lib/storage";

export function reference({ book, chapter, verse }: OneVerse) {
  return `${book} ${chapter}${book === "시편" ? "편" : "장"} ${verse}절`;
}

export function verseText(verse: OneVerse) {
  return verse.displayText || verse.rawText.replace(/\s*\/\s*/g, " ").trim();
}

export function noteLines({ memo }: OneVerse) {
  if (!memo) return [];
  if (typeof memo === "string") return memo.trim() ? [memo.trim()] : [];
  return [
    memo.meditation, memo.prayer, memo.thanks,
    ...((memo.application ?? []).map(item => item.text)),
  ].flatMap(line => line?.trim() ? [line.trim()] : []);
}

export function newestFirst(a: OneVerseRecord, b: OneVerseRecord) {
  return b.readDate.localeCompare(a.readDate) || b.dayIndex - a.dayIndex;
}

export function matches(record: OneVerseRecord, input: string) {
  const query = input.trim().replace(/\s+/g, "").toLowerCase();
  if (!query) return true;
  const { oneVerse: verse, dayIndex } = record;
  const day = query.match(/^day(\d+)$/);
  if (day) return Number(day[1]) === dayIndex;
  const ref = query.match(/^([가-힣]+)(\d+)(?:[:편장](\d+)절?)?$/);
  if (ref) {
    const [, book, chapter, number] = ref;
    return (verse.book === book || BIBLE_ABBREVIATIONS[verse.book] === book)
      && verse.chapter === Number(chapter) && (!number || verse.verse === Number(number));
  }
  return [verseText(verse), reference(verse), verse.reference, `${verse.book} ${verse.chapter}:${verse.verse}`, `Day ${dayIndex}`]
    .some(value => value.replace(/\s+/g, "").toLowerCase().includes(query));
}

export function parseDate(value: string | null) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day ? date : null;
}

export function monthKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

export function dateLabel(date: string) {
  const [year, month, day] = date.split("-").map(Number);
  return `${year === new Date().getFullYear() ? "" : year + "년 "}${month}월 ${day}일`;
}

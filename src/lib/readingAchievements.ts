import { filterVersesForTrack, getAllSchedules } from "./bible";
import { loadChunkedBibleText } from "./chunkedBibleText";
import type { ReadRecordsMap } from "./storage";

const STREAK_DAYS = new Set([3, 7, 14, 30, 50, 100, 150, 200, 250, 300, 365]);
const count = (n: number) => n.toLocaleString("ko-KR");
const kstDay = (ms: number) => Math.floor((ms + 9 * 3600000) / 86400000);

type Book = { name: string; chapters: number; verses: number; days: Set<number>; byDay: Map<number, number> };

// The integrity gate guarantees that each verse belongs to exactly one Day.
// Build the small index once, using actual verse numbers (some numbers are skipped).
async function indexPlan() {
  const text = await loadChunkedBibleText();
  const books = new Map<string, Book>();
  const days = new Map<number, { size: number; order: string[] }>();
  let totalVerses = 0;
  for (const day of getAllSchedules()) {
    let size = 0;
    for (const track of day.tracks) {
      const chapters = text[track.book];
      const book = books.get(track.book) ?? {
        name: track.book,
        chapters: Object.keys(chapters).length,
        verses: 0,
        days: new Set<number>(),
        byDay: new Map<number, number>(),
      };
      book.days.add(day.dayIndex);
      for (let ch = track.startChapter; ch <= track.endChapter; ch++) {
        const refs = Object.keys(chapters[ch]).map((v) => ({ verse: Number(v) }));
        const n = filterVersesForTrack(ch, refs, track).length;
        book.verses += n;
        book.byDay.set(day.dayIndex, (book.byDay.get(day.dayIndex) ?? 0) + n);
        size += n;
      }
      books.set(track.book, book);
    }
    days.set(day.dayIndex, { size, order: day.tracks.map((t) => t.book) });
    totalVerses += size;
  }
  return { books: Array.from(books.values()), days, totalVerses };
}

let planPromise: ReturnType<typeof indexPlan> | undefined;
function getPlan() {
  return (planPromise ??= indexPlan().catch((error) => {
    planPromise = undefined;
    throw error;
  }));
}

export async function getJourneyBooks(completed: number[]) {
  const { books } = await getPlan();
  const days = new Set(completed);
  return books.map(({ name, verses, byDay }) => ({
    name,
    total: verses,
    read: Array.from(byDay).reduce((sum, [day, n]) => days.has(day) ? sum + n : sum, 0),
  }));
}

function withParticle(name: string, final: string, open: string) {
  const consonant = (name.charCodeAt(name.length - 1) - 0xac00) % 28;
  return name + (consonant ? final : open);
}

function bookList(names: string[]) {
  const subject = names.map((name, i) => (i === names.length - 1 ? name : withParticle(name, "과", "와")));
  return subject.join(" ");
}

// A reselection is a saved verse on an already completed, previously empty Day.
// Its original timestamp must never become a new streak day or a cutoff for later progress.
export async function getReadingAchievement(
  before: ReadRecordsMap,
  after: ReadRecordsMap,
  dayIndex: number,
  reselected = false,
) {
  const saved = after[dayIndex];
  if (!saved?.completedAt || saved.dayIndex !== dayIndex) return null;
  if (reselected ? !saved.oneVerse : before[dayIndex]?.completedAt) return null;
  let time = Date.parse(saved.completedAt);
  if (!Number.isFinite(time)) return null;
  const { books, days, totalVerses } = await getPlan();
  const dayPlan = days.get(dayIndex);
  if (!dayPlan) return null;
  const { size: dayVerses, order } = dayPlan;

  const dates = new Set<number>();
  const finished = new Set<number>();
  let verses = 0;
  let collected = 0;
  let earliest = time;
  for (const record of Object.values(after)) {
    const timestamp = Date.parse(record.completedAt);
    const size = days.get(record.dayIndex)?.size;
    if (
      !size ||
      !Number.isFinite(timestamp) ||
      (!reselected && timestamp > time) ||
      finished.has(record.dayIndex)
    )
      continue;
    finished.add(record.dayIndex);
    dates.add(kstDay(timestamp));
    verses += size;
    if (record.oneVerse) collected++;
    earliest = Math.min(earliest, timestamp);
    time = Math.max(time, timestamp);
  }
  const today = kstDay(time);
  let streak = 0;
  while (dates.has(today - streak)) streak++;
  const firstToday = !Object.values(before).some(
    (record) => kstDay(Date.parse(record.completedAt)) === today,
  );
  const reachedStreak = !reselected && firstToday && STREAK_DAYS.has(streak);

  const newBooks: Book[] = [];
  let completedBooks = 0;
  const pending: { name: string; remaining: number }[] = [];
  for (const book of books) {
    let remaining = 0;
    for (const day of Array.from(book.days)) if (!finished.has(day)) remaining++;
    if (!remaining) {
      completedBooks++;
      if (!reselected && book.days.has(dayIndex)) newBooks.push(book);
    } else if (book.days.has(dayIndex)) {
      pending.push({ name: book.name, remaining });
    }
  }

  const full = verses === totalVerses;
  const percent = full ? 100 : Math.min(99.9, Math.round((1000 * verses) / totalVerses) / 10);
  // Use exact counts, not the rounded percentage, to trigger a 10% milestone.
  const tenth = Math.floor((10 * verses) / totalVerses);
  const crossedPercent =
    !reselected && tenth > Math.floor((10 * (verses - dayVerses)) / totalVerses) ? tenth * 10 : null;
  newBooks.sort((a, b) => order.indexOf(a.name) - order.indexOf(b.name));
  const newBookNames = newBooks.map((book) => book.name);
  pending.sort((a, b) => a.remaining - b.remaining || order.indexOf(a.name) - order.indexOf(b.name));
  const nextBook = pending[0] ?? null;
  const nearest = pending.filter((b) => b.remaining === nextBook.remaining).map((b) => b.name);
  const next = nextBook
    ? `${bookList(nearest)} 완독까지 ${nextBook.remaining === 1 ? "딱 하루" : nextBook.remaining + "일"} 분량이 남았어요.`
    : "";
  const label = reselected
    ? `Day ${dayIndex} 통독 완료 유지 · One Verse 재지정`
    : `Day ${dayIndex} 통독 완료 · One Verse 저장`;
  let kind: "reselected" | "daily" | "first" | "streak" | "percent" | "book" | "bible" = "daily";
  let title = `${count(dayVerses)}절을 더 읽었어요!`;
  let detail = next;
  if (reselected) {
    kind = "reselected";
    title = "One Verse를 다시 지정했어요!";
    detail = "읽은 날짜와 통독 진도는 그대로예요.";
  } else if (full) {
    kind = "bible";
    title = `성경 ${books.length}권을 모두 읽었어요!`;
    detail = `마지막으로 완독한 책 · ${newBookNames.join(" · ")}`;
  } else if (newBooks.length) {
    kind = "book";
    title = withParticle(bookList(newBookNames), "을", "를") + " 완독했어요!";
    detail = newBooks
      .map((b) => `${b.name} ${b.chapters}${b.name === "시편" ? "편" : "장"} · ${count(b.verses)}절`)
      .join("  /  ");
  } else if (finished.size === 1) {
    kind = "first";
    title = "통독의 첫걸음을 뗐어요!";
    detail = `${count(dayVerses)}절을 읽고 첫 One Verse를 골랐어요.`;
  } else if (reachedStreak) {
    kind = "streak";
    title = `${streak}일 연속으로 말씀을 읽었어요!`;
    detail =
      streak === 100 && completedBooks > 0
        ? `지금까지 ${count(verses)}절을 읽고 ${completedBooks}권을 완독했어요.`
        : `지금까지 ${count(verses)}절을 읽었어요.`;
  } else if (crossedPercent) {
    kind = "percent";
    title = `성경 전체의 ${crossedPercent}%를 읽었어요!`;
  }
  return {
    dayIndex,
    dayVerses,
    verses,
    totalVerses,
    percent,
    streak,
    reachedStreak,
    crossedPercent,
    completedBooks,
    totalBooks: books.length,
    newBookNames,
    nextBook,
    kind,
    label,
    title,
    detail,
    collected,
    firstDate: new Date(kstDay(earliest) * 86400000).toISOString().slice(0, 10),
    endDate: new Date(today * 86400000).toISOString().slice(0, 10),
  };
}

export type ReadingAchievement = NonNullable<Awaited<ReturnType<typeof getReadingAchievement>>>;

export function celebrationLevel(kind: ReadingAchievement["kind"]) {
  if (kind === "bible") return 4;
  if (kind === "book") return 3;
  if (kind === "streak" || kind === "percent") return 2;
  return 1;
}

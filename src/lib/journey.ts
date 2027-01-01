export type Journey = {
  id: string | null;
  start: string;
  closed: string | null;
  days: [number, string][];
  verses: number;
  memory: number;
  memos: number;
  marks: number;
  likes: number;
  history: number;
};

const dayMs = 86400000;
const calendarDay = (stamp: string) => Math.floor((Date.parse(stamp) + 9 * 3600000) / dayMs);
const asDate = (day: number) => new Date(day * dayMs).toISOString().slice(0, 10).replace(/-/g, ".");
export const kstDate = (stamp: string) => asDate(calendarDay(stamp));
export const plannedEnd = (start: string) => asDate(calendarDay(start) + 364);
export const period = (start: string) => kstDate(start) + " ~ " + plannedEnd(start);
export const rate = (amount: number, total = 365) =>
  amount === total ? 100 : Math.min(99.9, Math.round((1000 * amount) / total) / 10);
export const percentage = (amount: number, total = 365) => rate(amount, total) + "%";
export const hasActivity = (r: Journey) => !!(r.days.length || r.verses || r.marks || r.history || r.likes);
export function journeyStats(r: Journey) {
  const done = r.days.length === 365;
  const dates = Array.from(new Set(r.days.map(([, stamp]) => calendarDay(stamp)))).sort((a, b) => a - b);
  let run = 0,
    longest = 0;
  dates.forEach((date, i) => {
    run = dates[i - 1] === date - 1 ? run + 1 : 1;
    longest = Math.max(longest, run);
  });
  const last = dates[dates.length - 1];
  return {
    done,
    last: dates.length ? asDate(last) : null,
    elapsed: done ? last - calendarDay(r.start) + 1 : null,
    longest,
    actual: dates.length,
    label: done ? "완독" : r.closed ? "마무리" : "진행 중",
  };
}

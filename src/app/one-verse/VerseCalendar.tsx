import { ChevronLeft, ChevronRight, X } from "lucide-react";
import type { OneVerseRecord } from "@/lib/storage";
import { dateLabel, monthKey, noteLines } from "./collection";

interface Props {
  month: Date;
  records: OneVerseRecord[];
  selected: string | null;
  onSelect: (date: string | null) => void;
  onMonth: (date: Date) => void;
}

export default function VerseCalendar({ month, records, selected, onSelect, onMonth }: Props) {
  const year = month.getFullYear();
  const index = month.getMonth();
  const start = new Date(year, index, 1).getDay();
  const days = new Date(year, index + 1, 0).getDate();
  const counts = new Map<string, number>();
  for (const { readDate } of records) counts.set(readDate, (counts.get(readDate) ?? 0) + 1);

  return (
    <section aria-label="월별 One Verse" className="pt-2">
      <div className="mb-1 flex items-center justify-between">
        <button type="button" aria-label="이전 달" className="grid h-11 w-11 place-items-center" onClick={() => onMonth(new Date(year, index - 1, 1))}>
          <ChevronLeft size={20} />
        </button>
        <h2 aria-live="polite" className="text-base font-bold">{year}년 {index + 1}월</h2>
        <button type="button" aria-label="다음 달" className="grid h-11 w-11 place-items-center" onClick={() => onMonth(new Date(year, index + 1, 1))}>
          <ChevronRight size={20} />
        </button>
      </div>
      <div className="grid grid-cols-7 text-center">
        {Array.from("일월화수목금토", label => <span key={label} className="py-1 text-xs opacity-75">{label}</span>)}
        {Array.from({ length: days }, (_, i) => {
          const day = i + 1;
          const date = `${monthKey(month)}-${String(day).padStart(2, "0")}`;
          const count = counts.get(date) ?? 0;
          const active = date === selected;
          return (
            <button
              key={date}
              data-v2-calendar-day
              data-has-record={count > 0 || undefined}
              data-selected={active || undefined}
              type="button"
              disabled={!count}
              aria-label={`${day}일, ${count}절`}
              aria-pressed={active}
              onClick={() => onSelect(active ? null : date)}
              style={i === 0 ? { gridColumnStart: start + 1 } : undefined}
              className={`relative flex min-h-11 flex-col items-center justify-center rounded-lg border text-sm disabled:opacity-45 ${active
                ? "border-sky-600 bg-sky-100 dark:bg-sky-950" : "border-transparent"}`}
            >
              <span className={count ? "font-bold text-sky-700 dark:text-sky-400" : ""}>{day}</span>
              {count > 0 && (
                <span aria-hidden="true" className="absolute bottom-1 flex gap-0.5 text-sky-700 dark:text-sky-400">
                  {Array.from({ length: Math.min(count, 3) }, (_, n) => <span key={n} className="h-1 w-1 rounded-full bg-current" />)}
                </span>
              )}
            </button>
          );
        })}
      </div>
      <div data-v2-scripture-panel className="mt-3 rounded-xl bg-stone-100 px-2 py-3 text-center text-xs dark:bg-stone-900">
        말씀 {records.length}절 · 발자국 {records.filter(r => noteLines(r.oneVerse).length).length}개 · 마음새김 {records.filter(r => r.oneVerse.isMemorized).length}절
      </div>
      {selected && (
        <button type="button" aria-label="날짜 선택 해제" onClick={() => onSelect(null)} className="mt-1 flex min-h-11 items-center gap-2 text-sm">
          {dateLabel(selected)} · {counts.get(selected) ?? 0}절 <X size={16} />
        </button>
      )}
    </section>
  );
}

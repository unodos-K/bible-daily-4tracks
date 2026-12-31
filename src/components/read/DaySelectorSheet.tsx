import { useLayoutEffect, useRef, useState } from "react";
import { CircleCheck, CircleDashed, X } from "lucide-react";
import { getAllSchedules } from "@/lib/bible";
import { BIBLE_ABBREVIATIONS } from "@/lib/bibleFormat";
import type { ReadRecordsMap } from "@/lib/storage";
import type { ReadingTrack } from "@/types/bible";

interface DaySelectorSheetProps {
  onClose: () => void;
  records: ReadRecordsMap;
  dayIndex: number;
  handleSetDay: (day: number) => void;
  maxAllowedDay: number;
}

const filterStyle = "flex min-h-[46px] items-center justify-center gap-2 border-b-2 border-transparent text-[15px] font-medium text-stone-500 aria-pressed:border-current aria-pressed:text-stone-900 dark:text-stone-400 dark:aria-pressed:text-stone-100";

function TrackRange({ track }: { track: ReadingTrack }) {
  const { book, range, startVerse, endVerse } = track;
  const reference = startVerse !== null && startVerse === endVerse
    ? `${track.startChapter}:${startVerse}`
    : range.slice(book.length + 1).replace("~", "–");

  return (
    <span className="min-w-0 break-keep [overflow-wrap:anywhere]">
      <span className="max-[350px]:hidden">{book}</span>
      <span className="hidden max-[350px]:inline">{BIBLE_ABBREVIATIONS[book] ?? book}</span>
      {" "}{reference}
    </span>
  );
}

export default function DaySelectorSheet({
  onClose, records, dayIndex, handleSetDay, maxAllowedDay,
}: DaySelectorSheetProps) {
  const sheet = useRef<HTMLDialogElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const currentRow = useRef<HTMLButtonElement>(null);
  const [incompleteOnly, setIncompleteOnly] = useState(false);
  const available = getAllSchedules().filter(day => day.dayIndex <= maxAllowedDay);
  const incomplete = available.filter(day => !records[day.dayIndex]);
  const visible = incompleteOnly ? incomplete : available;

  useLayoutEffect(() => {
    const dialog = sheet.current;
    if (!dialog) return;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  useLayoutEffect(() => {
    const container = list.current;
    if (!container) return;
    // Only scroll the sheet. The reader must keep its position on dismissal.
    const row = currentRow.current;
    container.scrollTop = !incompleteOnly && row
      ? Math.max(0, row.offsetTop - (container.clientHeight - row.offsetHeight) / 2)
      : 0;
  }, [incompleteOnly, dayIndex]);

  return (
    <dialog
      ref={sheet}
      id="day-selector-sheet"
      aria-labelledby="day-selector-title"
      onCancel={onClose}
      onClick={event => { if (event.target === event.currentTarget) onClose(); }}
      className="fixed inset-x-0 bottom-0 top-auto mx-auto mb-0 max-h-[85dvh] w-full max-w-2xl overflow-hidden rounded-t-3xl bg-transparent p-0 shadow-xl backdrop:bg-black/60"
    >
      <div data-v2-sheet-panel className="flex h-[min(85dvh,calc(30rem+env(safe-area-inset-bottom)))] flex-col bg-white pb-[calc(0.5rem+env(safe-area-inset-bottom))] text-stone-800 dark:bg-stone-900 dark:text-stone-100">
        <div aria-hidden className="mx-auto mb-0.5 mt-2.5 h-1 w-9 shrink-0 rounded-full bg-stone-300 dark:bg-stone-600" />
        <div className="flex shrink-0 items-center justify-between pl-5 pr-2.5">
          <h2 id="day-selector-title" className="text-xl font-bold tracking-tight">Day 선택</h2>
          <button type="button" aria-label="Day 선택 닫기" onClick={onClose}
            className="flex h-11 w-11 items-center justify-center rounded-full active:bg-stone-500/10">
            <X size={20} aria-hidden />
          </button>
        </div>
        <div data-v2-tabs role="group" aria-label="통독 상태" className="mx-4 grid shrink-0 grid-cols-2 border-b border-stone-200 dark:border-stone-700">
          <button type="button" aria-pressed={!incompleteOnly} onClick={() => setIncompleteOnly(false)} className={filterStyle}>
            전체
          </button>
          <button type="button" aria-pressed={incompleteOnly} onClick={() => setIncompleteOnly(true)} className={filterStyle}>
            미완료 <span className="min-w-5 rounded-md bg-stone-500/20 px-1.5 text-xs font-semibold tabular-nums leading-5">{incomplete.length}</span>
          </button>
        </div>
        <div ref={list} role="group" aria-label={incompleteOnly ? "미완료한 Day 목록" : "열린 Day 목록"}
          className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain px-2.5 py-2 max-[380px]:px-1.5">
          {visible.map(({ dayIndex: day, tracks }) => {
            const current = day === dayIndex;
            const completed = !!records[day];
            return (
              <button
                key={day}
                ref={current ? currentRow : undefined}
                type="button"
                aria-current={current ? "step" : undefined}
                aria-label={`Day ${day}, ${tracks.map(t => t.range).join(", ")}, ${completed ? "완료" : "미완료"}`}
                onClick={() => handleSetDay(day)}
                className={`relative grid min-h-[70px] w-full grid-cols-[62px_minmax(0,1fr)_22px] items-center gap-2.5 py-2.5 pl-[13px] pr-2.5 text-left tabular-nums active:bg-stone-500/10 max-[380px]:grid-cols-[57px_minmax(0,1fr)_20px] max-[380px]:gap-1.5 max-[380px]:pl-3 max-[380px]:pr-2 ${
                  current
                    ? "rounded-xl bg-stone-500/15 before:absolute before:inset-y-[18px] before:left-0 before:w-[3px] before:rounded-full before:bg-current dark:bg-stone-500/25"
                    : "border-b border-stone-500/10 last:border-0"
                }`}
              >
                <span className="whitespace-nowrap text-[15px] font-semibold tracking-tight max-[380px]:text-sm">Day {day}</span>
                <span className="grid min-w-0 grid-cols-2 gap-x-1.5 gap-y-1 text-[13px] font-normal leading-normal tracking-tight text-stone-700 dark:text-stone-300 max-[380px]:text-[12.5px]">
                  {tracks.map(track => <TrackRange key={track.type} track={track} />)}
                </span>
                {completed
                  ? <CircleCheck size={19} aria-hidden className="text-emerald-700 dark:text-[#80d8b3]" />
                  : <CircleDashed size={19} aria-hidden className="text-stone-500 dark:text-stone-400" />}
              </button>
            );
          })}
          {visible.length === 0 && (
            <p role="status" className="flex h-full items-center justify-center text-sm text-stone-600 dark:text-stone-400">
              열린 분량을 모두 읽었어요.
            </p>
          )}
        </div>
      </div>
    </dialog>
  );
}

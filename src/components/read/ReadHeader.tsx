import type { RefObject } from "react";
import { ChevronLeft, ChevronRight, ChevronDown, CircleCheck } from "lucide-react";

interface ReadHeaderProps {
  dayIndex: number;
  handleSetDay: (newDay: number) => void;
  isDaySelectorOpen: boolean;
  setIsDaySelectorOpen: (open: boolean) => void;
  isCompletedDay: boolean;
  maxAllowedDay: number;
  headerRef: RefObject<HTMLElement>;
}

const feedback = "enabled:active:opacity-60 [@media(hover:hover)_and_(pointer:fine)]:hover:bg-stone-500/10";
const stepStyle = `flex h-11 w-11 items-center justify-center rounded-full text-stone-700 disabled:opacity-30 dark:text-stone-300 ${feedback}`;

export default function ReadHeader({
  dayIndex, handleSetDay, isDaySelectorOpen, setIsDaySelectorOpen,
  isCompletedDay, maxAllowedDay, headerRef,
}: ReadHeaderProps) {
  return (
    <header
      ref={headerRef}
      className="flex shrink-0 items-center justify-center gap-2 bg-white pb-1 pt-[calc(0.3125rem+env(safe-area-inset-top))] dark:bg-stone-950"
    >
      <button type="button" onClick={() => handleSetDay(dayIndex - 1)} disabled={dayIndex <= 1}
        aria-label="1일 이전으로 이동" className={stepStyle}>
        <ChevronLeft size={22} aria-hidden />
      </button>
      <h1>
        <button
          type="button"
          aria-label={`Day ${dayIndex}${isCompletedDay ? ", 통독 완료" : ""}, Day 선택`}
          aria-haspopup="dialog"
          aria-expanded={isDaySelectorOpen}
          aria-controls="day-selector-sheet"
          className={`flex min-h-11 min-w-[113px] items-center justify-center gap-1.5 rounded-lg px-1 text-lg font-bold tabular-nums tracking-tight text-stone-800 dark:text-stone-100 ${feedback}`}
          onClick={() => setIsDaySelectorOpen(true)}
        >
          Day {dayIndex}
          {isCompletedDay && <CircleCheck size={16} strokeWidth={2.4} className="stroke-emerald-700 dark:stroke-[#80d8b3]" aria-hidden />}
          <ChevronDown size={16} className="text-stone-500 dark:text-stone-400" aria-hidden />
        </button>
      </h1>
      <button type="button" onClick={() => handleSetDay(dayIndex + 1)} disabled={dayIndex >= maxAllowedDay}
        aria-label="1일 다음으로 이동" className={stepStyle}>
        <ChevronRight size={22} aria-hidden />
      </button>
    </header>
  );
}

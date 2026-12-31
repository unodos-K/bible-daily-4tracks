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

const feedback = "enabled:active:opacity-60 [@media(hover:hover)_and_(pointer:fine)]:hover:bg-soft";
const stepStyle = `flex h-11 w-11 items-center justify-center rounded-full text-ink disabled:opacity-30 ${feedback}`;

export default function ReadHeader({
  dayIndex, handleSetDay, isDaySelectorOpen, setIsDaySelectorOpen,
  isCompletedDay, maxAllowedDay, headerRef,
}: ReadHeaderProps) {
  return (
    <header
      ref={headerRef}
      className="flex shrink-0 items-center justify-center gap-2 bg-canvas pb-1 pt-[0.3125rem]"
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
          className={`flex min-h-11 min-w-[113px] items-center justify-center gap-1.5 rounded-lg px-1 text-lg font-bold tabular-nums tracking-tight text-ink ${feedback}`}
          onClick={() => setIsDaySelectorOpen(true)}
        >
          Day {dayIndex}
          {isCompletedDay && <CircleCheck size={16} strokeWidth={2.4} className="stroke-success" aria-hidden />}
          <ChevronDown size={16} className="text-muted" aria-hidden />
        </button>
      </h1>
      <button type="button" onClick={() => handleSetDay(dayIndex + 1)} disabled={dayIndex >= maxAllowedDay}
        aria-label="1일 다음으로 이동" className={stepStyle}>
        <ChevronRight size={22} aria-hidden />
      </button>
    </header>
  );
}

import { useEffect, useRef } from "react";
import { ChevronLeft, ChevronRight, CircleCheck, Heart, LockKeyhole, Pin, X } from "lucide-react";
import type { ReadRecordsMap } from "@/lib/storage";

interface DaySelectorSheetProps {
  isDaySelectorOpen: boolean;
  setIsDaySelectorOpen: (open: boolean) => void;
  handleGoToLastRead: () => void;
  allSchedules: { dayIndex: number; tracks: { type: string; range: string }[] }[];
  records: ReadRecordsMap;
  dayIndex: number;
  handleSetDay: (day: number) => void;
  maxAllowedDay: number;
}

const stepStyle = "flex min-h-11 items-center justify-center gap-1 rounded-lg text-sm hover:bg-stone-500/10 disabled:opacity-30";

export default function DaySelectorSheet({
  isDaySelectorOpen, setIsDaySelectorOpen, handleGoToLastRead,
  allSchedules, records, dayIndex, handleSetDay, maxAllowedDay,
}: DaySelectorSheetProps) {
  const sheet = useRef<HTMLDialogElement>(null);
  const currentRow = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const dialog = sheet.current;
    if (!isDaySelectorOpen || !dialog) return;
    dialog.showModal();
    currentRow.current?.scrollIntoView?.({ block: "center" });
    return () => dialog.close();
  }, [isDaySelectorOpen]);

  if (!isDaySelectorOpen) return null;
  const close = () => setIsDaySelectorOpen(false);
  const date = records[dayIndex]?.readDate?.split("-");
  const summary = date ? `${Number(date[1])}월 ${Number(date[2])}일 통독 완료`
    : records[dayIndex] ? "통독 완료" : dayIndex === maxAllowedDay ? "오늘의 분량" : "미완료";

  return (
    <dialog
      ref={sheet}
      id="day-selector-sheet"
      aria-labelledby="day-selector-title"
      onCancel={close}
      onClick={event => { if (event.target === event.currentTarget) close(); }}
      className="fixed inset-x-0 bottom-0 top-auto mx-auto mb-0 max-h-[85dvh] w-full max-w-2xl overflow-hidden rounded-t-3xl bg-transparent p-0 shadow-xl backdrop:bg-black/60"
    >
      <div data-v2-sheet-panel className="flex max-h-[min(85dvh,36rem)] flex-col bg-white px-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-2 text-stone-800 dark:bg-stone-900 dark:text-stone-100">
        <div className="flex shrink-0 items-center gap-2 pl-2">
          <h2 id="day-selector-title" className="text-lg font-bold">Day 선택</h2>
          <span className="text-sm text-stone-500 dark:text-stone-400">오늘의 목표 · Day {maxAllowedDay}</span>
          <button type="button" aria-label="Day 선택 닫기" onClick={close}
            className="ml-auto flex h-11 w-11 items-center justify-center rounded-full hover:bg-stone-500/10">
            <X size={20} aria-hidden />
          </button>
        </div>
        <div className="grid shrink-0 grid-cols-[4rem_1fr_4rem] items-center border-b border-stone-200 pb-3 pt-1 text-center dark:border-stone-700">
          <button type="button" disabled={dayIndex <= 1} onClick={() => handleSetDay(dayIndex - 1)} className={stepStyle}>
            <ChevronLeft size={18} aria-hidden />이전
          </button>
          <div className="flex flex-col">
            <strong className="text-lg">Day {dayIndex}</strong>
            <span className="text-xs text-stone-600 dark:text-stone-400">{summary}</span>
          </div>
          <button type="button" disabled={dayIndex >= maxAllowedDay} onClick={() => handleSetDay(dayIndex + 1)} className={stepStyle}>
            다음<ChevronRight size={18} aria-hidden />
          </button>
        </div>
        <div className="min-h-0 overflow-y-auto overscroll-contain py-2">
          {allSchedules.map(({ dayIndex: day, tracks }) => {
            const locked = day > maxAllowedDay;
            const record = records[day];
            const current = day === dayIndex;
            return (
              <button
                key={day}
                ref={current ? currentRow : undefined}
                type="button"
                aria-current={current ? "step" : undefined}
                onClick={() => handleSetDay(day)}
                className={`grid min-h-[51px] w-full grid-cols-[4rem_1fr_auto] items-center gap-2 rounded-xl px-2 py-2 text-left text-sm hover:bg-stone-500/10 aria-[current=step]:bg-stone-500/15 ${locked ? "opacity-40" : ""}`}
              >
                <span className="font-semibold tabular-nums">Day {day}</span>
                <span className="flex min-w-0 flex-col gap-0.5 text-[13px] text-stone-700 dark:text-stone-300">
                  {tracks[0]?.range}
                  <span className="break-keep text-xs text-stone-500 dark:text-stone-400">{tracks.slice(1).map(t => t.range).join(" · ")}</span>
                </span>
                {locked ? <LockKeyhole size={15} aria-label="아직 열리지 않은 본문" /> : record ? (
                  <span className="flex items-center gap-1 text-xs text-emerald-700 dark:text-[#80d8b3]">
                    {record.oneVerse?.isMemorized && <Heart size={14} aria-label="마음새김 완료" />}
                    <CircleCheck size={15} aria-hidden />완료
                  </span>
                ) : day === maxAllowedDay ? (
                  <span className="text-xs text-amber-800 dark:text-[#efbe62]">오늘</span>
                ) : <span className="text-xs text-stone-500 dark:text-stone-400">미완료</span>}
              </button>
            );
          })}
        </div>
        <button type="button" onClick={handleGoToLastRead}
          className="flex min-h-11 shrink-0 items-center justify-center gap-2 border-t border-stone-200 text-sm font-medium dark:border-stone-700">
          <Pin size={16} aria-hidden />마지막으로 읽은 본문으로 이동하기
        </button>
      </div>
    </dialog>
  );
}

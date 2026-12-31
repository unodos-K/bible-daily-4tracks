import React from "react";
import { CalendarDays, X } from "lucide-react";
import { formatSchedule } from "@/lib/bibleFormat";
import scheduleData from "@/data/Bible_Reading_Schedule_365.json";
import { ReadRecordsMap } from "@/lib/storage";

interface ScheduleBottomSheetProps {
  daysSince: number;
  records: ReadRecordsMap;
  setIsScheduleSheetOpen: (isOpen: boolean) => void;
  targetDayRef: React.RefObject<HTMLDivElement>;
}

export default function ScheduleBottomSheet({
  daysSince,
  records,
  setIsScheduleSheetOpen,
  targetDayRef
}: ScheduleBottomSheetProps) {
  return (
    <div data-v2-sheet className="fixed inset-0 z-50 flex justify-center items-end">
      <div 
        className="absolute inset-0 bg-black/40 backdrop-blur-sm"
        onClick={() => setIsScheduleSheetOpen(false)}
      />
      <div data-v2-sheet-panel className="relative w-full max-w-xl bg-surface rounded-t-3xl h-[80vh] flex flex-col shadow-2xl overflow-hidden animate-in slide-in-from-bottom duration-300">
        <div className="flex justify-between items-center p-5 border-b border-line shrink-0">
          <h2 className="text-xl font-black text-ink flex items-center gap-2">
            <CalendarDays size={20} className="text-action" /> 365일 전체 일정
          </h2>
          <button 
            onClick={() => setIsScheduleSheetOpen(false)}
            aria-label="전체 일정 닫기"
            className="p-2 rounded-full hover:bg-soft text-muted transition-colors"
          >
            <X size={20} />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-4 pb-20 flex flex-col gap-2 overscroll-contain" style={{ WebkitOverflowScrolling: "touch" }}>
          {scheduleData.map((dayData) => {
            const isCompleted = records[dayData.day]?.completedAt || records[dayData.day]?.readDate;
            const isTargetDay = dayData.day === daysSince;

            return (
              <div 
                key={dayData.day} 
                ref={isTargetDay ? targetDayRef : null}
                className={`flex flex-col sm:flex-row sm:items-center justify-between py-2 px-3 rounded-xl border ${
                  isTargetDay 
                    ? 'bg-soft border-action shadow-sm'
                    : isCompleted
                      ? 'bg-canvas border-line opacity-90'
                      : 'bg-surface border-line'
                }`}
              >
                <div className="flex items-center mb-0.5 sm:mb-0">
                  <span className={`font-black w-14 whitespace-nowrap flex-shrink-0 ${
                    isTargetDay ? 'text-action' : isCompleted ? 'text-muted' : 'text-ink'
                  }`}>
                    Day {dayData.day}
                  </span>
                </div>
                <span className={`text-[13px] font-semibold flex flex-wrap gap-2 sm:justify-end leading-snug ${
                  isTargetDay ? 'text-ink' : 'text-muted'
                }`}>
                  {formatSchedule(dayData).map((p, i, arr) => (
                    <span key={p.category} className="inline-flex items-center">
                      <span className={`px-1.5 py-0.5 rounded-md text-[10px] font-medium ${
                        isCompleted
                            ? 'bg-soft text-muted'
                            : 'bg-soft text-action'
                      }`}>
                        {p.category}
                      </span>
                      <span className="ml-1.5">{p.text}{i < arr.length - 1 ? ',' : ''}</span>
                    </span>
                  ))}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

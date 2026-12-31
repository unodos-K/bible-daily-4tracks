import React from "react";
import { Heart, HeartHandshake, Footprints, Highlighter, Pin } from "lucide-react";
import { useRouter } from "next/navigation";
import type { DayRecord, OneVerse, ShareableOneVerseRecord } from "@/lib/storage";

interface ConfirmedOneVerseActionsProps {
  verse: OneVerse;
  dayIndex: number;
  record?: DayRecord;
  onOpenMemory: () => void;
  onShare: (record: ShareableOneVerseRecord) => void;
}

export function ConfirmedOneVerseActions({ verse, dayIndex, record, onOpenMemory, onShare }: ConfirmedOneVerseActionsProps) {
  const router = useRouter();
  const isMemorized = verse.isMemorized;
  const openShare = (event: React.MouseEvent) => {
    event.stopPropagation();
    onShare(record ? { ...record, oneVerse: verse } : {
      dayIndex,
      readDate: new Date().toISOString().slice(0, 10),
      completedAt: null,
      oneVerse: verse,
    });
  };

  const actionStyle = "flex min-h-11 items-center justify-center gap-1 rounded-lg text-xs font-medium hover:bg-stone-500/10";
  return (
    <div className="mt-3 grid grid-cols-3 gap-1 border-t border-amber-200 pt-1 dark:border-[#50391f]">
      <button type="button" onClick={onOpenMemory}
        className={`${actionStyle} ${isMemorized ? "text-amber-800 dark:text-[#efbe62]" : ""}`}>
        <Heart size={15} fill={isMemorized ? "currentColor" : "none"} />마음새김
      </button>
      <button type="button" onClick={() => router.push(`/memo?day=${dayIndex}&mode=${verse.memo ? "view" : "edit"}`)} className={actionStyle}>
        <Footprints size={15} />발자국
      </button>
      <button type="button" onClick={openShare} className={actionStyle}>
        <HeartHandshake size={15} />나눔
      </button>
    </div>
  );
}

interface SelectedOneVerseActionsProps {
  verse: OneVerse;
  isMarked: boolean;
  mode: "select" | "change" | "clear";
  onToggleMark: (verse: OneVerse, event: React.MouseEvent) => void;
  onConfirm: (verse: OneVerse, event: React.MouseEvent) => void;
}

export function SelectedOneVerseActions({ verse, mode, isMarked, onToggleMark, onConfirm }: SelectedOneVerseActionsProps) {
  const buttonStyle = "flex min-h-11 items-center justify-center gap-1 rounded-lg border text-[13px] font-semibold transition-colors active:opacity-80";
  return (
    <div className="mt-2 grid grid-cols-2 gap-2 min-[360px]:pl-6">
      <button type="button" onClick={event => onConfirm(verse, event)}
        className={`${buttonStyle} border-amber-300 bg-amber-100 text-amber-900 dark:border-[#826031] dark:bg-[#47331a] dark:text-[#ffda8d]`}>
        <Pin size={16} aria-hidden />
        {mode === "clear" ? "지정 해제" : mode === "change" ? "One Verse 변경" : "One Verse 지정"}
      </button>
      <button type="button" aria-pressed={isMarked} onClick={event => onToggleMark(verse, event)}
        className={`${buttonStyle} ${isMarked
          ? "border-emerald-600 bg-emerald-700 text-white dark:border-[#169274] dark:bg-[#085341] dark:text-emerald-50"
          : "border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-[#0e6952] dark:bg-[#073028] dark:text-emerald-200"}`}>
        <Highlighter size={16} aria-hidden />{isMarked ? "Mark 해제" : "Mark"}
      </button>
    </div>
  );
}

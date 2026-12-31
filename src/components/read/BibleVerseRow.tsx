import React from "react";
import type { DayRecord, OneVerse, ShareableOneVerseRecord } from "@/lib/storage";
import type { VerseData } from "./types";
import { ConfirmedOneVerseActions, SelectedOneVerseActions } from "./OneVerseActions";
import { Crown } from "lucide-react";
import type { VerseLikeData } from "@/lib/social";
import LikeButton from "@/components/friends/LikeButton";

interface BibleVerseRowProps {
  trackType: string;
  book: string;
  chapter: number;
  verse: VerseData;
  fontSize: number;
  dayIndex: number;
  userId?: string;
  selectedVerse: OneVerse | null;
  confirmedVerse: OneVerse | null;
  markedVerses: OneVerse[];
  record?: DayRecord;
  onVerseClick: (trackType: string, book: string, chapter: number, verse: number, rawText: string, displayText: string, chunks: string[]) => void;
  onConfirmVerse: (verse: OneVerse, event: React.MouseEvent) => void;
  onToggleMark: (verse: OneVerse, event: React.MouseEvent) => void;
  onOpenMemory: () => void;
  onShare: (record: ShareableOneVerseRecord) => void;
  onRequestReselect: () => void;
  isCompletedDay: boolean;
  verseLikes: VerseLikeData | null;
  isLikeBusy: boolean;
  onToggleLike: () => void;
}

const formatReference = (book: string, chapter: number, verse: number) => book === "시편" ? `${book} ${chapter}편 ${verse}절` : `${book} ${chapter}장 ${verse}절`;

export default function BibleVerseRow({ trackType, book, chapter, verse, fontSize, dayIndex, userId, selectedVerse, confirmedVerse, markedVerses, record, verseLikes, isLikeBusy, onToggleLike, onVerseClick, onConfirmVerse, onToggleMark, onOpenMemory, onShare, onRequestReselect, isCompletedDay }: BibleVerseRowProps) {
  const isSelected = selectedVerse?.book === book && selectedVerse?.chapter === chapter && selectedVerse?.verse === verse.verse;
  const isConfirmed = confirmedVerse?.book === book && confirmedVerse?.chapter === chapter && confirmedVerse?.verse === verse.verse;
  const isMarked = markedVerses.some((markedVerse) => markedVerse.book === book && markedVerse.chapter === chapter && markedVerse.verse === verse.verse);
  const verseValue: OneVerse = { trackType, book, chapter, verse: verse.verse, rawText: verse.rawText, displayText: verse.displayText, chunks: verse.chunks, reference: formatReference(book, chapter, verse.verse) };
  const stateClass = isConfirmed
    ? "border-amber-200 bg-amber-50 shadow-[inset_3px_0_#efbe62] dark:border-[#594327] dark:bg-[#251e13]"
    : isSelected
      ? "border-stone-300 bg-stone-100 dark:border-stone-600 dark:bg-[#23211f]"
      : "border-transparent";
  const verseNumberClass = isConfirmed
    ? "text-amber-700 dark:text-[#efbe62] font-bold"
    : isSelected ? "font-bold" : "text-stone-500 font-semibold dark:text-stone-400";
  const markClass = isMarked && !isConfirmed
    ? "-mx-0.5 rounded bg-emerald-200/60 px-0.5 dark:bg-[#16332b] dark:text-[#def4ea]"
    : "";

  return (
    <div
      id={(isConfirmed || (isSelected && !confirmedVerse)) ? "one-verse-target" : undefined}
      data-one-verse-marked={isMarked ? "true" : undefined}
      data-reader-verse="true"
      data-track={trackType}
      data-book={book}
      data-chapter={chapter}
      data-verse={verse.verse}
      className={`flex flex-col rounded-xl border px-2 py-1.5 text-left text-stone-800 transition-colors dark:text-stone-200 sm:px-3 ${stateClass}`}
    >
      {isConfirmed && <div className="mb-2 flex min-w-0 items-center justify-between gap-2 pl-[2.5ch] sm:pl-[3ch]"><span className="inline-flex min-w-0 items-center gap-1 whitespace-nowrap text-xs font-semibold text-amber-800 dark:text-amber-300"><Crown size={15} aria-hidden />오늘의 One Verse</span>{isCompletedDay && verseLikes && <LikeButton viewerId={userId} disabled={isLikeBusy} item={{ user_id: userId ?? '', name: '나', avatar_url: '', day_index: dayIndex, read_date: record?.readDate ?? '', completed_at: record?.completedAt ?? '', one_verse: confirmedVerse, like_count: verseLikes.count, is_liked_by_me: verseLikes.isLikedByMe, liked_by_users: verseLikes.likers }} onLike={onToggleLike} />}</div>}
      <button
        type="button"
        aria-label={`${verseValue.reference}${isConfirmed ? ", One Verse" : ""}${isMarked ? ", Mark" : ""} 선택`}
        aria-expanded={isSelected}
        onClick={() => onVerseClick(trackType, book, chapter, verse.verse, verse.rawText, verse.displayText, verse.chunks)}
        className="flex min-h-11 items-start w-full rounded-lg text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stone-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-stone-900"
      >
        <span
          className={`mr-2 min-w-[2.5ch] shrink-0 select-none text-right tabular-nums sm:mr-3 ${verseNumberClass}`}
          style={{ fontSize: `${Math.max(fontSize * 0.7, 10)}px`, lineHeight: "1lh" }}
        >
          {verse.verse}
        </span>
        <span className={`flex-1 ${markClass}`}>{verse.displayText}</span>
      </button>
      {isSelected && (
        <SelectedOneVerseActions verse={verseValue} isMarked={isMarked} onToggleMark={onToggleMark}
          mode={isConfirmed ? "clear" : confirmedVerse ? "change" : "select"}
          onConfirm={isConfirmed ? onRequestReselect : onConfirmVerse} />
      )}
      {isConfirmed && isSelected && (
        <ConfirmedOneVerseActions verse={confirmedVerse} dayIndex={dayIndex} record={record}
          onOpenMemory={onOpenMemory} onShare={onShare} />
      )}
    </div>
  );
}

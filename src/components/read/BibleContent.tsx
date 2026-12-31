import React from "react";
import { usePathname } from "next/navigation";
import ReaderQuickNavigation from "./ReaderQuickNavigation";
import type { OneVerse, ReadRecordsMap, ShareableOneVerseRecord } from "@/lib/storage";
import { useActiveReaderTrack } from "./useActiveReaderTrack";
import { useReadingProgress } from "@/hooks/useReadingProgress";
import type { VerseLikeData } from "@/lib/social";
import BibleVerseRow from "./BibleVerseRow";
import type { ReadingData, TrackData } from "./types";

export type { ReadingData } from "./types";

const TRACK_ID_MAP: Record<string, string> = { 구약: "track-ot", 신약: "track-nt", 시편: "track-psalms", 잠언: "track-proverbs" };

interface BibleContentProps {
  readingData: ReadingData;
  showToast: (message: string, duration?: number) => void;
  fontSize: number;
  selectedVerse: OneVerse | null;
  confirmedVerse: OneVerse | null;
  markedVerses: OneVerse[];
  records: ReadRecordsMap;
  dayIndex: number;
  userId?: string;
  isCompletedDay: boolean;
  verseLikes: VerseLikeData | null;
  isLikeBusy: boolean;
  handleToggleLike: () => void;
  setIsMemoryModalOpen: (open: boolean) => void;
  handleShareOneVerseClick: (record: ShareableOneVerseRecord) => void;
  handleConfirmVerse: (verse: OneVerse, event: React.MouseEvent) => void;
  handleToggleMark: (verse: OneVerse, event: React.MouseEvent) => void;
  handleRequestReselect: () => void;
  handleVerseClick: (trackType: string, book: string, chapter: number, verse: number, rawText: string, displayText: string, chunks: string[]) => void;
}

export default function BibleContent({ readingData, showToast, fontSize, selectedVerse, confirmedVerse, markedVerses, records, dayIndex, userId, isCompletedDay, verseLikes, isLikeBusy, handleToggleLike, setIsMemoryModalOpen, handleShareOneVerseClick, handleConfirmVerse, handleToggleMark, handleRequestReselect, handleVerseClick }: BibleContentProps) {
  const tracks = readingData.tracks;
  const pathname = usePathname();
  const scrollContainerRef = useReadingProgress({ userId, dayIndex, tracks: tracks.map((track) => track.track.type), isReady: tracks.length > 0, isActive: pathname === "/read" });
  const { activeTrackType, stickyHeaderRef, trackRefs } = useActiveReaderTrack(tracks);
  const activeTrack = tracks.find((track) => track.track.type === activeTrackType) ?? tracks[0];

  React.useEffect(() => {
    const container = scrollContainerRef.current;
    if (!selectedVerse || !container) return;
    const expanded = container.querySelector('[data-reader-verse] > button[aria-expanded="true"]')?.parentElement;
    if (!expanded) return;
    const overflow = expanded.getBoundingClientRect().bottom - container.getBoundingClientRect().bottom;
    if (overflow > 0) container.scrollTop += overflow + 12;
  }, [selectedVerse, scrollContainerRef]);

  return (
    <div className="flex flex-col flex-1 min-h-0 overflow-hidden">
      {activeTrack && (
        <div ref={stickyHeaderRef} data-reader-sticky-header className="relative z-20 flex min-h-[49px] shrink-0 items-center border-b border-stone-200 bg-stone-100 pl-3 pr-2 dark:border-stone-800 dark:bg-stone-900 min-[360px]:pl-4">
          <ReaderQuickNavigation
            readingData={readingData}
            activeTrack={activeTrack}
            showToast={showToast}
            scrollContainerRef={scrollContainerRef}
            trackRefs={trackRefs}
            hasOneVerse={!!confirmedVerse}
            markCount={markedVerses.length}
          />
        </div>
      )}
      <div ref={scrollContainerRef} id="bible-content-scroll" className="bg-white dark:bg-stone-950 flex-1 overflow-y-auto overscroll-y-contain flex flex-col">
        {tracks.map((track: TrackData) => (
          <div key={track.track.type} id={TRACK_ID_MAP[track.track.type]} className="flex shrink-0 flex-col border-b border-stone-200 pb-10 last:border-b-0 last:pb-[calc(2.5rem+env(safe-area-inset-bottom))] dark:border-stone-800/60" ref={(element) => { if (element) trackRefs.current.set(track.track.type, element); else trackRefs.current.delete(track.track.type); }}>
            <div className="pl-2 pr-4 sm:px-6 py-6 sm:py-8 flex flex-col gap-6" style={{ fontSize: `${fontSize}px`, lineHeight: 1.8 }}>
              {track.chapters.map((chapter) => (
                <div key={`${chapter.name}-${chapter.chapter}`} className="flex flex-col">
                  <h3 className="font-bold mb-4 px-2 text-stone-800 dark:text-stone-200 border-b border-stone-200 dark:border-stone-800 pb-2">{chapter.name} {chapter.chapter}{chapter.chapterUnit || (chapter.name === "시편" ? "편" : "장")}</h3>
                  {chapter.verses.length === 0 ? <p className="text-stone-400 italic px-2">본문 데이터가 없습니다.</p> : <div className="flex flex-col gap-1">{chapter.verses.map((verse) => <BibleVerseRow key={verse.verse} trackType={track.track.type} book={chapter.name} chapter={chapter.chapter} verse={verse} fontSize={fontSize} dayIndex={dayIndex} userId={userId} selectedVerse={selectedVerse} confirmedVerse={confirmedVerse} markedVerses={markedVerses} record={records[dayIndex]} verseLikes={verseLikes} isLikeBusy={isLikeBusy} onToggleLike={handleToggleLike} onVerseClick={handleVerseClick} onConfirmVerse={handleConfirmVerse} onToggleMark={handleToggleMark} onRequestReselect={handleRequestReselect} isCompletedDay={isCompletedDay} onOpenMemory={() => setIsMemoryModalOpen(true)} onShare={handleShareOneVerseClick} />)}</div>}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

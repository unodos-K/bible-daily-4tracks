import { useEffect, useRef, type RefObject } from "react";
import { BookMarked, BookOpen, Check, ChevronDown, Highlighter, Lightbulb, Music2, Pin, X, type LucideIcon } from "lucide-react";
import { TRACK_INFO } from "@/lib/bible";
import type { ReadingData, TrackData } from "./types";

const TRACK_ICONS: Record<string, LucideIcon> = {
  구약: BookOpen, 신약: BookMarked, 시편: Music2, 잠언: Lightbulb,
};

function TrackLabel({ type, colored = false }: { type: string; colored?: boolean }) {
  const Icon = TRACK_ICONS[type] ?? BookOpen;
  const info = TRACK_INFO[type as keyof typeof TRACK_INFO];
  return (
    <span className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap ${colored ? info?.badgeText ?? "" : "text-stone-700 dark:text-stone-300"}`}>
      <Icon size={18} aria-hidden />{type}
    </span>
  );
}

interface ReaderQuickNavigationProps {
  readingData: ReadingData;
  activeTrack: TrackData;
  scrollContainerRef: RefObject<HTMLDivElement>;
  trackRefs: RefObject<Map<string, HTMLDivElement>>;
  hasOneVerse: boolean;
  markCount: number;
  showToast: (message: string, duration?: number) => void;
}

export default function ReaderQuickNavigation({
  readingData, activeTrack, scrollContainerRef, trackRefs, hasOneVerse, markCount, showToast,
}: ReaderQuickNavigationProps) {
  const sheet = useRef<HTMLDialogElement>(null);
  const nextMark = useRef(0);
  const { type, range } = activeTrack.track;

  useEffect(() => { nextMark.current = 0; }, [readingData.dayIndex, markCount]);

  function navigate(target: HTMLElement | null | undefined, align: "start" | "center") {
    const container = scrollContainerRef.current;
    if (!container || !target) return;
    container.dispatchEvent(new Event("reader:navigate"));
    const rect = target.getBoundingClientRect();
    const offset = align === "center" ? Math.max(0, (container.clientHeight - rect.height) / 2) : 0;
    container.scrollTo({
      top: container.scrollTop + rect.top - container.getBoundingClientRect().top - offset,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
    });
  }

  function jumpToVerse(target: HTMLElement, label: string) {
    navigate(target, "center");
    const { book, chapter, verse } = target.dataset;
    showToast(`${label} · ${book} ${chapter}${book === "시편" ? "편" : "장"} ${verse}절`, 1700);
  }

  function goToOneVerse() {
    const target = scrollContainerRef.current?.querySelector<HTMLElement>("#one-verse-target");
    if (hasOneVerse && target) jumpToVerse(target, "One Verse");
    else showToast("구절을 누르고 One Verse를 지정해 보세요.");
  }

  function goToNextMark() {
    const marks = scrollContainerRef.current?.querySelectorAll<HTMLElement>('[data-one-verse-marked="true"]');
    if (!marks?.length) return showToast("구절을 누르고 Mark를 선택해 보세요.");
    const index = nextMark.current % marks.length;
    jumpToVerse(marks[index], `Mark ${index + 1}/${marks.length}`);
    nextMark.current = (index + 1) % marks.length;
  }

  const inactive = "text-stone-500 dark:text-[#97918d]";

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-label={`${type} ${range}, 본문 이동 메뉴 열기`}
        onClick={() => sheet.current?.showModal()}
        className="flex min-h-11 min-w-0 flex-1 items-center gap-1.5 py-1.5 text-left text-[13px] font-semibold min-[360px]:text-sm"
      >
        <TrackLabel type={type} />
        <span aria-hidden className="text-stone-500">·</span>
        <span className="min-w-0 break-keep text-stone-700 dark:text-stone-300">{range}</span>
        <ChevronDown size={16} aria-hidden className="shrink-0 text-stone-500 dark:text-stone-400" />
      </button>

      <div className="ml-1 flex shrink-0 items-center before:mr-1 before:h-5 before:w-px before:bg-stone-300 dark:before:bg-stone-700">
        <button type="button" aria-label={hasOneVerse ? "오늘의 One Verse로 이동" : "One Verse 미지정, 지정 방법 보기"}
          onClick={goToOneVerse}
          className={`flex h-11 w-11 items-center justify-center rounded-lg active:bg-stone-500/10 ${hasOneVerse ? "text-amber-700 dark:text-[#efbe62]" : inactive}`}>
          <Pin size={20} aria-hidden className={hasOneVerse ? "fill-current [fill-opacity:0.2]" : ""} />
        </button>
        <button type="button" aria-label={markCount ? `다음 Mark로 이동, 총 ${markCount}개` : "Mark 0개, 표시 방법 보기"}
          onClick={goToNextMark}
          className={`flex h-11 min-w-[50px] items-center justify-center gap-1 rounded-lg px-1 active:bg-stone-500/10 ${markCount ? "text-emerald-700 dark:text-[#80d8b3]" : inactive}`}>
          <Highlighter size={20} aria-hidden className={markCount ? "fill-current [fill-opacity:0.2]" : ""} />
          <span className="text-[13px] font-semibold tabular-nums">{markCount}</span>
        </button>
      </div>

      <dialog
        ref={sheet}
        aria-labelledby="reader-track-title"
        onClick={event => { if (event.target === event.currentTarget) event.currentTarget.close(); }}
        className="fixed inset-x-0 bottom-0 top-auto mx-auto mb-0 max-h-[85dvh] w-full max-w-2xl overflow-y-auto overscroll-contain rounded-t-3xl bg-transparent p-0 shadow-xl backdrop:bg-black/60"
      >
        <div data-v2-sheet-panel className="bg-white px-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-3 text-stone-800 dark:bg-stone-900 dark:text-stone-100">
          <div className="mb-2 flex items-center gap-2 px-2">
            <h2 id="reader-track-title" className="text-lg font-bold">본문 이동</h2>
            <span className="text-sm text-stone-500 dark:text-stone-400">Day {readingData.dayIndex}</span>
            <button type="button" aria-label="본문 이동 닫기" onClick={() => sheet.current?.close()}
              className="ml-auto flex h-11 w-11 items-center justify-center rounded-full hover:bg-stone-500/10">
              <X size={20} aria-hidden />
            </button>
          </div>
          {readingData.tracks.map(({ track }) => (
            <button
              key={track.type}
              type="button"
              aria-current={track.type === type ? "location" : undefined}
              onClick={() => {
                sheet.current?.close();
                navigate(trackRefs.current?.get(track.type), "start");
              }}
              className="flex min-h-14 w-full items-center gap-4 rounded-xl px-3 py-2 text-left text-sm font-medium hover:bg-stone-500/10 aria-[current=location]:bg-stone-500/15"
            >
              <TrackLabel type={track.type} colored />
              <span className="min-w-0 flex-1 break-keep">{track.range}</span>
              {track.type === type && <Check size={18} aria-hidden />}
            </button>
          ))}
        </div>
      </dialog>
    </>
  );
}

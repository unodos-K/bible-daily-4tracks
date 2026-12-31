import Link from "next/link";
import { ChevronDown, ChevronRight } from "lucide-react";
import { MAX_READING_DAY } from "@/hooks/bible-reader/dayUtils";
import type { OneVerseRecordsMap, ReadRecordsMap } from "@/lib/storage";

interface Props {
  openThrough: number;
  oneVerseRecords: OneVerseRecordsMap;
  records: ReadRecordsMap;
}

const percent = (days: number) => `${(days / MAX_READING_DAY) * 100}%`;

export default function OneVerseJourney({ openThrough, oneVerseRecords, records }: Props) {
  // Selection is independent of completion. Clearing a verse leaves the Day completed.
  const missing: number[] = [];
  for (let day = 1; day <= openThrough; day++) {
    if (!oneVerseRecords[day]?.oneVerse) missing.push(day);
  }
  const selected = openThrough - missing.length;

  const chart = (
    <span className="block space-y-2">
      <span className="flex flex-wrap items-baseline justify-between gap-1 text-sm font-semibold">
        One Verse 선택
        <span className="tabular-nums"><strong className="text-lg">{selected}</strong> / {MAX_READING_DAY}일</span>
      </span>
      <span aria-hidden="true" className="relative block h-5 overflow-hidden rounded bg-line">
        <span className="absolute inset-y-0 left-0 bg-success" style={{ width: percent(openThrough) }} />
        {missing.map(day => (
          <span
            key={day}
            className="absolute inset-y-0 min-w-[1px] bg-danger"
            style={{ left: `min(${percent(day - 1)}, 100% - 1px)`, width: percent(1) }}
          />
        ))}
      </span>
      <span aria-hidden="true" className="flex justify-between text-xs tabular-nums text-muted">
        <span>Day 1</span><span>Day {MAX_READING_DAY}</span>
      </span>
      <span className="flex flex-wrap gap-x-4 gap-y-1 text-xs font-medium text-muted">
        <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-success" />선택</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-danger" />미선택</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-line" />개방 전</span>
      </span>
    </span>
  );

  if (!missing.length) {
    return (
      <div className="space-y-3">
        {chart}
        <p className="text-sm font-semibold text-action">
          {openThrough === MAX_READING_DAY ? "365일 모두 One Verse를 선택했어요." : "오늘까지 모든 One Verse를 선택했어요."}
        </p>
      </div>
    );
  }

  return (
    <details className="group">
      <summary className="block cursor-pointer list-none rounded focus-visible:ring-2 focus-visible:ring-action [&::-webkit-details-marker]:hidden">
        {chart}
        <span className="mt-3 flex min-h-11 items-center justify-between gap-2 border-t border-line pt-2 text-sm font-semibold text-action">
          선택하지 않은 날 {missing.length}일
          <ChevronDown aria-hidden="true" size={18} className="shrink-0 group-open:rotate-180" />
        </span>
      </summary>
      <ul aria-label="One Verse 미선택 목록" className="max-h-64 divide-y divide-line overflow-y-auto">
        {missing.map(day => (
          <li key={day}>
            <Link
              href={`/read?day=${day}`}
              prefetch={false}
              className="flex min-h-12 items-center gap-2 rounded px-1 py-2 text-sm hover:bg-soft focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-action"
            >
              <span className="shrink-0 font-bold tabular-nums">Day {day}</span>
              <span className="ml-auto break-keep text-right text-xs text-muted">
                {records[day]?.completedAt ? "통독 완료 · 구절 미지정" : "통독 미완료"}
              </span>
              <ChevronRight size={16} aria-hidden="true" className="shrink-0" />
            </Link>
          </li>
        ))}
      </ul>
    </details>
  );
}

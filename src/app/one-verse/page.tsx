"use client";

import { kstIsoDate } from "@/lib/kst";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { CalendarDays, ChevronLeft, List, Search, X } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import type { AuthUser } from "@/lib/auth";
import { fetchOneVerseRecords, type OneVerseRecordsMap } from "@/lib/storage";
import { matches, monthKey, newestFirst, parseDate } from "./collection";
import VerseCalendar from "./VerseCalendar";
import VerseDetail, { VerseSummary } from "./VerseDetail";

const iconButton = "grid h-11 w-11 shrink-0 place-items-center rounded-full active:opacity-60";
const loading = <p role="status" className="m-auto py-12 text-center text-sm">말씀을 불러오는 중입니다.</p>;

function Collection({ user }: { user: AuthUser }) {
  const router = useRouter();
  const params = useSearchParams();
  const [records, setRecords] = useState<OneVerseRecordsMap | null>(null);
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);
  const [query, setQuery] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const scroll = useRef<HTMLDivElement>(null);
  const origin = useRef<{ top: number; day: number } | null>(null);

  const day = Number(params.get("day"));
  const detail = Number.isInteger(day) && day > 0 && day <= 365;
  const selected = parseDate(params.get("date")) ? params.get("date") : null;
  const monthParam = params.get("month");
  const month = parseDate(selected) ?? parseDate(`${monthParam}-01`);
  const search = !month && params.get("view") === "search";
  const addFootprint = params.get("action") === "add-footprint";

  useEffect(() => {
    let version = 0;
    async function load() {
      const request = ++version;
      try {
        const data = await fetchOneVerseRecords(user.id);
        if (request === version) {
          setRecords(data);
          setError(false);
        }
      } catch {
        if (request === version) setError(true);
      }
    }
    void load();
    window.addEventListener("records_updated", load);
    return () => {
      version++;
      window.removeEventListener("records_updated", load);
    };
  }, [user.id, retry]);

  const all = useMemo(() => Object.values(records ?? {}).sort(newestFirst), [records]);
  const monthly = month ? all.filter(record => record.readDate.startsWith(monthKey(month))) : [];
  const visible = month
    ? monthly.filter(record => !selected || record.readDate === selected)
    : search ? all.filter(record => matches(record, query)) : all;

  useEffect(() => {
    if (!addFootprint || !records) return;
    const record = detail ? records[day] : all[0];
    router.replace(record ? `/memo?day=${record.dayIndex}&mode=edit` : "/one-verse");
  }, [addFootprint, records, day, detail, all, router]);

  useEffect(() => {
    if (!scroll.current) return;
    const from = origin.current;
    if (!detail && from) {
      scroll.current.scrollTop = from.top;
      scroll.current.querySelector<HTMLButtonElement>(`[data-day="${from.day}"]`)?.focus({ preventScroll: true });
      origin.current = null;
    } else {
      scroll.current.scrollTop = 0;
    }
  }, [detail, day, search, selected, monthParam, query]);

  function changeView(suffix = "") {
    setQuery("");
    window.history.replaceState(null, "", "/one-verse" + suffix);
  }

  function openDay(dayIndex: number) {
    origin.current = { top: scroll.current?.scrollTop ?? 0, day: dayIndex };
    const next = new URLSearchParams(params.toString());
    next.set("day", String(dayIndex));
    window.history.pushState(null, "", `/one-verse?${next}`);
  }

  function back() {
    if (origin.current) router.back();
    else changeView(selected ? `?date=${selected}` : month ? `?month=${monthKey(month)}` : "");
  }

  return (
    <div data-v2-archive className="flex min-h-0 w-full flex-1 flex-col text-ink">
      <header data-v2-standard-header className="shrink-0 border-b border-line px-4 pb-3 pt-4 sm:px-6">
        <div className="flex items-center">
          {detail && <button type="button" aria-label="목록으로 돌아가기" onClick={back} className={`${iconButton} -ml-3`}><ChevronLeft /></button>}
          <h1 className="text-2xl font-black tracking-tight">One Verse</h1>
          {!detail && <>
            {records && <span className="ml-2 mt-1 text-sm font-bold text-action">{all.length}절</span>}
            <button type="button" className={`${iconButton} ml-auto`} aria-label={search ? "검색 닫기" : "말씀 검색"} onClick={() => changeView(search ? "" : "?view=search")}>
              {search ? <X size={21} /> : <Search size={21} />}
            </button>
            <button type="button" className={iconButton} aria-label={month ? "전체 목록" : "달력 보기"} onClick={() => changeView(month ? "" : `?month=${kstIsoDate().slice(0, 7)}`)}>
              {month ? <List size={21} /> : <CalendarDays size={21} />}
            </button>
          </>}
        </div>
        {search && !detail && (
          <div data-v2-search-control data-v2-scripture-panel className="mt-2 flex items-center gap-2 rounded-xl bg-soft pl-3">
            <Search size={18} aria-hidden="true" />
            <input
              ref={input} autoFocus={!origin.current} type="search" aria-label="말씀 검색어" placeholder="본문, 성경 구절, Day 검색"
              value={query} onChange={e => setQuery(e.target.value)}
              onKeyDown={e => { if (e.key === "Escape") changeView(); }}
              className="h-11 min-w-0 flex-1 bg-transparent text-base text-ink placeholder:text-muted"
            />
            {query && <button type="button" aria-label="검색어 지우기" className={iconButton} onClick={() => { setQuery(""); input.current?.focus(); }}><X size={18} /></button>}
          </div>
        )}
      </header>
      <div ref={scroll} className="min-h-0 flex-1 overflow-y-auto overscroll-y-contain px-5 pb-6 sm:px-7">
        {error && (
          <div role="alert" className="py-8 text-center text-sm">
            말씀을 불러오지 못했습니다.
            <button type="button" onClick={() => { setError(false); setRetry(n => n + 1); }} className="mx-auto block min-h-11 font-semibold underline">다시 시도</button>
          </div>
        )}
        {!records ? (!error && loading) : detail ? (
          records[day] ? <VerseDetail key={day} record={records[day]} user={user}
              onSaved={oneVerse => setRecords(current => current?.[day]
                ? { ...current, [day]: { ...current[day], oneVerse } }
                : current)} />
            : <p className="py-12 text-center text-sm">Day {day}에 선택한 One Verse가 없습니다.</p>
        ) : (
          <>
            {month && (
              <VerseCalendar
                month={month} selected={selected} records={monthly}
                onMonth={date => changeView(`?month=${monthKey(date)}`)}
                onSelect={date => changeView(date ? `?date=${date}` : `?month=${monthKey(month)}`)}
              />
            )}
            {search && query && <p role="status" className="pt-4 text-sm opacity-75">검색 결과 {visible.length}절</p>}
            {!visible.length && (
              <div className="py-12 text-center text-sm">
                {search && query ? "일치하는 말씀이 없습니다." : month ? "선택한 기간에 저장한 말씀이 없습니다." : (
                  <>
                    아직 선택한 One Verse가 없습니다.
                    <button type="button" className="mx-auto block min-h-11 font-bold text-action" onClick={() => router.push("/read")}>말씀 읽기</button>
                  </>
                )}
              </div>
            )}
            {visible.map(record => (
              <button
                key={record.dayIndex}
                data-day={record.dayIndex}
                type="button"
                className="block w-full border-b border-line py-6 text-left last:border-0 active:opacity-70"
                onClick={() => openDay(record.dayIndex)}
              >
                <VerseSummary record={record} />
              </button>
            ))}
          </>
        )}
      </div>
    </div>
  );
}

export default function OneVersePage() {
  const { authUser, isAuthLoading } = useAuth();
  const router = useRouter();
  useEffect(() => {
    if (!isAuthLoading && !authUser) router.replace("/");
  }, [authUser, isAuthLoading, router]);

  if (isAuthLoading || !authUser) return loading;
  return <Suspense fallback={loading}><Collection key={authUser.id} user={authUser} /></Suspense>;
}

"use client";
import { Suspense, useState, useEffect } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ChevronLeft, ChevronRight, Ellipsis, BookOpen, Trash2, History } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { JourneyChange, JourneyDialog } from "@/components/JourneyDialog";
import { loadJourneys } from "@/lib/journeyStore";
import { journeyStats, kstDate, percentage, period, type Journey } from "@/lib/journey";
import { calculateDaysSince, clampReadingDay } from "@/hooks/bible-reader/dayUtils";
import { JourneyArt } from "./JourneyArt";
import { Detail, Status } from "./Detail";
import "./journey.css";

const loading = (
  <p role="status" className="py-24 text-center text-sm text-muted">
    통독 기록을 불러오고 있습니다.
  </p>
);
const url = (row: Journey) => "/journey?period=" + (row.closed ? row.id : "current");
function Overview({ rows, menu }: { rows: Journey[]; menu: (row: Journey) => void }) {
  const totals = [
    rows.filter((r) => r.days.length === 365).length,
    ...(["verses", "memory", "memos"] as const).map((k) => rows.reduce((sum, r) => sum + r[k], 0)),
  ];
  return (
    <>
      <header className="journey-cover flex min-h-[166px] flex-col justify-center px-5 pb-7 pt-11">
        <JourneyArt />
        <Link
          className="absolute left-2 top-1 grid h-11 w-11 place-items-center"
          href="/home"
          replace
          aria-label="홈으로"
        >
          <ChevronLeft size={20} />
        </Link>
        <h1 className="text-[1.68rem] font-bold tracking-tighter">동행의 기록</h1>
        <p className="mt-1 text-sm font-medium text-muted">말씀과 함께 걸어온 시간</p>
      </header>
      <div className="px-4 sm:px-6">
        <dl className="grid grid-cols-4 divide-x divide-line border-b border-line py-5 text-center">
          {["성경 완독", "One Verse", "마음새김", "발자국"].map((label, i) => (
            <div key={label} className="flex flex-col-reverse">
              <dt className="text-xs font-medium text-muted sm:text-sm">{label}</dt>
              <dd className={"text-xl font-bold " + (!i ? "text-gold" : "")}>
                {totals[i].toLocaleString("ko-KR")}
                <span className="ml-0.5 text-sm">{i ? "개" : "회"}</span>
              </dd>
            </div>
          ))}
        </dl>
        <div className="mb-3 mt-6 flex items-center justify-between">
          <h2 className="text-[1.06rem] font-bold">통독 예정 기간</h2>
          <span className="text-xs text-muted">최근 시작한 순</span>
        </div>
        {rows.length === 0 && (
          <div className="space-y-4 py-12 text-center">
            <History className="mx-auto text-action" />
            <p>아직 통독 기록이 없습니다.</p>
            <Link
              className="inline-block rounded-xl bg-action px-6 py-3 font-bold text-on-action"
              href="/read"
            >
              말씀 읽기
            </Link>
          </div>
        )}
        {rows.map((row) => {
          const stats = journeyStats(row);
          return (
            <article
              className="relative mb-3 rounded-2xl border border-line bg-surface hover:border-action"
              key={url(row)}
            >
              <Link href={url(row)} className="block rounded-2xl px-4 py-3.5">
                <div className="flex flex-wrap items-center gap-2 pr-8 text-xs text-muted">
                  <Status row={row} />
                  <span>
                    {stats.done
                      ? "완독일 " + stats.last
                      : row.closed
                        ? "종료일 " + kstDate(row.closed)
                        : "Day " + clampReadingDay(calculateDaysSince(row.start))}
                  </span>
                </div>
                <div className="mt-2 flex items-center justify-between gap-1">
                  <h3 className="text-base font-bold tabular-nums sm:text-lg">{period(row.start)}</h3>
                  <ChevronRight size={18} className="shrink-0" />
                </div>
                <svg
                  role="img"
                  aria-label={row.days.length + "일 분량 완료"}
                  className="journey-progress mb-2 mt-3 h-2 w-full overflow-hidden rounded bg-line"
                  viewBox="0 0 365 8"
                  preserveAspectRatio="none"
                >
                  <path stroke="currentColor" d={row.days.map(([d]) => "M" + (d - 0.5) + " 0v8").join("")} />
                  <path
                    stroke="var(--ov-line)"
                    opacity=".48"
                    strokeWidth=".6"
                    d={Array.from(
                      { length: 11 },
                      (_, i) => "M" + Math.round((365 * (i + 1)) / 12) + " 0v8",
                    ).join("")}
                  />
                </svg>
                <div className="flex items-baseline justify-between text-sm">
                  <span>
                    <b>{row.days.length}일</b>
                    <span className="text-muted"> / 365일</span>
                  </span>
                  <b className="text-action">{percentage(row.days.length)}</b>
                </div>
              </Link>
              {row.closed && (
                <button
                  onClick={() => menu(row)}
                  className="absolute right-1 top-0 grid h-11 w-11 place-items-center text-muted"
                  aria-label={period(row.start) + " 기록 관리"}
                >
                  <Ellipsis size={20} />
                </button>
              )}
            </article>
          );
        })}
      </div>
    </>
  );
}

function JourneyPage({ owner }: { owner: string }) {
  const [rows, setRows] = useState<Journey[] | null>(null);
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);
  const [menu, setMenu] = useState<Journey | null>(null);
  const [removing, setRemoving] = useState(false);
  const router = useRouter();
  const id = useSearchParams().get("period");
  const selected = rows?.find((row) => (id === "current" ? !row.closed : row.closed && row.id === id));
  useEffect(() => {
    let active = true;
    setError(false);
    loadJourneys(owner)
      .then((result) => {
        if (active) setRows(result);
      })
      .catch(() => {
        if (active) setError(true);
      });
    return () => {
      active = false;
    };
  }, [owner, retry]);
  function close() {
    setMenu(null);
    setRemoving(false);
  }
  if (error)
    return (
      <div className="space-y-4 px-5 py-24 text-center">
        <p role="alert">통독 기록을 불러오지 못했습니다.</p>
        <button
          className="rounded-xl bg-action px-5 py-3 text-on-action"
          onClick={() => setRetry((n) => n + 1)}
        >
          다시 불러오기
        </button>
        <Link className="block py-3 text-action" href="/home">
          홈으로
        </Link>
      </div>
    );
  if (!rows) return loading;
  return (
    <div className="mx-auto max-w-xl break-keep pb-[calc(1.5rem+env(safe-area-inset-bottom))] tracking-tight text-ink">
      {selected ? (
        <Detail key={url(selected)} owner={owner} row={selected} menu={() => setMenu(selected)} />
      ) : (
        <div className="pt-[calc(0.75rem+env(safe-area-inset-top))]">
          <Overview rows={rows} menu={setMenu} />
        </div>
      )}
      {menu && !removing && (
        <JourneyDialog title="기록 관리" close={close}>
          <p className="mb-3 font-semibold">{period(menu.start)}</p>
          {!selected && (
            <Link
              href={url(menu)}
              onClick={close}
              className="flex min-h-12 items-center gap-3 border-b border-line"
            >
              <BookOpen size={18} />
              통독 상세 보기
            </Link>
          )}
          <button
            onClick={() => setRemoving(true)}
            className="flex min-h-12 w-full items-center gap-3 text-danger"
          >
            <Trash2 size={18} />이 기간의 기록 삭제
          </button>
        </JourneyDialog>
      )}
      {menu && removing && (
        <JourneyChange
          owner={owner}
          archive={menu}
          close={close}
          onRemoved={() => {
            setRows(rows.filter((r) => r.id !== menu.id));
            close();
            if (selected) router.replace("/journey");
          }}
        />
      )}
    </div>
  );
}

export default function Journey() {
  const { authUser, isAuthLoading } = useAuth();
  const router = useRouter();
  useEffect(() => {
    if (!isAuthLoading && !authUser) router.replace("/");
  }, [authUser, isAuthLoading, router]);
  if (isAuthLoading || !authUser) return loading;
  return (
    <Suspense fallback={loading}>
      <JourneyPage key={authUser.id} owner={authUser.id} />
    </Suspense>
  );
}

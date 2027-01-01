import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import {
  Archive,
  BookOpen,
  BookMarked,
  CalendarCheck,
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  Ellipsis,
  Footprints,
  Heart,
  Highlighter,
  History,
  LibraryBig,
  LockKeyhole,
  Sprout,
  Trophy,
} from "lucide-react";
import { JourneyDialog } from "@/components/JourneyDialog";
import { type Journey, journeyStats, kstDate, period, plannedEnd, percentage } from "@/lib/journey";
import { getJourneyBooks } from "@/lib/readingAchievements";
import { loadJourneyItems } from "@/lib/journeyStore";
import { noteLines, reference, verseText } from "../one-verse/collection";
import { CompletionSeal } from "./JourneyArt";

const categories = [
  ["verses", "One Verse", BookMarked],
  ["memory", "마음새김", Heart],
  ["memos", "발자국", Footprints],
  ["marks", "Mark", Highlighter],
  ["history", "교체·해제한 말씀", History],
] as const;
type Category = (typeof categories)[number][0];
type Books = Awaited<ReturnType<typeof getJourneyBooks>>;
const card = "rounded-2xl border border-line bg-surface p-4";
const heading = "text-[1.06rem] font-bold";
export function Status({ row }: { row: Journey }) {
  const { label, done } = journeyStats(row);
  return (
    <span
      className={
        "inline-flex items-center gap-1.5 text-[0.8125rem] font-bold " +
        (done ? "text-gold" : row.closed ? "text-muted" : "text-action")
      }
    >
      {done ? (
        <Trophy size={16} />
      ) : row.closed ? (
        <Archive size={16} />
      ) : (
        <span className="mx-1 h-2 w-2 rounded-full bg-action ring-[3px] ring-soft" />
      )}
      {label}
    </span>
  );
}
function Measure({
  children,
  amount,
  total,
  unit,
}: {
  children: ReactNode;
  amount: number;
  total: number;
  unit: string;
}) {
  return (
    <div>
      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-1 text-sm">
        <span className="flex items-center gap-1.5 font-semibold text-muted">{children}</span>
        <span>
          <b>
            {amount.toLocaleString("ko-KR")}
            {unit}
          </b>{" "}
          <span className="text-xs text-muted">
            / {total.toLocaleString("ko-KR")}
            {unit}
          </span>
        </span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-line">
        <div
          className="journey-progress h-full rounded-full bg-current"
          style={{ width: percentage(amount, total) }}
        />
      </div>
    </div>
  );
}

function BooksDialog({ books, close }: { books: Books; close: () => void }) {
  const [filter, setFilter] = useState(0);
  return (
    <JourneyDialog close={close} title="성경별 진도">
      <p className="text-sm text-muted">완료한 통독 일정에 포함된 절을 기준으로 계산합니다.</p>
      <div className="my-3 flex gap-1">
        {["전체", "완독", "일부 읽음", "읽기 전"].map((t, i) => (
          <button
            key={t}
            aria-pressed={filter === i}
            onClick={() => setFilter(i)}
            className="min-h-11 rounded-xl px-2 text-sm font-bold text-muted aria-pressed:bg-soft aria-pressed:text-action"
          >
            {t}
          </button>
        ))}
      </div>
      <div className="space-y-4 empty:after:content-['해당하는_책이_없습니다.']">
        {books
          .filter((b) => [true, b.read === b.total, b.read > 0 && b.read < b.total, !b.read][filter])
          .map((b) => (
            <Measure key={b.name} amount={b.read} total={b.total} unit="절">
              {b.read === b.total ? (
                <CircleCheck size={16} className="text-action" />
              ) : (
                <BookOpen size={16} />
              )}
              {b.name}
            </Measure>
          ))}
      </div>
    </JourneyDialog>
  );
}

function Items({
  owner,
  row,
  category,
  close,
}: {
  owner: string;
  row: Journey;
  category: Category;
  close: () => void;
}) {
  const [items, setItems] = useState<Awaited<ReturnType<typeof loadJourneyItems>> | null>(null);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const [limit, setLimit] = useState(20);
  useEffect(() => {
    let active = true;
    setFailed(false);
    loadJourneyItems(owner, row)
      .then((data) => {
        if (active) setItems(data);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [owner, row, retry]);
  const list =
    items &&
    (category === "marks" || category === "history"
      ? items[category]
      : items.verses.filter(({ verse }) =>
          category === "memory" ? verse.isMemorized : category === "memos" ? noteLines(verse).length : true,
        ));
  return (
    <JourneyDialog title={categories.find(([k]) => k === category)![1]} close={close}>
      <p className="mb-2 text-sm text-muted">{period(row.start)}</p>
      {failed ? (
        <button onClick={() => setRetry((v) => v + 1)} className="py-4 text-action">
          기록을 불러오지 못했습니다. 다시 시도하기
        </button>
      ) : !list ? (
        <p role="status">기록을 불러오는 중입니다.</p>
      ) : !list.length ? (
        <p className="py-6">저장된 기록이 없습니다.</p>
      ) : (
        <>
          <div className="divide-y divide-line">
            {list.slice(0, limit).map(({ day, verse }, i) => {
              const memo = verse.memo;
              return (
                <article key={i} className="space-y-2 py-4">
                  <div className="flex items-center justify-between gap-2 text-sm">
                    <b className="text-action">{reference(verse)}</b>
                    <span className="text-muted">Day {day}</span>
                  </div>
                  <p data-v2-scripture className="leading-relaxed">
                    {verseText(verse)}
                  </p>
                  {verse.isMemorized && (
                    <p className="flex items-center gap-1 text-sm text-action">
                      <CircleCheck size={16} />
                      마음새김 완료 {verse.memorizedAt && kstDate(verse.memorizedAt)}
                    </p>
                  )}
                  {memo && noteLines(verse).length > 0 && (
                    <div className="space-y-2 whitespace-pre-wrap rounded-xl bg-soft p-3 text-sm leading-relaxed [overflow-wrap:anywhere]">
                      {typeof memo === "string" ? (
                        memo
                      ) : (
                        <>
                          {memo.meditation && (
                            <p>
                              <b>묵상</b>　{memo.meditation}
                            </p>
                          )}
                          {memo.prayer && (
                            <p>
                              <b>기도</b>　{memo.prayer}
                            </p>
                          )}
                          {memo.thanks && (
                            <p>
                              <b>감사</b>　{memo.thanks}
                            </p>
                          )}
                          {memo.application?.map((item, index) => (
                            <p key={index}>
                              <b>적용{item.checked ? " 완료" : ""}</b>　{item.text}
                            </p>
                          ))}
                        </>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
          {limit < list.length && (
            <button
              className="min-h-12 w-full rounded-xl bg-soft font-bold text-action"
              onClick={() => setLimit((n) => n + 20)}
            >
              더 보기 ({limit}/{list.length})
            </button>
          )}
        </>
      )}
    </JourneyDialog>
  );
}

export function Detail({ owner, row, menu }: { owner: string; row: Journey; menu: () => void }) {
  const stats = journeyStats(row);
  const [panel, setPanel] = useState<Category | "books" | null>(null);
  const [books, setBooks] = useState<Books | null>(null);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let active = true;
    setFailed(false);
    getJourneyBooks(row.days.map(([day]) => day))
      .then((b) => {
        if (active) setBooks(b);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [row, retry]);
  const close = () => setPanel(null);
  return (
    <>
      <header className="sticky top-0 z-10 grid grid-cols-[44px_auto_44px] items-center bg-canvas px-2 pb-1 pt-[calc(0.75rem+env(safe-area-inset-top))]">
        <Link href="/journey" replace aria-label="동행의 기록 목록" className="grid h-11 place-items-center">
          <ChevronLeft size={20} />
        </Link>
        <h1 className="text-center font-bold">통독 상세</h1>
        {row.closed && (
          <button aria-label="기록 관리" onClick={menu} className="grid h-11 place-items-center">
            <Ellipsis size={20} />
          </button>
        )}
      </header>
      <div className="space-y-5 px-4 pt-3 sm:px-6">
        <section>
          <div className="flex justify-between">
            <Status row={row} />
            {row.closed && (
              <span className="flex items-center gap-1 text-xs text-muted">
                <LockKeyhole size={14} />
                읽기 전용
              </span>
            )}
          </div>
          <h2 className="mb-3 mt-1 text-xl font-bold tabular-nums">{period(row.start)}</h2>
          <div
            className={
              card +
              " flex items-center justify-between gap-2 " +
              (stats.done ? "border-gold/20 bg-verse text-verse-ink" : "")
            }
          >
            <div>
              <p className={heading}>
                {stats.done
                  ? stats.elapsed + "일 만에 완독했어요"
                  : (row.closed ? "" : "오늘까지 ") + row.days.length + "일 분량을 읽었어요"}
              </p>
              <p className={"mt-1 text-sm " + (stats.done ? "text-gold" : "text-muted")}>
                {stats.done
                  ? "완독일　" + stats.last
                  : row.closed
                    ? "종료일　" + kstDate(row.closed)
                    : stats.last
                      ? "마지막 통독일　" + stats.last
                      : "시작일　" + kstDate(row.start)}
              </p>
            </div>
            {stats.done ? (
              <CompletionSeal />
            ) : row.closed ? (
              <BookOpen size={38} aria-hidden />
            ) : (
              <Sprout size={38} aria-hidden />
            )}
          </div>
        </section>
        <section>
          <div className="flex items-center justify-between">
            <h2 className={heading}>읽은 분량</h2>
            {books && (
              <button
                className="flex min-h-11 items-center text-sm font-semibold text-action"
                onClick={() => setPanel("books")}
              >
                성경별 진도
                <ChevronRight size={16} />
              </button>
            )}
          </div>
          <div className={card + " space-y-4"}>
            <Measure amount={row.days.length} total={365} unit="일">
              <CalendarCheck size={17} />
              통독 일정
            </Measure>
            {books ? (
              <>
                <Measure
                  amount={books.reduce((s, b) => s + b.read, 0)}
                  total={books.reduce((s, b) => s + b.total, 0)}
                  unit="절"
                >
                  <BookOpen size={17} />
                  성경 전체
                </Measure>
                <Measure
                  amount={books.filter((b) => b.read === b.total).length}
                  total={books.length}
                  unit="권"
                >
                  <LibraryBig size={17} />
                  완독한 책
                </Measure>
              </>
            ) : failed ? (
              <button onClick={() => setRetry((n) => n + 1)} className="text-sm text-action">
                성경별 진도를 불러오지 못했습니다. 다시 시도하기
              </button>
            ) : (
              <p role="status" className="text-sm">
                성경별 진도를 계산하고 있습니다.
              </p>
            )}
            <div className="grid grid-cols-2 divide-x divide-line border-t border-line pt-3 text-center text-sm text-muted">
              <div>
                통독한 날<b className="block text-lg text-ink">{stats.actual}일</b>
              </div>
              <div>
                최장 연속 통독<b className="block text-lg text-ink">{stats.longest}일</b>
              </div>
            </div>
          </div>
        </section>
        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className={heading}>남긴 기록</h2>
            <span className="text-sm text-muted">받은 아멘 {row.likes}개</span>
          </div>
          <div className="divide-y divide-line rounded-2xl border border-line bg-surface px-4">
            {categories.map(([key, title, Icon]) =>
              key === "history" && !row.history ? null : (
                <button
                  className="flex min-h-[52px] w-full items-center gap-2.5 text-sm font-semibold disabled:text-muted"
                  key={key}
                  disabled={!row[key]}
                  onClick={() => setPanel(key)}
                >
                  <Icon size={18} className="text-action" />
                  {title}
                  <span className="ml-auto">{row[key]}개</span>
                  <ChevronRight size={16} className="text-muted" />
                </button>
              ),
            )}
          </div>
        </section>
        <section>
          <h2 className={heading + " mb-3"}>통독 날짜</h2>
          <dl className={card + " space-y-3 text-sm"}>
            {[
              ["시작일", kstDate(row.start)],
              ["완독 예정일", plannedEnd(row.start)],
              ["마지막 통독일", stats.last],
              [stats.done ? "완독일" : "종료일", stats.done ? stats.last : row.closed && kstDate(row.closed)],
            ].map(
              ([name, value]) =>
                value && (
                  <div key={name} className="flex justify-between">
                    <dt className="text-muted">{name}</dt>
                    <dd className="font-semibold">{value}</dd>
                  </div>
                ),
            )}
          </dl>
        </section>
      </div>
      {panel === "books"
        ? books && <BooksDialog books={books} close={close} />
        : panel && <Items row={row} owner={owner} category={panel} close={close} />}
    </>
  );
}

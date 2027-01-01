"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { X, Trash2, BookOpen } from "lucide-react";
import { hasActivity, period, type Journey } from "@/lib/journey";
import { loadJourneys, restartJourney, removeJourney } from "@/lib/journeyStore";

export function JourneyDialog({
  title,
  children,
  close,
  busy = false,
}: {
  title: string;
  children: ReactNode;
  close: () => void;
  busy?: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = dialog.current!;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    el.showModal();
    return () => {
      el.close();
      document.body.style.overflow = previous;
    };
  }, []);
  return (
    <dialog
      ref={dialog}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
      onClick={(e) => {
        if (e.target === dialog.current && !busy) close();
      }}
      className="m-auto mb-0 max-h-[85dvh] w-full max-w-md overscroll-contain rounded-t-3xl bg-surface p-0 text-ink backdrop:bg-black/50 sm:mb-auto sm:rounded-3xl"
    >
      <div className="px-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
        <header className="sticky top-0 z-10 flex items-center justify-between gap-3 bg-surface py-2">
          <h2 className="text-lg font-bold">{title}</h2>
          <button
            className="-mr-2 grid h-11 w-11 place-items-center"
            disabled={busy}
            onClick={close}
            aria-label="닫기"
          >
            <X size={20} />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  );
}

const secondary = "min-h-12 rounded-xl bg-soft px-4 font-bold text-ink disabled:opacity-50";
export function JourneyChange({
  owner,
  archive,
  close,
  onRemoved,
}: {
  owner: string;
  archive?: Journey;
  close: () => void;
  onRemoved?: () => void;
}) {
  const [current, setCurrent] = useState<Journey | undefined>(archive);
  const [loading, setLoading] = useState(!archive);
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  useEffect(() => {
    if (archive) return;
    let active = true;
    loadJourneys(owner)
      .then((rows) => {
        if (active) setCurrent(rows.find((r) => !r.closed));
      })
      .catch(() => {
        if (active) setError(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [owner, archive]);

  async function confirm() {
    if (loading || error || lock.current) return;
    lock.current = true;
    setBusy(true);
    try {
      if (archive) {
        await removeJourney(owner, archive);
        onRemoved?.();
      } else {
        await restartJourney(owner, current);
        window.location.replace("/home");
      }
    } catch {
      setError(true);
      setBusy(false);
      lock.current = false;
    }
  }

  const active = current && hasActivity(current);
  return (
    <JourneyDialog
      close={close}
      busy={busy}
      title={archive ? "이 기간의 기록을 삭제할까요?" : "새로운 통독을 시작할까요?"}
    >
      {loading ? (
        <p role="status">기록을 확인하고 있습니다.</p>
      ) : error ? (
        <div role="alert" className="space-y-4">
          <p className="break-keep">
            기록 상태를 확인하지 못했습니다. 화면을 새로고침해 현재 기록을 확인해 주세요.
          </p>
          <button className={secondary} onClick={() => window.location.reload()}>
            새로고침
          </button>
        </div>
      ) : (
        <>
          {current && <p className="mb-3 font-semibold">{period(current.start)}</p>}
          {current && active && (
            <dl className="mb-4 space-y-2 rounded-xl bg-canvas p-4 text-sm">
              {[
                ["통독 완료", current.days.length + "일"],
                ["One Verse", current.verses + "개"],
                ["Mark", current.marks + "개"],
                ["마음새김", current.memory + "개"],
                ["발자국", current.memos + "개"],
                ["받은 아멘", current.likes + "개"],
                ...(current.history ? [["교체·해제한 말씀", current.history + "개"]] : []),
              ].map(([label, value]) => (
                <div key={label} className="flex justify-between">
                  <dt>{label}</dt>
                  <dd className="font-semibold">{value}</dd>
                </div>
              ))}
            </dl>
          )}
          <div className="space-y-2 break-keep text-sm leading-relaxed text-muted">
            {archive ? (
              <>
                <p className="font-bold text-danger">
                  이 기간의 기록과 관련 활동 알림을 모두 삭제합니다. 삭제 후에는 복구할 수 없습니다.
                </p>
                <p>현재 진행 중인 통독에는 영향을 주지 않습니다.</p>
              </>
            ) : (
              <>
                <p>
                  {active
                    ? "저장한 기록은 ‘동행의 기록’에서 다시 볼 수 있습니다."
                    : current
                      ? "저장된 활동이 없어 현재 기간은 보관하지 않습니다."
                      : "오늘부터 통독을 시작합니다."}
                </p>
                <p className="font-semibold text-ink">
                  오늘부터 Day 1로 시작합니다. 이전 통독은 다시 이어서 읽을 수 없습니다.
                </p>
                <p>작성 중인 발자국은 먼저 저장해 주세요.</p>
              </>
            )}
          </div>
          <div className="mt-6 flex gap-3">
            <button disabled={busy} className={secondary} onClick={close}>
              취소
            </button>
            <button
              disabled={busy}
              className={
                "flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl px-2 font-bold disabled:opacity-50 " +
                (archive ? "bg-danger text-on-danger" : "bg-action text-on-action")
              }
              onClick={confirm}
            >
              {archive ? <Trash2 size={17} /> : <BookOpen size={17} />}
              {busy ? "처리 중…" : archive ? "영구 삭제" : "새로운 통독 시작하기"}
            </button>
          </div>
        </>
      )}
    </JourneyDialog>
  );
}

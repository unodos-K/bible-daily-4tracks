"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Award, Check, CircleCheck, Crown, Download, Flag, Flame, Heart, Share2, X } from "lucide-react";
import { celebrationLevel, type ReadingAchievement } from "@/lib/readingAchievements";
import { playCelebration } from "./celebrationArt";
import { createFinishCard, downloadFinishCard, finishDetails, type FinishDetails } from "./finishCard";
import styles from "./ReadingCelebration.module.css";

type Props = {
  result: ReadingAchievement;
  startDate?: string;
  onClose: () => void;
  onMemorize: () => void;
};

function FinishActions({ start, end, collected }: FinishDetails) {
  const [image, setImage] = useState<File | null>(null);
  const [canShare, setCanShare] = useState(false);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  // Prepare before the tap so iOS still has user activation when share() is called.
  useEffect(() => {
    let active = true;
    setError("");
    setImage(null);
    void createFinishCard({ start, end, collected })
      .then((file) => {
        if (!active) return;
        setImage(file);
        setCanShare(typeof navigator.share === "function" && !!navigator.canShare?.({ files: [file] }));
      })
      .catch(() => {
        if (active) setError("기념 카드를 만들지 못했어요.");
      });
    return () => {
      active = false;
    };
  }, [start, end, collected, attempt]);

  const share = async () => {
    if (!image) return;
    setError("");
    try {
      await navigator.share({ files: [image], title: "One Verse · 성경 66권 완독" });
    } catch (e) {
      if ((e as Error)?.name !== "AbortError") setError("공유하지 못했어요. 카드를 저장한 뒤 공유해 주세요.");
    }
  };

  return (
    <>
      <div className={styles.history}>
        <div>
          시작일 {start.replaceAll("-", ".")} · 완독일 {end.replaceAll("-", ".")}
        </div>
        <strong>수집한 One Verse {collected}개</strong>
      </div>
      <div className={styles.actions}>
        {image ? (
          <>
            <button type="button" onClick={() => downloadFinishCard(image)}>
              <Download size={18} aria-hidden />
              기념 카드 저장
            </button>
            {canShare && (
              <button type="button" onClick={share}>
                <Share2 size={18} aria-hidden />
                공유
              </button>
            )}
          </>
        ) : error ? (
          <button type="button" onClick={() => setAttempt((n) => n + 1)}>
            기념 카드 다시 만들기
          </button>
        ) : (
          <span role="status">기념 카드를 만들고 있어요…</span>
        )}
      </div>
      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
    </>
  );
}

export default function ReadingCelebration({ result, startDate, onClose, onMemorize }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const sky = useRef<HTMLCanvasElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const level = celebrationLevel(result.kind);
  const full = level === 4;
  const Icon = full
    ? Crown
    : level === 3
      ? Award
      : result.kind === "percent"
        ? Flag
        : level === 2
          ? Flame
          : Check;
  const kicker = {
    first: "첫 통독",
    reselected: result.streak + "일 연속 통독",
    daily: result.streak > 1 ? result.streak + "일 연속 통독" : "오늘의 통독 완료",
    streak: "연속 통독 달성",
    percent: "통독률 달성",
    book: result.newBookNames.length === 2 ? "두 권을 함께 완독한 날" : "책별 완독",
    bible: "할렐루야!",
  }[result.kind];

  useLayoutEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);
  useEffect(() => {
    if (canvas.current && sky.current && panel.current) {
      return playCelebration(canvas.current, sky.current, panel.current, level);
    }
  }, [level]);

  const saved = (
    <div className={styles.saved}>
      <CircleCheck size={15} aria-hidden />
      {result.label}
    </div>
  );
  return createPortal(
    <dialog
      ref={dialog}
      className={styles.dialog}
      data-level={level}
      data-kind={result.kind}
      aria-labelledby="celebration-title"
      aria-describedby="celebration-detail"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      onTouchStart={(e) => {
        const t = e.touches[0];
        swipe.current =
          e.touches.length === 1 &&
          (panel.current?.scrollTop ?? 0) <= 0 &&
          !(e.target as Element).closest("button")
            ? { x: t.clientX, y: t.clientY }
            : null;
      }}
      onTouchCancel={() => {
        swipe.current = null;
      }}
      onTouchEnd={(e) => {
        const from = swipe.current,
          t = e.changedTouches[0];
        swipe.current = null;
        if (!from || !t || (panel.current?.scrollTop ?? 0) > 0) return;
        const dy = t.clientY - from.y;
        if (dy >= 72 && dy > Math.abs(t.clientX - from.x) * 1.5) onClose();
      }}
    >
      <canvas ref={sky} aria-hidden="true" className={styles.sky} />
      <div ref={panel} className={styles.panel}>
        <button type="button" aria-label="통독 축하 닫기" className={styles.exit} onClick={onClose}>
          <X size={20} aria-hidden />
        </button>
        {full ? <div className={styles.brand}>ONE VERSE</div> : saved}
        <div className={styles.art} aria-hidden>
          <canvas ref={canvas} />
          <div className={styles.seal}>
            <Icon size={28} strokeWidth={1.65} />
          </div>
        </div>
        <div className={styles.copy}>
          <div className={styles.kicker}>{kicker}</div>
          <h2 id="celebration-title">
            {full ? (
              "성경 66권 완독"
            ) : result.kind === "reselected" ? (
              <>
                <span className={styles.highlight}>One Verse</span>를<br />
                다시 지정했어요!
              </>
            ) : (
              result.title
            )}
          </h2>
          <p id="celebration-detail">
            {full ? "창세기부터 요한계시록까지 1,189장 31,081절을 모두 읽었어요." : result.detail}
          </p>
        </div>
        {full ? (
          <>
            <FinishActions {...finishDetails(result, startDate)} />
            {saved}
          </>
        ) : (
          <>
            <div className={styles.stats}>
              <div>
                연속 통독<strong>{result.streak}일</strong>
              </div>
              <div>
                성경 전체<strong>{result.percent.toFixed(1)}%</strong>
              </div>
              <div>
                완독한 책
                <strong>
                  {result.completedBooks} / {result.totalBooks}권
                </strong>
              </div>
            </div>
            <div
              className={styles.rail}
              role="progressbar"
              aria-label="성경 전체 통독률"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={result.percent}
            >
              <div style={{ width: result.percent + "%" }} />
            </div>
            <div className={styles.count}>
              {result.verses.toLocaleString("ko-KR")} / {result.totalVerses.toLocaleString("ko-KR")}절
            </div>
            <div className={styles.actions}>
              <button type="button" onClick={onMemorize}>
                <Heart size={18} aria-hidden />이 말씀 마음새김 하기
              </button>
            </div>
          </>
        )}
        <button type="button" className={styles.close} onClick={onClose}>
          닫기
        </button>
      </div>
    </dialog>,
    document.body,
  );
}

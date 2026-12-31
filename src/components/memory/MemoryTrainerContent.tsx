import React, { useEffect, useRef } from "react";
import { Mic, PenLine, RotateCcw } from "lucide-react";
import { useFollowBlank } from "@/hooks/useTrainerDialog";
import type { useMemoryTrainer } from "@/hooks/useMemoryTrainer";
import type { OneVerse } from "@/lib/storage";
import { normalizeMemoryAnswer } from "@/lib/utils";

type Trainer = ReturnType<typeof useMemoryTrainer>;
const primary = "flex min-h-12 items-center justify-center gap-2 rounded-xl bg-action px-3 py-2 text-sm font-bold text-on-action disabled:opacity-50";
const secondary = "flex min-h-12 items-center justify-center gap-2 rounded-xl border border-line bg-soft px-3 py-2 text-sm font-bold text-ink";
const positions = (indices: number[]) => indices.map(i => (i + 1) + "번째").join("·");

function ChallengeFeedback({ trainer: t }: { trainer: Trainer }) {
  const panel = useRef<HTMLDivElement>(null);
  const { feedback, practice, challengeMethod, misses, target } = t;
  useEffect(() => {
    if (feedback || t.voiceError) panel.current?.scrollIntoView?.({ block: "nearest" });
  }, [feedback, t.voiceError, t.hintVisible, t.showAnswer]);
  if (t.voiceError) return <div ref={panel} role="alert" className="text-sm text-danger">{t.voiceError}</div>;
  if (!feedback) return null;
  const voice = challengeMethod === "voice";
  const local = feedback.different;
  const focus = local.length > 0 && local.length <= 2;
  const indices = local.map(i => practice[i] ?? i);
  return (
    <div ref={panel} className="flex flex-col gap-3 rounded-xl border border-line bg-soft p-4 text-sm text-ink">
      <div role="status">
        <p className="font-bold text-action">
          {focus ? positions(indices) + " 마디를 확인해 보세요" : "처음부터 천천히 다시 떠올려 보세요"}
        </p>
        {voice ? (
          <p className="mt-2 max-h-28 overflow-y-auto break-words">이렇게 들렸어요. “{t.speechResult}”</p>
        ) : <p className="mt-1">입력한 내용을 고쳐서 다시 채점할 수 있어요.</p>}
      </div>
      {focus && t.hintVisible && !t.showAnswer && (
        <p>첫 글자　{local.map(i => normalizeMemoryAnswer(target[i])[0]).join(" · ")}</p>
      )}
      {focus && misses >= 2 && !t.hintVisible && !t.showAnswer && (
        <button type="button" className={secondary} onClick={t.showHint}>첫 글자 힌트 보기</button>
      )}
      {misses >= 3 && !t.showAnswer && (
        <button type="button" className={secondary} onClick={() => t.setShowAnswer(true)}>정답 보며 연습하기</button>
      )}
      {feedback.canPractice && !practice.length && (
        <button type="button" className={primary} onClick={t.startPractice}>
          {local.length === 1 ? "한 마디 더 연습하기" : "두 마디 더 연습하기"}
        </button>
      )}
      {voice && <button type="button" className={secondary} onClick={t.handleStartListening}>다시 말하기</button>}
    </div>
  );
}

export default function MemoryTrainerContent({ trainer: t, oneVerse, onClose }: {
  trainer: Trainer; oneVerse: OneVerse; onClose: () => void;
}) {
  const { practice, isTrainingFinished: challenge, showAnswer, isListening } = t;
  const passage = useFollowBlank(t.currentStep, !challenge);
  const writing = useRef<HTMLElement>(null);
  useEffect(() => {
    if (t.challengeMethod === "writing") writing.current?.scrollIntoView?.({ block: "nearest" });
  }, [t.challengeMethod]);
  const partial = practice.length > 0;
  const practiceOnly = partial || t.assisted;
  if (t.practiceDone) return (
    <section className="mt-8 flex flex-col gap-4 rounded-2xl border border-line bg-soft p-5 text-center text-ink">
      <p className="text-sm font-semibold text-action">{oneVerse.reference}</p>
      <div role="status">
        <h3 className="text-xl font-bold">{partial ? "🌱 어려웠던 마디를 익혔어요!" : "🌱 말씀을 한 번 더 익혔어요!"}</h3>
        <p className="mt-3 text-sm text-muted">이제 정답을 가리고 처음부터 끝까지 떠올려 보세요. 전체 구절을 맞히면 마음새김이 저장돼요.</p>
      </div>
      <button type="button" className={primary} onClick={t.handleDirectChallenge}>전체 암송 도전하기</button>
      <button type="button" className={secondary} onClick={onClose}>오늘은 여기까지</button>
    </section>
  );

  return (
    <div data-v2-memory-content>
      {challenge && t.testResult === 'none' && (
        <div className="mb-5 flex flex-col gap-3">
          <div data-v2-memory-prompt className="rounded-xl border border-line bg-soft px-3 py-3 text-center">
            <p className="text-sm font-bold text-action">{oneVerse.reference} · {partial
              ? positions(practice) + " 마디 연습" : t.assisted ? "힌트와 함께 연습" : "전체 암송"}</p>
            <p className="mt-1 text-xs leading-relaxed text-muted">
              {practiceOnly ? "연습 후 전체 구절을 혼자 맞히면 저장돼요." : "띄어쓰기와 문장부호는 달라도 괜찮아요."}
            </p>
            {showAnswer && <p className="mt-3 max-h-48 overflow-y-auto break-keep text-lg leading-loose text-ink">{t.target.join(" ")}</p>}
          </div>
          {isListening ? (
            <div data-v2-memory-recording className="flex flex-col gap-3 rounded-xl bg-soft p-4 text-ink">
              <p role="status" className="flex items-center justify-center gap-2 text-sm font-bold text-action">
                <Mic size={20} aria-hidden />
                {t.voicePhase === 'paused' ? "마이크가 잠시 멈췄어요" : t.voicePhase === 'finishing'
                  ? "마지막 말을 확인하고 있어요" : "듣고 있어요"}
              </p>
              <p className="text-center text-sm text-muted">
                {t.voicePhase === 'paused' ? "앞부분은 기억하고 있어요. 이어서 말해 주세요."
                  : t.voicePhase === 'finishing' ? "잠시만 기다려 주세요."
                  : partial ? "연습할 마디만 천천히 말해 주세요." : "중간에 쉬어도 괜찮아요. 천천히 이어서 말해 주세요."}
              </p>
              {t.speechResult && (
                <p className="max-h-24 overflow-y-auto break-words rounded-lg bg-surface p-3 text-base leading-relaxed">
                  {t.speechResult}
                </p>
              )}
              {t.voicePhase === 'paused' && (
                <button type="button" className={primary} onClick={t.handleResumeListening}>이어서 말하기</button>
              )}
              <div className="grid grid-cols-[1fr_1.65fr] gap-2">
                <button type="button" className={secondary} onClick={t.handleCancelListening}>취소</button>
                <button type="button" className={t.voicePhase === 'paused' ? secondary : primary}
                  disabled={t.voicePhase === 'finishing'} onClick={t.handleFinishListening}>
                  {t.voicePhase === 'finishing' ? "확인 중…" : "다 말했어요"}
                </button>
              </div>
            </div>
          ) : (
            <>
              <div data-v2-memory-methods className="grid grid-cols-2 gap-2">
                <button type="button" onClick={t.handleStartListening} className={t.challengeMethod === 'writing' ? secondary : primary}>
                  <Mic size={18} /> 음성 도전
                </button>
                <button type="button" onClick={t.handleStartWritingChallenge} className={t.challengeMethod === 'writing' ? primary : secondary}>
                  <PenLine size={18} /> 쓰기 도전
                </button>
              </div>
              {t.challengeMethod === 'writing' && (
                <section ref={writing} data-v2-memory-writing className="rounded-xl border border-line bg-surface p-3" aria-label="쓰기 도전">
                  <label className="text-sm font-semibold text-ink">
                    {partial ? "연습할 마디만 순서대로 써 보세요." : "말씀을 기억나는 대로 써 보세요."}
                    <textarea
                      value={t.writingAnswer}
                      onChange={event => t.editAnswer(event.target.value)}
                      placeholder="말씀을 직접 입력해 주세요"
                      onFocus={() => writing.current?.scrollIntoView?.({ block: "nearest" })}
                      className="mt-3 block h-[var(--answer-height,7rem)] w-full resize-y rounded-lg border border-line bg-canvas px-3 py-2.5 text-base font-normal leading-relaxed text-ink placeholder:text-muted focus:ring-2 focus:ring-action"
                    />
                  </label>
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <button type="button" className={primary} disabled={!normalizeMemoryAnswer(t.writingAnswer)} onClick={t.handleCheckWritingAnswer}>
                      <PenLine size={16} /> 채점하기
                    </button>
                    <button type="button" className={secondary} onClick={() => t.editAnswer('')}>
                      <RotateCcw size={16} /> 다시 쓰기
                    </button>
                  </div>
                </section>
              )}
              <ChallengeFeedback trainer={t} />
              {practiceOnly && (
                <button type="button" className={secondary} onClick={t.handleDirectChallenge}>가리고 전체 다시 도전</button>
              )}
              {t.feedback && <button type="button" className="min-h-11 text-sm text-muted" onClick={onClose}>오늘은 여기까지</button>}
            </>
          )}
        </div>
      )}

      {!isListening && !showAnswer && (
        <div ref={passage} data-v2-memory-scripture className="mb-8 flex min-h-[160px] flex-col items-center justify-center rounded-2xl border border-line bg-canvas p-6 text-center shadow-inner">
          <p className="flex flex-wrap justify-center gap-x-2 gap-y-1 break-keep text-xl font-semibold leading-loose md:text-2xl">
            {t.target.map((chunk, index) => {
              const hidden = challenge || t.currentStep.hiddenIndices.includes(index);
              return (
                <span key={index}
                  data-current-blank={!challenge && index === t.currentStep.hiddenIndices[0] ? "" : undefined}
                  aria-hidden={hidden || undefined}
                  style={challenge ? { width: Math.min(14, chunk.length) + "em", maxWidth: "95%" } : undefined}
                  className={`mx-0.5 rounded-md px-1.5 py-0.5 transition-all duration-300 ${hidden
                    ? "memory-v2-blank select-none bg-line text-transparent" + (challenge ? "" : " cursor-help hover:text-ink")
                    : "memory-v2-word bg-soft text-ink"}`}
                  title={hidden && !challenge ? "터치하여 살짝 보기" : undefined}>
                  {challenge ? "\u00a0" : chunk}
                </span>
              );
            })}
          </p>
          {!challenge && <div className="mt-6 text-sm font-bold text-muted">{oneVerse.reference}</div>}
        </div>
      )}
    </div>
  );
}

import { ChevronLeft, ChevronRight, Eye, EyeOff, Pause, Play, RotateCcw, Settings2 } from "lucide-react";
import type { useMemoryTrainer } from "@/hooks/useMemoryTrainer";

type Props = { trainer: ReturnType<typeof useMemoryTrainer> };

const control = "flex min-h-11 items-center justify-center gap-1 rounded-xl text-sm font-bold disabled:opacity-40";

export function TrainingControls({ trainer: t }: Props) {
  return (
    <footer className="shrink-0 border-t border-line bg-surface px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] md:pb-3">
      <div className="grid grid-cols-[1fr_1.35fr_1fr] gap-2">
        <button type="button" disabled={t.stepIndex === 0} onClick={() => t.moveSegment(-1)}
          className={control + " bg-soft text-ink"}>
          <ChevronLeft size={16} aria-hidden /> 이전
        </button>
        <button type="button" onClick={t.togglePlayback} className={control + " bg-soft text-action"}>
          {t.isPlaying ? <><Pause size={16} aria-hidden /> 일시정지</>
            : <><Play size={16} aria-hidden /> {t.manual ? "자동 진행" : "이어하기"}</>}
        </button>
        <button type="button" onClick={() => t.moveSegment(1)} className={control + " bg-action text-on-action"}>
          {t.isLastStep ? "도전하기" : "다음"} <ChevronRight size={16} aria-hidden />
        </button>
      </div>
    </footer>
  );
}

export default function MemoryTrainerProgress({ trainer: t }: Props) {
  const { currentStep, isTrainingFinished, currentSegmentIndex, currentPhaseStepsCount } = t;
  const segment = currentSegmentIndex + 1;
  return (
    <div data-v2-memory-progress className="mb-4 flex flex-col gap-2 rounded-xl border border-line bg-canvas p-3">
      <div data-v2-memory-steps className="grid w-full grid-cols-6 gap-1">
        {[1, 2, 3, 4, 5].map(phase => {
          const current = !isTrainingFinished && currentStep.phase === phase;
          return (
            <button type="button" key={phase} aria-current={current ? "step" : undefined}
              onClick={() => t.jumpToPhase(phase)}
              className={`min-h-11 rounded-lg text-xs font-bold ${current ? "bg-action text-on-action" : "bg-soft text-muted hover:bg-line"}`}>
              {phase}단계
            </button>
          );
        })}
        <button type="button" onClick={t.handleDirectChallenge} disabled={isTrainingFinished}
          aria-current={isTrainingFinished ? "step" : undefined} data-v2-memory-challenge-step
          className={`min-h-11 rounded-lg text-xs font-bold ${isTrainingFinished ? "bg-action text-on-action" : "border border-line bg-surface text-action"}`}>
          도전
        </button>
      </div>
      {isTrainingFinished ? (
        <div className="grid grid-cols-2 gap-2">
          <button type="button" onClick={() => t.setShowAnswer(!t.showAnswer)} className={control + " border border-line bg-surface text-ink"}>
            {t.showAnswer ? <EyeOff size={16} /> : <Eye size={16} />}
            {t.showAnswer ? "정답 가리기" : "정답 확인"}
          </button>
          <button type="button" onClick={t.handleRestart} className={control + " border border-line bg-surface text-ink"}>
            <RotateCcw size={16} /> 처음부터
          </button>
        </div>
      ) : (
        <>
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-bold text-ink">{currentStep.phaseLabel}</h3>
            <button type="button" className="flex min-h-11 items-center gap-1 text-xs font-semibold text-muted" onClick={t.handleRestart}>
              <Settings2 size={15} aria-hidden /> 연습 설정
            </button>
          </div>
          <div className="flex items-center gap-3 text-xs font-semibold tabular-nums text-muted">
            <span>{segment} / {currentPhaseStepsCount}</span>
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-line">
              <div className="h-full rounded-full bg-action"
                style={{ width: ((t.manual ? segment : currentSegmentIndex + t.currentSegmentFraction) / currentPhaseStepsCount) * 100 + "%" }} />
            </div>
            <span>{t.manual ? "직접 넘기기" : t.isPlaying ? t.timeLeftDisplay + "초" : "멈춤"}</span>
          </div>
        </>
      )}
    </div>
  );
}

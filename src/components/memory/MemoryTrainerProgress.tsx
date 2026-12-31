import React from "react";
import { Timer, Pause, Play, RotateCcw, Eye, EyeOff } from "lucide-react";
import { TrainerStep } from "@/hooks/useMemoryTrainer";

interface MemoryTrainerProgressProps {
  currentStep: TrainerStep;
  jumpToPhase: (phase: number) => void;
  isTrainingFinished: boolean;
  timeLeftDisplay: string;
  isPlaying: boolean;
  setIsPlaying: (playing: boolean) => void;
  currentPhaseStepsCount: number;
  currentSegmentIndex: number;
  currentSegmentFraction: number;
  handleRestart: () => void;
  handleDirectChallenge: () => void;
  showAnswer: boolean;
  setShowAnswer: (show: boolean) => void;
}

export default function MemoryTrainerProgress({
  currentStep,
  jumpToPhase,
  isTrainingFinished,
  timeLeftDisplay,
  isPlaying,
  setIsPlaying,
  currentPhaseStepsCount,
  currentSegmentIndex,
  currentSegmentFraction,
  handleRestart,
  handleDirectChallenge,
  showAnswer,
  setShowAnswer
}: MemoryTrainerProgressProps) {
  return (
    <div data-v2-memory-progress className="flex flex-col gap-3 mb-6 bg-canvas p-3 rounded-xl border border-line">
      <div data-v2-memory-steps className="grid grid-cols-6 gap-1.5 w-full">
        {[1, 2, 3, 4, 5].map((phaseNum) => (
          <button
            type="button"
            key={phaseNum}
            aria-current={!isTrainingFinished && currentStep.phase === phaseNum ? "step" : undefined}
            onClick={() => jumpToPhase(phaseNum)}
            className={`min-w-0 px-1 py-2 rounded-lg text-[10px] sm:text-xs font-bold whitespace-nowrap transition-colors ${
              !isTrainingFinished && currentStep.phase === phaseNum
                ? "bg-action text-on-action shadow-sm"
                : "bg-soft text-muted hover:bg-line"
            }`}
          >
            Step {phaseNum}
          </button>
        ))}
        <button
          type="button"
          onClick={handleDirectChallenge}
          disabled={isTrainingFinished}
          aria-current={isTrainingFinished ? "step" : undefined}
          data-v2-memory-challenge-step
          className="min-w-0 px-1 py-2 rounded-lg text-[10px] sm:text-xs font-bold whitespace-nowrap transition-colors bg-action hover:brightness-95 text-on-action shadow-sm"
        >
          도전
        </button>
      </div>

      {isTrainingFinished && (
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setShowAnswer(!showAnswer)}
            className="flex min-h-11 items-center justify-center gap-1.5 rounded-lg border border-line bg-surface px-2 py-2 text-xs font-bold text-ink transition-colors hover:bg-soft"
          >
            {showAnswer ? <EyeOff size={16} /> : <Eye size={16} />}
            {showAnswer ? "정답 가리기" : "정답 확인"}
          </button>
          <button
            type="button"
            onClick={handleRestart}
            className="flex min-h-11 items-center justify-center gap-1.5 rounded-lg border border-line bg-surface px-2 py-2 text-xs font-bold text-ink transition-colors hover:bg-soft"
          >
            <RotateCcw size={16} /> 처음부터
          </button>
        </div>
      )}

      {!isTrainingFinished && (
        <div className="flex justify-center items-center mb-4 mt-2">
          <span className="text-2xl md:text-3xl font-bold text-ink animate-pulse text-center">
            {currentStep.phaseLabel}
          </span>
        </div>
      )}

      {!isTrainingFinished && (
        <div className="flex items-center gap-3 w-full">
        <div className="flex-shrink-0 min-w-[70px]">
          {isTrainingFinished ? (
            <div className="flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-full bg-soft text-gold font-bold text-sm shadow-sm animate-in zoom-in">
              🎯 도전!
            </div>
          ) : (
            <div 
              key={isPlaying ? timeLeftDisplay : 'paused'}
              className={`flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-full font-bold text-sm shadow-sm w-full ${
                isPlaying 
                  ? "bg-soft text-action animate-pulse"
                  : "bg-soft text-muted"
              }`}
            >
              {isPlaying ? (
                <React.Fragment><Timer size={14} /> {timeLeftDisplay}초</React.Fragment>
              ) : (
                <React.Fragment><Pause size={14} /> 멈춤</React.Fragment>
              )}
            </div>
          )}
        </div>

        <div className="flex flex-1 gap-0.5 h-1.5">
          {Array.from({ length: currentPhaseStepsCount }).map((_, idx) => {
            let width = "0%";
            let fillClass = "bg-action";
            
            if (idx < currentSegmentIndex) {
              width = "100%";
            } else if (idx === currentSegmentIndex) {
              width = `${currentSegmentFraction * 100}%`;
            } else {
              fillClass = "bg-transparent";
            }

            return (
              <div key={idx} className="flex-1 bg-soft rounded-full overflow-hidden">
                <div 
                  className={`h-full ease-linear ${fillClass}`}
                  style={{ 
                    width, 
                    transitionProperty: 'width', 
                    transitionDuration: isPlaying && idx === currentSegmentIndex ? '20ms' : '0ms' 
                  }}
                />
              </div>
            );
          })}
        </div>
      </div>
      )}

      {!isTrainingFinished && (
        <div className="flex items-center justify-end gap-2 w-full mt-1 border-t border-line pt-3">
          <button
            type="button"
            data-memory-pause
            onClick={() => setIsPlaying(!isPlaying)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-soft hover:bg-line text-ink font-bold text-xs sm:text-sm transition-colors"
          >
            {isPlaying ? (
              <React.Fragment><Pause size={14} /> 일시정지</React.Fragment>
            ) : (
              <React.Fragment><Play size={14} /> 이어하기</React.Fragment>
            )}
          </button>
          <button
            type="button"
            onClick={handleRestart}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-soft hover:bg-line text-ink font-bold text-xs sm:text-sm transition-colors"
          >
            <RotateCcw size={14} /> 처음부터
          </button>
        </div>
      )}
    </div>
  );
}

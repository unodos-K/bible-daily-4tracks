import React from "react";
import { Mic, PenLine, Heart, RotateCcw } from "lucide-react";
import type { TrainerStep, TrainerResult } from "@/hooks/useMemoryTrainer";
import { OneVerse } from "@/lib/storage";

interface MemoryTrainerContentProps {
  oneVerse: OneVerse;
  chunks: string[];
  isListening: boolean;
  handleStopListening: () => void;
  showAnswer: boolean;
  isTrainingFinished: boolean;
  currentStep: TrainerStep;
  testResult: TrainerResult;
  handleStartListening: () => void;
  challengeMethod: 'voice' | 'writing' | null;
  writingAnswer: string;
  setWritingAnswer: (answer: string) => void;
  writingError: string | null;
  handleStartWritingChallenge: () => void;
  handleCheckWritingAnswer: () => void;
}

export default function MemoryTrainerContent({
  oneVerse,
  chunks,
  isListening,
  handleStopListening,
  showAnswer,
  isTrainingFinished,
  currentStep,
  testResult,
  handleStartListening,
  challengeMethod,
  writingAnswer,
  setWritingAnswer,
  writingError,
  handleStartWritingChallenge,
  handleCheckWritingAnswer
}: MemoryTrainerContentProps) {
  return (
    <div data-v2-memory-content>
      {isTrainingFinished && testResult === 'none' && !isListening && (
        <div className="mb-5 flex flex-col gap-3 animate-in slide-in-from-top-2">
          <div data-v2-memory-prompt className="rounded-xl border border-line bg-soft px-3 py-2.5 text-center">
            <span className="flex items-center justify-center gap-1.5 text-sm font-semibold text-gold">
              <Heart size={16} className="fill-current text-gold" /> 오늘의 One Verse를 마음에 새겨보세요
            </span>
          </div>
          <div data-v2-memory-methods className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleStartListening}
              className="flex min-h-12 items-center justify-center gap-1.5 rounded-xl bg-action px-2 py-3 text-xs font-bold text-on-action shadow-sm transition-colors hover:brightness-95 sm:text-sm"
            >
              <Mic size={18} /> 음성 도전
            </button>
            <button
              type="button"
              onClick={handleStartWritingChallenge}
              className="flex min-h-12 items-center justify-center gap-1.5 rounded-xl border border-line bg-soft px-2 py-3 text-xs font-bold text-ink transition-colors hover:bg-line sm:text-sm"
            >
              <PenLine size={18} /> 쓰기 도전
            </button>
          </div>

          {challengeMethod === 'writing' && (
            <section data-v2-memory-writing className="rounded-xl border border-line bg-surface p-3" aria-label="쓰기 도전">
              <p className="text-sm font-semibold text-ink">말씀을 기억나는 대로 써보세요.</p>
              <p className="mt-1 text-xs leading-relaxed text-muted">공백과 줄바꿈은 정리해서 비교하지만, 글자와 문장부호는 원문과 같아야 해요.</p>
              <textarea
                value={writingAnswer}
                onChange={(event) => setWritingAnswer(event.target.value)}
                placeholder="말씀을 직접 입력해 주세요"
                className="mt-3 min-h-32 w-full resize-y rounded-lg border border-line bg-canvas px-3 py-2.5 text-sm leading-relaxed text-ink outline-none transition-colors placeholder:text-muted focus:border-action focus:ring-2 focus:ring-action"
              />
              {writingError && <p className="mt-2 text-xs font-medium text-danger" role="alert">{writingError}</p>}
              <div className="mt-3 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleCheckWritingAnswer}
                  className="flex min-h-11 items-center justify-center gap-1.5 rounded-lg bg-action px-2 py-2 text-sm font-bold text-on-action transition-colors hover:brightness-95"
                >
                  <PenLine size={16} /> 채점하기
                </button>
                <button
                  type="button"
                  onClick={() => setWritingAnswer('')}
                  className="flex min-h-11 items-center justify-center gap-1.5 rounded-lg border border-line bg-soft px-2 py-2 text-sm font-bold text-ink transition-colors hover:bg-line"
                >
                  <RotateCcw size={16} /> 다시 쓰기
                </button>
              </div>
            </section>
          )}
        </div>
      )}

      <div data-v2-memory-scripture className="min-h-[160px] flex flex-col items-center justify-center text-center p-6 bg-canvas rounded-2xl border border-line mb-8 shadow-inner relative overflow-hidden">
        {isListening && (
          <div data-v2-memory-recording className="absolute inset-0 bg-soft backdrop-blur-sm z-10 flex flex-col items-center justify-center animate-in fade-in">
            <div className="w-16 h-16 bg-action rounded-full flex items-center justify-center mb-4 animate-pulse shadow-lg">
              <Mic size={32} className="text-on-action" />
            </div>
            <p className="font-bold text-action text-lg">
              말씀을 소리 내어 읽어주세요... 🎙️
            </p>
            <button 
              onClick={handleStopListening}
              className="mt-4 px-4 py-2 bg-soft rounded-full text-muted text-sm font-semibold"
            >
              녹음 중지
            </button>
          </div>
        )}

        <p className="text-xl md:text-2xl font-semibold leading-loose break-keep flex flex-wrap justify-center gap-x-2 gap-y-1">
          {chunks.map((chunk, index) => {
            const isHidden = !showAnswer && (isTrainingFinished || currentStep.hiddenIndices.includes(index));
            
            return (
              <span 
                key={index} 
                className={`
                  transition-all duration-300 ease-in-out px-1.5 py-0.5 mx-0.5 rounded-md
                  ${isHidden 
                    ? "memory-v2-blank select-none cursor-help text-transparent bg-line hover:text-ink"
                    : "memory-v2-word text-ink bg-soft"
                  }
                `}
                title={isHidden ? "터치하여 살짝 보기" : ""}
              >
                {chunk}
              </span>
            );
          })}
        </p>
        <div className="mt-6 text-sm font-bold text-muted">
          {oneVerse.reference}
        </div>
      </div>

    </div>
  );
}

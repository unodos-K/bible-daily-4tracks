import React from "react";
import { Rocket, Volume2, Square, ChevronDown } from "lucide-react";
import { OneVerse } from "@/lib/storage";

interface MemoryTrainerIntroProps {
  oneVerse: OneVerse;
  displayString: string;
  ttsVoices: SpeechSynthesisVoice[];
  selectedVoiceIndex: number;
  setSelectedVoiceIndex: (idx: number) => void;
  isPlayingTTS: boolean;
  toggleTTS: () => void;
  intervalSeconds: number;
  setIntervalSeconds: (sec: number) => void;
  handleStartTraining: () => void;
  handleDirectChallenge: () => void;
  isBibleTextLoading: boolean;
}

export default function MemoryTrainerIntro({
  oneVerse,
  displayString,
  ttsVoices,
  selectedVoiceIndex,
  setSelectedVoiceIndex,
  isPlayingTTS,
  toggleTTS,
  intervalSeconds,
  setIntervalSeconds,
  handleStartTraining,
  handleDirectChallenge,
  isBibleTextLoading
}: MemoryTrainerIntroProps) {
  return (
    <div data-v2-memory-intro className="flex flex-col gap-6 animate-in slide-in-from-bottom-4">
      <div className="text-center">
        <h3 className="text-xl font-bold text-ink mb-1">
          오늘의 One Verse 마음 새김하기
        </h3>
        <p className="text-sm font-semibold text-muted">
          {oneVerse.reference}
        </p>
      </div>

      <div data-v2-memory-scripture className="min-h-[120px] flex items-center justify-center text-center p-6 bg-canvas rounded-2xl border border-line shadow-inner">
        <p className="text-xl md:text-2xl font-semibold leading-loose break-keep text-ink">
          {displayString}
        </p>
      </div>

      {ttsVoices.length > 0 && (
        <div data-v2-memory-voice className="flex items-center justify-between bg-soft p-3 rounded-xl gap-2">
          <div className="flex-1 overflow-hidden bg-surface rounded-lg border border-line px-3 py-2 flex items-center relative">
            <select
              aria-label="낭독 목소리"
              value={selectedVoiceIndex}
              onChange={(e) => setSelectedVoiceIndex(Number(e.target.value))}
              className="bg-transparent text-xs sm:text-sm font-semibold text-ink outline-none w-full appearance-none pr-8"
            >
              {ttsVoices.map((voice, idx) => (
                <option key={voice.name} value={idx}>
                  {voice.name.replace('Google 한국의', '구글 표준 음성')}
                </option>
              ))}
            </select>
            <ChevronDown size={16} className="absolute right-3 text-muted pointer-events-none" />
          </div>
          <button
            onClick={toggleTTS}
            className={`flex items-center gap-1.5 px-4 py-2.5 rounded-lg font-bold text-xs sm:text-sm transition-colors flex-shrink-0 shadow-sm ${isPlayingTTS
              ? "bg-soft hover:bg-line text-ink"
              : "bg-action hover:brightness-95 text-on-action"
              }`}
          >
            {isPlayingTTS ? (
              <><Square size={16} fill="currentColor" /> 정지</>
            ) : (
              <><Volume2 size={16} /> 낭독 듣기</>
            )}
          </button>
        </div>
      )}

      <div className="flex flex-col gap-3">
        <h3 className="text-sm font-bold text-ink mb-3 text-center">
          마음 새김 속도를 선택하세요
        </h3>
        <div data-v2-memory-speed className="grid grid-cols-3 gap-2 bg-soft p-1 rounded-xl">
          {[
            { label: "⚡ 빠르게", value: 3 },
            { label: "🚶 보통", value: 5 },
            { label: "🐢 천천히", value: 10 }
          ].map((opt) => (
            <button
              key={opt.value}
              aria-pressed={intervalSeconds === opt.value}
              onClick={() => setIntervalSeconds(opt.value)}
              className={`py-2 px-1 flex flex-col items-center justify-center gap-0.5 rounded-lg text-xs sm:text-sm font-bold transition-all duration-200 ${intervalSeconds === opt.value
                ? "bg-action text-on-action shadow-sm border border-action scale-[1.02]"
                : "text-muted hover:text-ink hover:bg-line border border-transparent"
                }`}
            >
              <span className="whitespace-nowrap">{opt.label}</span>
              <span className="text-[10px] sm:text-xs font-medium whitespace-nowrap">({opt.value}초)</span>
            </button>
          ))}
        </div>
      </div>

      <div data-v2-memory-intro-actions className="mt-2 flex flex-col gap-2 w-full">
        <button
          onClick={handleStartTraining}
          disabled={isBibleTextLoading}
          className="w-full py-4 bg-action hover:brightness-95 disabled:bg-action disabled:cursor-wait text-on-action font-bold text-lg rounded-2xl shadow-lg transition-transform hover:-translate-y-1 flex items-center justify-center gap-2"
        >
          <Rocket size={24} />
          {isBibleTextLoading ? '본문 준비 중...' : '마음 새김 시작하기'}
        </button>
        <button
          onClick={handleDirectChallenge}
          disabled={isBibleTextLoading}
          className="w-full py-3 bg-soft hover:bg-line disabled:opacity-60 disabled:cursor-wait text-action font-bold rounded-2xl transition-colors border border-line"
        >
          바로 도전하기
        </button>
      </div>
    </div>
  );
}

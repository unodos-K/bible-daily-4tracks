"use client";

import React, { useEffect, useLayoutEffect, useState, useRef } from 'react';
import { createPortal } from 'react-dom';
import { memoryDraftKey } from '@/lib/memoryDraft';
import { useTrainerDialog } from '@/hooks/useTrainerDialog';
import { X, Heart, Music, VolumeX, CircleAlert, LoaderCircle } from 'lucide-react';
import { saveVerseProgress, type OneVerse } from '@/lib/storage';
import { useMemoryTrainer } from '@/hooks/useMemoryTrainer';
import MemoryTrainerIntro from '@/components/memory/MemoryTrainerIntro';
import MemoryTrainerProgress, { TrainingControls } from '@/components/memory/MemoryTrainerProgress';
import MemoryTrainerContent from '@/components/memory/MemoryTrainerContent';
import MemoryTrainerResultModals from '@/components/memory/MemoryTrainerResultModals';
import { useTrainerMusic } from '@/hooks/useTrainerMusic';
import MusicSheet from '@/components/memory/MusicSheet';

// Web Speech API 타입 정의
declare global {
  interface Window {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    SpeechRecognition: any;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    webkitSpeechRecognition: any;
  }
}

interface MemoryTrainerModalProps {
  oneVerse: OneVerse;
  onClose: () => void;
  userId: string;
  dayIndex: number;
  onSaved: (saved: OneVerse) => void;
}

export default function MemoryTrainerModal({ oneVerse: selected, userId, dayIndex, onClose, onSaved }: MemoryTrainerModalProps) {
  // A background refresh must not retarget an answer to a different selection.
  const [oneVerse] = useState(selected);
  const [musicOpen, setMusicOpen] = useState(false);
  const musicButton = useRef<HTMLButtonElement>(null);
  const trainerState = useMemoryTrainer({
    musicOpen,
    oneVerse, onSaved, draftKey: memoryDraftKey(userId, dayIndex, oneVerse),
    save: method => saveVerseProgress(userId, dayIndex, oneVerse, { kind: 'memory', value: method }),
  });

  const { stepState, isTrainingFinished, practice, practiceDone, resume, resumeStep,
    isPlaying, testResult } = trainerState;
  const { isListening, isPlayingTTS, challengeMethod, manual } = trainerState;
  const music = useTrainerMusic(
    stepState === 'training' && !isTrainingFinished && (manual || isPlaying),
    isTrainingFinished && challengeMethod === 'writing' && !practiceDone && testResult === 'none',
    isListening || isPlayingTTS || challengeMethod === 'voice',
  );
  const closeMusic = () => setMusicOpen(false);
  const { dialog, title, body } = useTrainerDialog(testResult, musicOpen ? closeMusic : onClose);
  const wasOpen = useRef(false);
  useEffect(() => {
    if (!musicOpen && wasOpen.current) musicButton.current?.focus({ preventScroll: true });
    wasOpen.current = musicOpen;
  }, [musicOpen]);
  const musicStatus = music.state === 'playing' ? '재생 중' : music.state === 'loading' ? '준비 중'
    : music.state === 'error' ? '재생 실패' : music.enabled && music.prefs.volume ? '대기 중' : '무음';
  useLayoutEffect(() => {
    if (body.current) body.current.scrollTop = 0;
  }, [body, stepState, isTrainingFinished, practice, practiceDone]);

  if (typeof document === 'undefined') return null;
  return createPortal(
    <div ref={dialog} data-v2-memory role="dialog" aria-modal="true" aria-label="마음새김 트레이너"
      className="fixed inset-x-0 top-0 h-[100dvh] z-[999] flex items-center justify-center bg-black/60 backdrop-blur-sm animate-in fade-in md:p-4">
      <div ref={node => { if (node) node.inert = musicOpen || testResult !== 'none'; }}
        className="bg-surface rounded-none md:rounded-3xl shadow-2xl w-full h-full md:h-auto md:max-h-[85%] max-w-lg flex flex-col relative animate-in zoom-in-95 border-0 md:border border-line overflow-hidden">
        <header data-v2-memory-header className="shrink-0 flex justify-between items-center gap-3 border-b border-line bg-surface px-5 pb-3 pt-[calc(0.75rem+env(safe-area-inset-top))] backdrop-blur-md md:px-6 md:pt-5">
          <div className="flex min-w-0 items-center gap-2 text-action font-bold">
            <Heart size={20} className="shrink-0" />
            <h2 ref={title} tabIndex={-1} className="truncate text-base outline-none">마음새김 트레이너</h2>
          </div>
          <div className="flex items-center gap-1">
            <button
              ref={musicButton}
              type="button"
              disabled={isListening}
              onClick={() => {
                if (isPlayingTTS) trainerState.toggleTTS();
                setMusicOpen(true);
              }}
              className={`flex h-11 w-11 items-center justify-center rounded-full disabled:opacity-40 ${music.state === "playing" ? "bg-soft text-action" : "text-muted"}`}
              aria-haspopup="dialog"
              aria-expanded={musicOpen}
              aria-label={"배경음악 설정 · " + musicStatus}
              title={musicStatus}
            >
              {music.state === 'error' ? <CircleAlert size={19} className="text-danger" /> :
                music.state === 'loading' ? <LoaderCircle size={19} className="motion-safe:animate-spin" /> :
                music.enabled && music.prefs.volume ? <Music size={19} /> : <VolumeX size={19} />}
            </button>
            <button 
              type="button"
              onClick={onClose}
              className="flex h-11 w-11 items-center justify-center rounded-full bg-soft text-muted transition-colors hover:text-ink"
              aria-label="마음새김 트레이너 닫기"
            >
              <X size={18} />
            </button>
          </div>
        </header>

        {!musicOpen && (music.state === 'error' || music.needsResume) && (
          <button type="button" onClick={music.resume} className="min-h-11 shrink-0 bg-soft px-3 text-sm font-bold text-action">
            {music.needsResume ? '배경음악 이어 듣기' : '음악을 재생하지 못했어요 · 다시 시도'}
          </button>
        )}
        <main ref={body} data-v2-memory-body className="min-h-0 flex-1 overflow-y-auto overscroll-y-contain touch-pan-y px-5 py-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] md:px-6 md:py-6">
          {trainerState.draftError && <p role="alert" className="mb-3 text-sm text-danger">이 기기에 임시 저장할 수 없어요. 화면을 닫으면 연습 내용이 사라질 수 있어요.</p>}
          {resume && resumeStep ? (
            <section className="mx-auto flex max-w-sm flex-col gap-3 py-8 text-center text-ink">
              <p className="font-semibold text-action">{oneVerse.reference}</p>
              <h3 className="text-xl font-bold">이어서 연습할까요?</h3>
              <div className="my-3 rounded-2xl border border-line bg-soft p-5">
                <p className="font-bold">{resume.challenge
                  ? resume.practiceDone ? '전체 암송 도전 준비' : resume.practice.length ? '마디 연습'
                    : resume.assisted ? '힌트와 함께 연습' : resume.method === 'writing' ? '쓰기 도전' : '전체 암송'
                  : resumeStep.phase + '단계 · ' + resumeStep.phaseLabel}</p>
                <p className="mt-2 text-sm text-muted">{resume.writing && !resume.practiceDone
                  ? '작성하던 답안이 이 기기에 남아 있어요.' : '멈춘 곳부터 다시 시작할 수 있어요.'}</p>
              </div>
              <button type="button" className="min-h-12 rounded-xl bg-action font-bold text-on-action" onClick={trainerState.continueTraining}>이어서 연습하기</button>
              <button type="button" className="min-h-12 rounded-xl border border-line bg-surface font-semibold" onClick={trainerState.handleRestart}>처음부터 다시 하기</button>
            </section>
          ) : trainerState.isBibleTextLoading ? null : stepState === 'intro' ? (
            <MemoryTrainerIntro
              oneVerse={oneVerse}
              displayString={trainerState.displayString}
              ttsVoices={trainerState.ttsVoices}
              selectedVoiceIndex={trainerState.selectedVoiceIndex}
              setSelectedVoiceIndex={trainerState.setSelectedVoiceIndex}
              isPlayingTTS={trainerState.isPlayingTTS}
              toggleTTS={() => { music.silence(); trainerState.toggleTTS(); }}
              intervalSeconds={trainerState.intervalSeconds}
              selectPace={trainerState.selectPace}
              manual={trainerState.manual}
              durationSeconds={trainerState.durationSeconds}
              handleStartTraining={trainerState.handleStartTraining}
              handleDirectChallenge={trainerState.handleDirectChallenge}
              isBibleTextLoading={trainerState.isBibleTextLoading}
            />
          ) : (
            <div className="flex flex-col gap-0 animate-in fade-in zoom-in-95">
              {!practiceDone && <MemoryTrainerProgress trainer={trainerState} />}

              <MemoryTrainerContent trainer={{ ...trainerState, handleStartListening: () => {
                if (window.SpeechRecognition || window.webkitSpeechRecognition) music.silence();
                trainerState.handleStartListening();
              } }} oneVerse={oneVerse} onClose={() => { if (practiceDone) trainerState.endPractice(); onClose(); }} />
            </div>
          )}

          {trainerState.isBibleTextLoading && (
            <p className="mt-3 text-center text-xs font-medium text-muted" aria-live="polite">
              성경 본문을 불러오는 중입니다...
            </p>
          )}
          {trainerState.bibleTextLoadError && (
            <p className="mt-3 text-center text-xs font-medium text-gold" role="status">
              저장된 One Verse 본문으로 훈련을 계속합니다.
            </p>
          )}
        </main>
        {stepState === 'training' && !isTrainingFinished && <TrainingControls trainer={{ ...trainerState, togglePlayback: () => {
          if (!isPlaying) music.resume();
          trainerState.togglePlayback();
        } }} />}
      </div>

      {musicOpen && <MusicSheet music={music} close={closeMusic} />}
      <MemoryTrainerResultModals
        testResult={trainerState.testResult}
        handleComplete={onClose}
        retrySave={trainerState.retrySave}
      />
    </div>, document.body
  );
}

import { useState, useEffect, useMemo, useRef } from 'react';
import { discardMemoryDraft, readMemoryDraft, writeMemoryDraft } from '@/lib/memoryDraft';
import { gradeVoiceCandidates, voiceLimit } from '@/lib/voiceAnswer';
import confetti from 'canvas-confetti';
import { gradeMemoryAnswer, normalizeMemoryAnswer, type MemoryGrade } from '@/lib/utils';
import type { MemoryMethod, OneVerse } from '@/lib/storage';
import { loadChunkedBibleText } from '@/lib/chunkedBibleText';

export interface TrainerStep {
  phase: 1 | 2 | 3 | 4 | 5;
  phaseLabel: string;
  hiddenIndices: number[];
}

export type TrainerResult = 'none' | 'success' | 'saving' | 'save-error' | 'changed' | 'auth-error';

export function useMemoryTrainer({ oneVerse, draftKey, save, onSaved, musicOpen }: {
  musicOpen: boolean;
  draftKey: string;
  oneVerse: OneVerse;
  save: (method: MemoryMethod) => Promise<OneVerse>;
  onSaved: (saved: OneVerse) => void;
}) {
  const [freshRawText, setFreshRawText] = useState<string | null>(null);
  const [isBibleTextLoading, setIsBibleTextLoading] = useState(true);
  const [bibleTextLoadError, setBibleTextLoadError] = useState(false);

  useEffect(() => {
    let isActive = true;
    setFreshRawText(null);
    setIsBibleTextLoading(true);
    setBibleTextLoadError(false);

    loadChunkedBibleText()
      .then((bibleTexts) => {
        if (!isActive) return;
        setFreshRawText(
          bibleTexts[oneVerse.book]?.[oneVerse.chapter.toString()]?.[oneVerse.verse.toString()] ?? null,
        );
      })
      .catch((error: unknown) => {
        console.error('Failed to load chunked Bible text:', error);
        if (isActive) setBibleTextLoadError(true);
      })
      .finally(() => {
        if (isActive) setIsBibleTextLoading(false);
      });

    return () => {
      isActive = false;
    };
  }, [oneVerse.book, oneVerse.chapter, oneVerse.verse]);
  
  const textToUse = freshRawText || oneVerse.rawText || oneVerse.displayText || "";
  const displayString = textToUse.replace(/\s*\/\s*/g, ' ').trim();

  const pieces = textToUse.includes('/')
    ? textToUse.split(/\s*\/\s*/).map(c => c.replace(/\//g, '').trim()).filter(Boolean)
    : (oneVerse.chunks && oneVerse.chunks.length > 0 ? oneVerse.chunks : textToUse.split(' ').filter(Boolean));

  // A stale offline chunk list must never become an alternative answer key.
  const chunks = pieces.join(' ').trim() === displayString ? pieces : [displayString];
  const K = chunks.length;

  const [stepState, setStepState] = useState<'intro' | 'training'>('intro');
  const [isPlaying, setIsPlaying] = useState(true);
  const [manual, setManual] = useState(false);
  const [intervalSeconds, setIntervalSeconds] = useState<number>(5);
  const [stepIndex, setStepIndex] = useState(0);
  const [elapsed, setElapsed] = useState(0); 
  const saving = useRef(false);
  const mounted = useRef(false);
  const animation = useRef<number | null>(null);

  const [isListening, setIsListening] = useState(false);
  const [testResult, setTestResult] = useState<TrainerResult>('none');
  const [speechResult, setSpeechResult] = useState('');
  const [showAnswer, setRevealed] = useState(false);
  const [challengeMethod, setChallengeMethod] = useState<'voice' | 'writing' | null>(null);
  const [writingAnswer, setWritingAnswer] = useState('');
  const [feedback, setFeedback] = useState<MemoryGrade | null>(null);
  const [misses, setMisses] = useState(0);
  const [practice, setPractice] = useState<number[]>([]);
  const [hintVisible, setHintVisible] = useState(false);
  const [assisted, setAssisted] = useState(false);
  const [practiceDone, setPracticeDone] = useState(false);
  const [voiceError, setVoiceError] = useState('');
  const target = practice.length ? practice.map(index => chunks[index]) : chunks;
  
  const [ttsVoices, setTtsVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedVoiceIndex, setSelectedVoiceIndex] = useState<number>(0);
  const [isPlayingTTS, setIsPlayingTTS] = useState(false);
  
  interface SpeechRecognitionInstance {
    start: () => void;
    stop: () => void;
    abort: () => void;
    onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
    onerror: ((event: { error: string }) => void) | null;
    onend: (() => void) | null;
  }
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  useEffect(() => {
    if (!window.speechSynthesis) return;
    const loadVoices = () => {
      const allVoices = window.speechSynthesis.getVoices();
      const koVoices = allVoices.filter(v => v.lang.includes('ko'));
      setTtsVoices(koVoices);
    };

    loadVoices();
    window.speechSynthesis.onvoiceschanged = loadVoices;

    return () => {
      window.speechSynthesis.onvoiceschanged = null;
      window.speechSynthesis?.cancel();
    };
  }, []);

  const toggleTTS = () => {
    if (isPlayingTTS) {
      window.speechSynthesis?.cancel();
      setIsPlayingTTS(false);
    } else {
      if (ttsVoices.length > 0) {
        const utterance = new SpeechSynthesisUtterance(displayString);
        utterance.voice = ttsVoices[selectedVoiceIndex];
        utterance.lang = 'ko-KR';
        utterance.onend = () => setIsPlayingTTS(false);
        utterance.onerror = () => setIsPlayingTTS(false);
        window.speechSynthesis.speak(utterance);
        setIsPlayingTTS(true);
      }
    }
  };

  const steps: TrainerStep[] = useMemo(() => {
    const seq: TrainerStep[] = [];
    if (K === 0) return [{ phase: 5, phaseLabel: "빈 구절입니다", hiddenIndices: [] }];
    
    for (let i = 0; i < K; i++) {
      seq.push({ phase: 1, phaseLabel: "한 마디씩 새기기", hiddenIndices: [i] });
    }
    
    if (K >= 2) {
      for (let i = 0; i < K - 1; i++) {
        seq.push({ phase: 2, phaseLabel: "두 마디씩 새기기", hiddenIndices: [i, i + 1] });
      }
    } else {
      seq.push({ phase: 2, phaseLabel: "두 마디씩 새기기", hiddenIndices: [0] });
    }
    
    const oddIndices = Array.from({ length: K }, (_, k) => k).filter(k => k % 2 === 1);
    const evenIndices = Array.from({ length: K }, (_, k) => k).filter(k => k % 2 === 0);
    
    seq.push({ phase: 3, phaseLabel: "번갈아가며 새기기", hiddenIndices: oddIndices });
    seq.push({ phase: 3, phaseLabel: "번갈아가며 새기기", hiddenIndices: evenIndices });
    seq.push({ phase: 3, phaseLabel: "번갈아가며 새기기", hiddenIndices: oddIndices });
    seq.push({ phase: 3, phaseLabel: "번갈아가며 새기기", hiddenIndices: evenIndices });
    
    const mid = Math.floor(K / 2);
    const firstHalf = Array.from({ length: mid }, (_, k) => k);
    const secondHalf = Array.from({ length: K - mid }, (_, k) => mid + k);
    
    seq.push({ phase: 4, phaseLabel: "절반씩 새기기", hiddenIndices: secondHalf }); 
    seq.push({ phase: 4, phaseLabel: "절반씩 새기기", hiddenIndices: firstHalf });  
    seq.push({ phase: 4, phaseLabel: "절반씩 새기기", hiddenIndices: secondHalf }); 
    seq.push({ phase: 4, phaseLabel: "절반씩 새기기", hiddenIndices: firstHalf });  
    
    const all = Array.from({ length: K }, (_, k) => k);
    seq.push({ phase: 5, phaseLabel: "온전히 새기기", hiddenIndices: [] }); 
    seq.push({ phase: 5, phaseLabel: "온전히 새기기", hiddenIndices: all }); 
    seq.push({ phase: 5, phaseLabel: "온전히 새기기", hiddenIndices: [] }); 
    seq.push({ phase: 5, phaseLabel: "온전히 새기기", hiddenIndices: all }); 
    seq.push({ phase: 5, phaseLabel: "온전히 새기기", hiddenIndices: [] }); 

    return seq;
  }, [K]);

  const currentStep = steps[stepIndex] || steps[steps.length - 1];
  const isLastStep = stepIndex >= steps.length - 1;
  const isTrainingFinished = isLastStep && elapsed >= intervalSeconds * 1000;
  
  const currentPhaseStepsCount = steps.filter(s => s.phase === currentStep.phase).length;
  const currentSegmentIndex = stepIndex - steps.findIndex(s => s.phase === currentStep.phase);
  
  const currentSegmentFraction = Math.min(1, (elapsed / (intervalSeconds * 1000)));
  const timeLeftDisplay = Math.ceil(Math.max(0, intervalSeconds - (elapsed / 1000))).toString();

  const [pending, setPending] = useState(() => readMemoryDraft(draftKey));
  const [draftError, setDraftError] = useState(false);
  const chunkList = JSON.stringify(chunks);
  const base = oneVerse.memorizedAt ?? null;
  const resume = pending && !isBibleTextLoading && pending.base === base &&
    pending.chunks === chunkList && pending.step < steps.length &&
    pending.practice.every(i => i < K) ? pending : null;

  // Checkpoint once per second and on every edit, never on each animation tick.
  const checkpoint = Math.floor(elapsed / 1000) * 1000;
  useEffect(() => {
    if (stepState !== 'training' || testResult !== 'none') return;
    const ok = writeMemoryDraft(draftKey, {
      chunks: chunkList, base, step: stepIndex, seconds: intervalSeconds, manual,
      elapsed: checkpoint, challenge: isTrainingFinished,
      writing: writingAnswer, method: challengeMethod, practice, assisted,
      revealed: showAnswer, practiceDone, misses,
    });
    setDraftError(!ok);
  }, [stepState, testResult, draftKey, chunkList, base, stepIndex, intervalSeconds,
    checkpoint, manual, isTrainingFinished, writingAnswer, challengeMethod, practice, assisted,
    showAnswer, practiceDone, misses]);

  function continueTraining() {
    if (!resume) return;
    setPending(null);
    setStepState('training');
    setStepIndex(resume.step);
    setIntervalSeconds(resume.seconds);
    setElapsed(resume.challenge ? resume.seconds * 1000 : resume.elapsed);
    setManual(!!resume.manual);
    setIsPlaying(!resume.challenge && !resume.manual);
    setPractice(resume.practice);
    setAssisted(resume.assisted || resume.revealed);
    setRevealed(resume.revealed);
    setPracticeDone(resume.practiceDone);
    setMisses(resume.misses);
    setWritingAnswer(resume.writing);
    // A microphone always requires a fresh user gesture.
    setChallengeMethod(resume.writing || resume.method === 'writing' ? 'writing' : null);
  }

  useEffect(() => {
    function pause() {
      setIsPlaying(false);
      cancelRecognition();
      setIsListening(false);
      window.speechSynthesis?.cancel();
      setIsPlayingTTS(false);
      if (animation.current !== null) cancelAnimationFrame(animation.current);
    }
    function onVisibility() { if (document.hidden) pause(); }
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', pause);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', pause);
    };
  }, []);

  useEffect(() => {
    if (musicOpen || stepState !== 'training' || isTrainingFinished || !isPlaying) return;

    let lastTime = Date.now();
    const timer = setInterval(() => {
      const now = Date.now();
      const delta = now - lastTime;
      lastTime = now;
      
      if (!document.hidden) setElapsed(prev => Math.min(intervalSeconds * 1000, prev + Math.min(delta, 250)));
    }, 20); 

    return () => clearInterval(timer);
  }, [stepState, isTrainingFinished, isPlaying, intervalSeconds, musicOpen]);

  useEffect(() => {
    if (elapsed >= intervalSeconds * 1000 && stepState === 'training') {
      if (!isLastStep) {
        setStepIndex((curr) => Math.min(curr + 1, steps.length - 1));
        setElapsed(0);
      }
    }
  }, [elapsed, intervalSeconds, stepState, isLastStep, steps.length]);

  function cancelRecognition() {
    const rec = recognitionRef.current;
    recognitionRef.current = null;
    rec?.abort();
  }

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      cancelRecognition();
      if (animation.current !== null) cancelAnimationFrame(animation.current);
    };
  }, []);

  // Persist on grading. Neither closing the result nor drawing a frame commits data.
  async function persist(method: MemoryMethod) {
    if (saving.current || !mounted.current) return;
    saving.current = true;
    setTestResult('saving');
    let saved: OneVerse;
    try {
      saved = await save(method);
    } catch (error) {
      if (!mounted.current) return;
      saving.current = false;
      const reason = error instanceof Error ? error.message : '';
      if (reason === 'STALE_SELECTION' || reason === 'AUTH_REQUIRED') discardMemoryDraft(draftKey);
      setTestResult(reason === 'STALE_SELECTION' ? 'changed'
        : reason === 'AUTH_REQUIRED' ? 'auth-error' : 'save-error');
      return;
    }
    discardMemoryDraft(draftKey);
    if (!mounted.current) return;
    setTestResult('success');
    onSaved(saved);
    if (!document.hidden) triggerConfetti();
  }

  function resetChallenge(indices: number[] = []) {
    cancelRecognition();
    setIsListening(false);
    setPractice(indices);
    setPracticeDone(false);
    setFeedback(null);
    setMisses(0);
    setHintVisible(false);
    setAssisted(false);
    setRevealed(indices.length > 0);
    setVoiceError('');
    setSpeechResult('');
    setWritingAnswer('');
    setChallengeMethod(null);
  }

  function setShowAnswer(show: boolean) {
    cancelRecognition();
    setIsListening(false);
    setRevealed(show);
    // Hiding a revealed answer does not retroactively make this an unaided attempt.
    if (show) setAssisted(true);
  }

  function grade(method: MemoryMethod, result: MemoryGrade) {
    if (saving.current || practiceDone) return;
    if (!result.correct) {
      setMisses(n => n + 1);
      setFeedback(result);
      return;
    }
    setFeedback(null);
    if (practice.length || assisted || showAnswer) {
      setPracticeDone(true);
      setRevealed(false);
      return;
    }
    void persist(method);
  }

  const handleStartListening = () => {
    if (saving.current || recognitionRef.current) return;
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setVoiceError('이 기기에서는 음성을 인식할 수 없어요. 쓰기로 도전해 주세요.');
      setChallengeMethod('writing');
      return;
    }
    setVoiceError('');
    setSpeechResult('');
    setFeedback(null);
    setChallengeMethod('voice');
    setIsListening(true);
    try {
      const recognition = new SpeechRecognition();
      recognition.lang = 'ko-KR';
      recognition.continuous = false;
      recognition.interimResults = false;
      // Some engines always return a single transcript.
      try { recognition.maxAlternatives = voiceLimit; } catch { /* optional */ }
      const rec: SpeechRecognitionInstance = recognition;
      recognitionRef.current = rec;
      const finish = () => {
        if (recognitionRef.current !== rec) return false;
        recognitionRef.current = null;
        setIsListening(false);
        return true;
      };
      rec.onresult = event => {
        if (!finish()) return;
        const results = Array.from(event.results);
        const candidates = results.length === 1
          ? Array.from(results[0], choice => choice.transcript)
          : [results.map(segment => segment[0]?.transcript ?? '').join(' ')];
        const { transcript, result } = gradeVoiceCandidates(target, candidates);
        if (!normalizeMemoryAnswer(transcript)) {
          setVoiceError('목소리가 들리지 않았어요. 다시 말하거나 쓰기로 도전해 주세요.');
          return;
        }
        setSpeechResult(transcript);
        grade('voice', result);
      };
      rec.onerror = ({ error }) => {
        if (!finish()) return;
        if (['not-allowed', 'service-not-allowed', 'audio-capture', 'language-not-supported'].includes(error)) {
          setChallengeMethod('writing');
          setVoiceError('마이크를 사용할 수 없어 쓰기 도전으로 전환했어요.');
          return;
        }
        setVoiceError(error === 'no-speech' ? '목소리가 들리지 않았어요. 다시 말해 주세요.'
          : '음성을 인식하지 못했어요. 다시 말하거나 쓰기로 도전해 주세요.');
      };
      rec.onend = () => {
        if (finish()) setVoiceError('인식된 말씀이 없어요. 다시 말해 주세요.');
      };
      rec.start();
    } catch {
      recognitionRef.current = null;
      setIsListening(false);
      setChallengeMethod('writing');
      setVoiceError('마이크를 시작할 수 없어요. 쓰기로 도전해 주세요.');
    }
  };

  const handleStartWritingChallenge = () => {
    cancelRecognition();
    setIsListening(false);
    setVoiceError('');
    setChallengeMethod('writing');
    setFeedback(null);
  };

  const handleCheckWritingAnswer = () => {
    if (normalizeMemoryAnswer(writingAnswer)) grade('writing', gradeMemoryAnswer(target, writingAnswer));
  };

  const handleStopListening = () => {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
    }
    setIsListening(false);
  };

  const handleStartTraining = () => {
    window.speechSynthesis?.cancel();
    setIsPlayingTTS(false);
    setStepIndex(0);
    setElapsed(0);
    setStepState('training');
    setIsPlaying(!manual);
  };

  const handleDirectChallenge = () => {
    resetChallenge();
    window.speechSynthesis?.cancel();
    setIsPlayingTTS(false);
    setStepState('training');
    setStepIndex(steps.length - 1);
    setElapsed(intervalSeconds * 1000);
    setIsPlaying(false);
  };

  function canDiscardAnswer() {
    return !(resume?.writing || writingAnswer) || practiceDone ||
      window.confirm('작성 중인 답안을 지우고 새로 시작할까요?');
  }

  const handleRestart = () => {
    if (!canDiscardAnswer()) return;
    discardMemoryDraft(draftKey);
    setPending(null);
    setDraftError(false);
    resetChallenge();
    window.speechSynthesis?.cancel();
    setIsPlayingTTS(false);
    setStepState('intro');
    setStepIndex(0);
    setElapsed(0);
    setIsPlaying(true);
    setTestResult('none');
  };

  const jumpToPhase = (targetPhase: number) => {
    if (!canDiscardAnswer()) return;
    resetChallenge();
    const index = steps.findIndex(s => s.phase === targetPhase);
    if (index !== -1) {
      setStepIndex(index);
      setElapsed(0);
      setIsPlaying(!manual && (isTrainingFinished || isPlaying));
    }
  };

  function moveSegment(direction: -1 | 1) {
    if (isTrainingFinished) return;
    if (direction === 1 && isLastStep) {
      handleDirectChallenge();
      return;
    }
    setStepIndex(index => Math.max(0, Math.min(steps.length - 1, index + direction)));
    setElapsed(0);
  }

  function togglePlayback() {
    setManual(false);
    setIsPlaying(!isPlaying);
  }

  const triggerConfetti = () => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const duration = 2000;
    const end = Date.now() + duration;
    const frame = () => {
      confetti({
        particleCount: 7,
        angle: 60,
        spread: 55,
        origin: { x: 0 },
        colors: ['#f59e0b', '#3b82f6', '#10b981'],
        zIndex: 9999
      });
      confetti({
        particleCount: 7,
        angle: 120,
        spread: 55,
        origin: { x: 1 },
        colors: ['#f59e0b', '#3b82f6', '#10b981'],
        zIndex: 9999
      });
      if (Date.now() < end) {
        animation.current = requestAnimationFrame(frame);
      }
    };
    frame();
  };

  const retrySave = () => {
    if (testResult === 'save-error' && challengeMethod) void persist(challengeMethod);
  };

  return {
    resume,
    resumeStep: resume ? steps[resume.step] : null,
    continueTraining,
    draftError,
    endPractice: () => discardMemoryDraft(draftKey),
    displayString,
    chunks,
    isBibleTextLoading,
    bibleTextLoadError,
    stepState,
    isPlaying,
    togglePlayback,
    manual,
    stepIndex,
    isLastStep,
    moveSegment,
    durationSeconds: steps.length * intervalSeconds,
    intervalSeconds,
    selectPace: (seconds: number) => {
      setManual(seconds === 0);
      if (seconds) setIntervalSeconds(seconds);
    },
    isListening,
    testResult,
    speechResult,
    challengeMethod,
    writingAnswer,
    editAnswer: (value: string) => {
      setWritingAnswer(value);
      setFeedback(null);
    },
    target,
    feedback,
    misses,
    practice,
    practiceDone,
    assisted,
    voiceError,
    startPractice: () => {
      if (feedback?.canPractice && !practice.length) resetChallenge(feedback.different);
    },
    hintVisible,
    showHint: () => { setHintVisible(true); setAssisted(true); },
    showAnswer,
    setShowAnswer,
    ttsVoices,
    selectedVoiceIndex,
    setSelectedVoiceIndex,
    isPlayingTTS,
    toggleTTS,
    currentStep,
    isTrainingFinished,
    currentPhaseStepsCount,
    currentSegmentIndex,
    currentSegmentFraction,
    timeLeftDisplay,
    handleStartListening,
    handleStartWritingChallenge,
    handleCheckWritingAnswer,
    handleStopListening,
    handleStartTraining,
    handleDirectChallenge,
    handleRestart,
    jumpToPhase,
    retrySave
  };
}

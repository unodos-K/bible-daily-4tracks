import { useState, useEffect, useMemo, useRef } from 'react';
import confetti from 'canvas-confetti';
import { calculateSimilarity, normalizeMemoryAnswer } from '@/lib/utils';
import type { MemoryMethod, OneVerse } from '@/lib/storage';
import { loadChunkedBibleText } from '@/lib/chunkedBibleText';

export interface TrainerStep {
  phase: 1 | 2 | 3 | 4 | 5;
  phaseLabel: string;
  hiddenIndices: number[];
}

export type TrainerResult = 'none' | 'success' | 'fail' | 'saving' | 'save-error' | 'changed' | 'auth-error';

export function useMemoryTrainer({ oneVerse, save, onSaved }: {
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

  const chunks = textToUse.includes('/')
    ? textToUse.split(/\s*\/\s*/).map(c => c.replace(/\//g, '').trim()).filter(Boolean)
    : (oneVerse.chunks && oneVerse.chunks.length > 0 ? oneVerse.chunks : textToUse.split(' ').filter(Boolean));

  const K = chunks.length;

  const [stepState, setStepState] = useState<'intro' | 'training'>('intro');
  const [isPlaying, setIsPlaying] = useState(true);
  const [intervalSeconds, setIntervalSeconds] = useState<number>(5);
  const [stepIndex, setStepIndex] = useState(0);
  const [elapsed, setElapsed] = useState(0); 
  const saving = useRef(false);
  const mounted = useRef(false);
  const animation = useRef<number | null>(null);

  const [isListening, setIsListening] = useState(false);
  const [testResult, setTestResult] = useState<TrainerResult>('none');
  const [speechResult, setSpeechResult] = useState('');
  const [showAnswer, setShowAnswer] = useState(false);
  const [challengeMethod, setChallengeMethod] = useState<'voice' | 'writing' | null>(null);
  const [writingAnswer, setWritingAnswer] = useState('');
  const [writingError, setWritingError] = useState<string | null>(null);
  
  const [ttsVoices, setTtsVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedVoiceIndex, setSelectedVoiceIndex] = useState<number>(0);
  const [isPlayingTTS, setIsPlayingTTS] = useState(false);
  
  interface SpeechRecognitionInstance {
    start: () => void;
    stop: () => void;
    abort: () => void;
    onresult: ((event: { results: { transcript: string }[][] }) => void) | null;
    onerror: ((event: { error: string }) => void) | null;
    onend: (() => void) | null;
  }
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  useEffect(() => {
    const loadVoices = () => {
      const allVoices = window.speechSynthesis.getVoices();
      const koVoices = allVoices.filter(v => v.lang.includes('ko'));
      setTtsVoices(koVoices);
    };

    loadVoices();
    window.speechSynthesis.onvoiceschanged = loadVoices;

    return () => {
      window.speechSynthesis.cancel();
    };
  }, []);

  const toggleTTS = () => {
    if (isPlayingTTS) {
      window.speechSynthesis.cancel();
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

  useEffect(() => {
    if (stepState !== 'training' || isTrainingFinished || !isPlaying) return;

    let lastTime = Date.now();
    const timer = setInterval(() => {
      const now = Date.now();
      const delta = now - lastTime;
      lastTime = now;
      
      setElapsed((prev) => prev + delta);
    }, 20); 

    return () => clearInterval(timer);
  }, [stepState, isTrainingFinished, isPlaying]);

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
      setTestResult(reason === 'STALE_SELECTION' ? 'changed'
        : reason === 'AUTH_REQUIRED' ? 'auth-error' : 'save-error');
      return;
    }
    if (!mounted.current) return;
    setTestResult('success');
    onSaved(saved);
    triggerConfetti();
  }

  const handleStartListening = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      alert("현재 브라우저에서는 음성 인식을 지원하지 않습니다. '쓰기 도전'을 이용해 주세요.");
      return;
    }
    if (saving.current || recognitionRef.current) return;
    setTestResult('none');
    setSpeechResult('');
    setChallengeMethod('voice');
    setWritingError(null);
    setIsListening(true);
    const recognition = new SpeechRecognition();
    recognition.lang = 'ko-KR';
    recognition.continuous = false;
    recognition.interimResults = false;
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
      const transcript = event.results[0][0].transcript;
      setSpeechResult(transcript);
      if (calculateSimilarity(displayString, transcript) >= 0.8) void persist('voice');
      else setTestResult('fail');
    };
    rec.onerror = () => {
      if (finish()) alert("마이크를 사용할 수 없습니다. 권한을 확인해주세요.");
    };
    rec.onend = finish;
    try { rec.start(); } catch { rec.onerror({ error: 'start' }); }
  };

  const handleStartWritingChallenge = () => {
    // stop() may still produce a final transcript after the user switches to writing.
    cancelRecognition();
    setIsListening(false);
    setTestResult('none');
    setChallengeMethod('writing');
    setWritingError(null);
  };

  const handleCheckWritingAnswer = () => {
    if (normalizeMemoryAnswer(writingAnswer) === normalizeMemoryAnswer(displayString)) {
      setWritingError(null);
      void persist('writing');
      return;
    }

    setWritingError('원문과 다른 부분이 있어요. 입력 내용을 고쳐 다시 채점해 주세요.');
  };

  const handleStopListening = () => {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
    }
    setIsListening(false);
  };

  const handleStartTraining = () => {
    window.speechSynthesis.cancel();
    setIsPlayingTTS(false);
    setStepIndex(0);
    setElapsed(0);
    setStepState('training');
    setIsPlaying(true);
  };

  const handleDirectChallenge = () => {
    cancelRecognition();
    setIsListening(false);
    window.speechSynthesis.cancel();
    setIsPlayingTTS(false);
    setStepState('training');
    setStepIndex(steps.length - 1);
    setElapsed(intervalSeconds * 1000);
    setIsPlaying(false);
    setChallengeMethod(null);
    setWritingError(null);
  };

  const handleRestart = () => {
    window.speechSynthesis.cancel();
    setIsPlayingTTS(false);
    setStepState('intro');
    setStepIndex(0);
    setElapsed(0);
    setIsPlaying(true);
    cancelRecognition();
    setIsListening(false);
    setTestResult('none');
    setSpeechResult('');
    setShowAnswer(false);
    setChallengeMethod(null);
    setWritingAnswer('');
    setWritingError(null);
  };

  const jumpToPhase = (targetPhase: number) => {
    cancelRecognition();
    setIsListening(false);
    const index = steps.findIndex(s => s.phase === targetPhase);
    if (index !== -1) {
      setStepIndex(index);
      setElapsed(0);
      setIsPlaying(true);
    }
  };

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
    displayString,
    chunks,
    isBibleTextLoading,
    bibleTextLoadError,
    stepState,
    isPlaying,
    setIsPlaying,
    intervalSeconds,
    setIntervalSeconds,
    isListening,
    testResult,
    speechResult,
    challengeMethod,
    writingAnswer,
    setWritingAnswer,
    writingError,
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

import { gradeVoiceCandidates, voiceLimit } from './voiceAnswer';
import { normalizeMemoryAnswer } from './utils';

type Segment = ArrayLike<{ transcript: string }> & { isFinal?: boolean };
interface Recognizer {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((event: { results: ArrayLike<Segment> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
}

export type VoicePhase = 'idle' | 'listening' | 'paused' | 'finishing';
type Callbacks = {
  update: (phase: VoicePhase, transcript: string) => void;
  submit: (answer: ReturnType<typeof gradeVoiceCandidates>) => void;
  fail: (message: string, useWriting: boolean) => void;
};

// A browser recognition session can end between phrases of a single attempt.
export function createVoiceAttempt(Recognition: new () => Recognizer, target: string[], ui: Callbacks) {
  let active: Recognizer | null = null;
  let closed = false;
  let finishing = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let confirmed = '';
  let candidates: string[] = [];

  function detach() {
    clearTimeout(timer);
    const previous = active;
    active = null;
    try { previous?.abort(); } catch { /* already ended */ }
  }

  function cancel() {
    closed = true;
    detach();
  }

  function fail(message: string, writing = false) {
    cancel();
    ui.fail(message, writing);
  }

  function submit(answer = gradeVoiceCandidates(target, candidates)) {
    if (closed) return;
    if (!answer.transcript) return fail('목소리가 들리지 않았어요. 다시 말해 주세요.');
    cancel();
    ui.submit(answer);
  }

  function pause() {
    detach();
    if (confirmed) ui.update('paused', confirmed);
    else fail('목소리가 들리지 않았어요. 다시 말해 주세요.');
  }

  function armIdleTimer() {
    clearTimeout(timer);
    // Release a forgotten microphone without turning silence into a wrong answer.
    timer = setTimeout(pause, 30_000);
  }

  function listen() {
    if (closed || active || finishing || document.hidden) return;
    const prefix = confirmed;
    ui.update('listening', prefix);
    try {
      const rec = new Recognition();
      active = rec;
      rec.lang = 'ko-KR';
      rec.continuous = true;
      rec.interimResults = true;
      try { rec.maxAlternatives = voiceLimit; } catch { /* optional */ }
      rec.onresult = ({ results }) => {
        if (active !== rec || document.hidden) return;
        // Results are cumulative for this recognizer. Rebuild rather than append
        // repeated events, and never grade a provisional hypothesis.
        const segments = Array.from(results);
        const finals = segments.filter(s => s.isFinal !== false);
        const pending = segments.filter(s => s.isFinal === false);
        const join = (items: Segment[]) => items.map(s => s[0]?.transcript.trim()).filter(Boolean).join(' ');
        const text = join(finals);
        if (normalizeMemoryAnswer(text)) {
          confirmed = [prefix, text].filter(Boolean).join(' ');
          candidates = !prefix && finals.length === 1
            ? Array.from(finals[0], choice => choice.transcript)
            : [confirmed];
        }
        if (!finishing) {
          armIdleTimer();
          ui.update('listening', [confirmed, join(pending)].filter(Boolean).join(' '));
        }
        if (!pending.length && confirmed) {
          const answer = gradeVoiceCandidates(target, candidates);
          if (answer.result.correct) submit(answer);
        }
      };
      rec.onerror = ({ error }) => {
        if (active !== rec) return;
        if (['not-allowed', 'service-not-allowed', 'audio-capture', 'language-not-supported'].includes(error)) {
          fail('마이크를 사용할 수 없어 쓰기 도전으로 전환했어요.', true);
        } else if (finishing && error === 'no-speech') {
          submit();
        } else if (confirmed || error === 'no-speech') {
          finishing = false;
          pause();
        } else {
          fail('음성을 인식하지 못했어요. 다시 말하거나 쓰기로 도전해 주세요.');
        }
      };
      rec.onend = () => {
        if (active !== rec) return;
        active = null;
        if (document.hidden) return pause();
        if (finishing) return submit();
        // Some mobile engines end even with continuous=true. Only reconnect
        // after new speech, never loop on silent sessions or denied access.
        if (confirmed !== prefix) listen();
        else pause();
      };
      armIdleTimer();
      rec.start();
    } catch {
      if (confirmed) pause();
      else fail('마이크를 시작할 수 없어요. 쓰기로 도전해 주세요.', true);
    }
  }

  function finish() {
    if (closed || finishing) return;
    if (!active) return submit();
    finishing = true;
    ui.update('finishing', confirmed);
    clearTimeout(timer);
    // stop() may deliver one last final segment before onend.
    timer = setTimeout(() => submit(), 3000);
    try { active.stop(); } catch { submit(); }
  }

  return { listen, finish, cancel };
}

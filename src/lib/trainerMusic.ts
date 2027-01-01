import type { UIVersion } from "@/contexts/UIVersionContext";

// Screen style owns the soundtrack. Light/dark mode never selects a track.
export const themeMusic = {
  classic: { theme: "고요한 숲", label: "숲길을 따라", src: "/audio/trail.mp3" },
  new: { theme: "따스한 서재", label: "은혜의 단비", src: "/audio/study.mp3" },
  dawn: { theme: "새벽 바다", label: "바다 끝에서도", src: "/audio/dawn-sea.mp3" },
} as const satisfies Record<UIVersion, { theme: string; label: string; src: string }>;

export type MusicState = "idle" | "loading" | "playing" | "error";
export type Preferences = { volume: number; writing: boolean };
const key = "oneverse:trainer-audio:v1";

export function readPreferences(): Preferences {
  try {
    const saved = JSON.parse(window.localStorage.getItem(key) || "null");
    return {
      volume: Number.isInteger(saved?.volume) && saved.volume >= 0 && saved.volume <= 100 ? saved.volume : 20,
      writing: saved?.writing === true,
    };
  } catch { return { volume: 20, writing: false }; }
}

export function savePreferences(prefs: Preferences) {
  try { window.localStorage.setItem(key, JSON.stringify(prefs)); return true; }
  catch { return false; }
}

// One streaming media element per trainer. GainNode lets mobile browsers apply
// fades even where the system owns the media element's volume slider.
export function createMusicPlayer(src: string, report: (state: MusicState) => void) {
  let media: HTMLAudioElement | undefined;
  let context: AudioContext | undefined;
  let gain: GainNode | undefined;
  let generation = 0;
  let fadeTimer: ReturnType<typeof setTimeout> | undefined;
  let loadTimer: ReturnType<typeof setTimeout> | undefined;
  let volume = 0.2;
  let active = false;

  function ramp(to: number, ms: number) {
    clearTimeout(fadeTimer);
    if (context && gain) {
      const param = gain.gain;
      const now = context.currentTime;
      param.cancelScheduledValues(now);
      param.setValueAtTime(param.value, now);
      if (ms) param.linearRampToValueAtTime(to, now + ms / 1000);
      else param.setValueAtTime(to, now);
    } else if (media) {
      // Fallback for engines without a Web Audio graph.
      const start = media.volume;
      const began = Date.now();
      const tick = () => {
        if (!media) return;
        const fraction = ms ? Math.min(1, (Date.now() - began) / ms) : 1;
        media.volume = start + (to - start) * fraction;
        if (fraction < 1) fadeTimer = setTimeout(tick, 24);
      };
      tick();
    }
  }

  function init() {
    if (media) return media;
    const audio = new Audio();
    audio.loop = true;
    audio.preload = "none";
    audio.src = src;
    if (window.AudioContext) {
      try {
        context = new window.AudioContext();
        gain = context.createGain();
        gain.gain.value = 0;
        gain.connect(context.destination);
        context.createMediaElementSource(audio).connect(gain);
      } catch {
        void context?.close().catch(() => {});
        context = undefined;
        gain = undefined;
      }
    }
    media = audio;
    ramp(0, 0);
    return audio;
  }

  let pauseTimer: ReturnType<typeof setTimeout> | undefined;
  function stop(immediate = false) {
    generation++;
    clearTimeout(loadTimer);
    clearTimeout(pauseTimer);
    active = false;
    if (!media) return;
    media.onplaying = media.onwaiting = media.onerror = media.onpause = null;
    const delay = immediate || media.paused ? 0 : 320;
    ramp(0, delay);
    if (delay) pauseTimer = setTimeout(() => media?.pause(), delay);
    else media.pause();
    report("idle");
  }

  function play() {
    clearTimeout(pauseTimer);
    clearTimeout(loadTimer);
    const run = ++generation;
    const fail = () => {
      if (run !== generation) return;
      stop(true);
      report("error");
    };
    try {
      const audio = init();
      if (audio.error) audio.load();
      active = true;
      const buffering = () => {
        if (run !== generation) return;
        clearTimeout(loadTimer);
        loadTimer = setTimeout(fail, 12000);
        report("loading");
      };
      const ready = () => {
        if (run !== generation || audio.paused || (context && context.state !== "running")) return;
        clearTimeout(loadTimer);
        ramp(volume, 650);
        report("playing");
      };
      buffering();
      audio.onplaying = ready;
      audio.onwaiting = buffering;
      audio.onerror = fail;
      audio.onpause = () => { if (audio.paused) fail(); };
      // Start both inside the same activation, before awaiting either promise.
      const unlock = context?.state === "suspended" ? context.resume() : undefined;
      void Promise.all([unlock, audio.play()]).then(ready, fail);
    } catch { fail(); }
  }

  return {
    play, stop,
    setVolume(value: number) {
      volume = Math.min(1, Math.max(0, value / 100));
      if (active) ramp(volume, 90);
    },
    dispose() {
      stop(true);
      media?.removeAttribute("src");
      media?.load();
      void context?.close().catch(() => {});
      media = undefined;
      context = undefined;
      gain = undefined;
    },
  };
}

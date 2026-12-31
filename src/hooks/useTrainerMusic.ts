import { useEffect, useRef, useState } from "react";
import { useSettings } from "@/contexts/SettingsContext";
import { useUIVersion, type UIVersion } from "@/contexts/UIVersionContext";
import { createMusicPlayer, readPreferences, savePreferences, themeMusic,
  type MusicState, type Preferences } from "@/lib/trainerMusic";

export function useTrainerMusic(practicing: boolean, writing: boolean, quiet: boolean) {
  const { autoPlayBgm: enabled, setAutoPlayBgm, bgmSaveError } = useSettings();
  const { version: currentVersion } = useUIVersion();
  // The provider restores the saved style after mount. Lock it on first play.
  const [sessionVersion, setSessionVersion] = useState<UIVersion | null>(null);
  const version = sessionVersion ?? currentVersion;
  const [prefs, setPrefs] = useState(readPreferences);
  const [unsaved, setUnsaved] = useState(false);
  const [state, setState] = useState<MusicState>("idle");
  const [interrupted, setInterrupted] = useState(false);
  const [retry, setRetry] = useState(0);
  const player = useRef<ReturnType<typeof createMusicPlayer> | null>(null);
  const selected = themeMusic[version];
  const eligible = enabled && !quiet && prefs.volume > 0 && (practicing || (writing && prefs.writing));
  const shouldPlay = eligible && !interrupted;

  useEffect(() => {
    const engine = createMusicPlayer(selected.src, setState);
    player.current = engine;
    function suspend() {
      engine.stop(true);
      setInterrupted(true);
    }
    function visibility() { if (document.hidden) suspend(); }
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("pagehide", suspend);
    return () => {
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("pagehide", suspend);
      player.current = null;
      engine.dispose();
    };
  }, [selected.src]);

  useEffect(() => { player.current?.setVolume(prefs.volume); }, [prefs.volume]);
  useEffect(() => {
    if (shouldPlay && !document.hidden) {
      setSessionVersion(version);
      player.current?.play();
    } else {
      player.current?.stop(quiet || document.hidden);
    }
  }, [shouldPlay, quiet, retry, version]);

  function change(next: Partial<Preferences>) {
    const updated = { ...prefs, ...next };
    setPrefs(updated);
    setUnsaved(!savePreferences(updated));
  }

  function enable(value: boolean) {
    setAutoPlayBgm(value);
    setInterrupted(false);
  }

  return {
    state, prefs, enabled, unsaved: unsaved || bgmSaveError, version, selected, change, enable,
    needsResume: interrupted && eligible,
    resume() { setInterrupted(false); setRetry(n => n + 1); },
    silence() { player.current?.stop(true); },
  };
}

import { useEffect, useRef } from "react";
import { themeIcons } from "@/components/themeIcons";
import { Volume1, VolumeX, X } from "lucide-react";
import type { useTrainerMusic } from "@/hooks/useTrainerMusic";

export default function MusicSheet({ music: m, close }: { music: ReturnType<typeof useTrainerMusic>; close: () => void }) {
  const Icon = themeIcons[m.version];
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
  }, []);
  return (
    <div className="absolute inset-0 z-50 flex items-end justify-center bg-black/50 pt-[calc(12px+env(safe-area-inset-top))]"
      onClick={event => { if (event.target === event.currentTarget) close(); }}>
      <section role="dialog" aria-modal="true" aria-labelledby="music-heading"
        className="flex max-h-full w-full max-w-lg flex-col rounded-t-3xl bg-surface text-ink shadow-2xl">
        <header className="flex shrink-0 items-center justify-between border-b border-line py-2 pl-5 pr-3">
          <h3 id="music-heading" tabIndex={-1} ref={heading} className="text-lg font-bold outline-none">배경음악</h3>
          <button className="grid h-11 w-11 place-items-center rounded-full text-muted" type="button" aria-label="배경음악 설정 닫기" onClick={close}><X size={21} /></button>
        </header>
        <div className="min-h-0 overflow-y-auto overscroll-contain px-5 py-3">
          <div className="mb-2 flex items-center gap-3 rounded-2xl bg-soft px-4 py-3 text-action" aria-live="polite">
            <Icon size={22} aria-hidden />
            <div>
              <p className="text-xs font-medium text-muted">{m.selected.theme}</p>
              <p className="font-bold">{m.selected.label}</p>
            </div>
          </div>
          <button type="button" role="switch" aria-checked={m.enabled} onClick={() => m.enable(!m.enabled)}
            className="flex min-h-12 w-full items-center justify-between font-bold">
            연습 중 음악 재생
            <span className={`flex h-6 w-11 rounded-full p-1 ${m.enabled ? "bg-action" : "bg-muted"}`}>
              <span className={`h-4 w-4 rounded-full bg-on-action transition-transform ${m.enabled ? "translate-x-5" : ""}`} />
            </span>
          </button>
          <label className="flex min-h-11 items-center gap-3 text-sm font-semibold text-muted">
            {m.prefs.volume ? <Volume1 size={20} /> : <VolumeX size={20} />}
            <input className="h-11 min-w-0 flex-1 accent-[var(--ov-action)]" type="range" min={0} max={100} value={m.prefs.volume}
              aria-label="음악 음량" aria-valuetext={m.prefs.volume + "%"} onChange={e => m.change({ volume: e.currentTarget.valueAsNumber })} />
            <span className="w-11 text-right tabular-nums">{m.prefs.volume}%</span>
          </label>
          <p role="status" className="text-xs leading-relaxed text-muted">
            {m.state === "error" ? "음악을 재생하지 못했어요. 설정을 닫고 다시 시도해 주세요."
              : !m.prefs.volume ? "음량이 0%라서 음악이 들리지 않아요."
              : "화면 테마에 맞는 음악이 재생돼요."}
          </p>
          <label className="mt-3 flex min-h-12 items-center gap-3 border-t border-line text-sm font-semibold">
            <input className="h-5 w-5 accent-[var(--ov-action)]" type="checkbox" checked={m.prefs.writing}
              onChange={e => m.change({ writing: e.currentTarget.checked })} />
            쓰기 도전 중에도 듣기
          </label>
          <p className="pb-2 text-xs leading-relaxed text-muted">낭독과 음성 도전 중에는 자동으로 멈춰요.</p>
          {m.unsaved && <p role="alert" className="text-sm text-danger">이 기기에 음악 설정을 저장하지 못했어요.</p>}
        </div>
        <div className="shrink-0 border-t border-line px-5 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
          <button type="button" onClick={close} className="min-h-12 w-full rounded-xl bg-action font-bold text-on-action">완료</button>
        </div>
      </section>
    </div>
  );
}

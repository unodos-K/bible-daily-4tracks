import { useEffect, useRef, useState } from "react";
import type { TrainerResult, TrainerStep } from "./useMemoryTrainer";

const focusable = "button:enabled, textarea:enabled, select:enabled, [tabindex='0']";

export function useTrainerDialog(result: TrainerResult, onClose: () => void) {
  const dialog = useRef<HTMLDivElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const body = useRef<HTMLElement>(null);
  const [controlsHidden, setControlsHidden] = useState(false);

  useEffect(() => {
    const root = dialog.current!;
    const opener = document.activeElement;
    const siblings = Array.from(document.body.children).filter(
      (el): el is HTMLElement => el instanceof window.HTMLElement && el !== root && !el.inert,
    );
    const locked = document.body.classList.contains("modal-open");
    const overflow = document.body.style.overflow;
    document.body.classList.add("modal-open");
    document.body.style.overflow = "hidden";
    title.current?.focus({ preventScroll: true });
    siblings.forEach(el => { el.inert = true; });

    // Keep the entire dialog inside the visible area above the software keyboard.
    const viewport = window.visualViewport;
    function position() {
      if (viewport?.scale === 1) root.style.top = viewport.offsetTop + "px";
    }
    function fit() {
      if (viewport && viewport.scale !== 1) return;
      position();
      if (viewport) root.style.height = viewport.height + "px";
      const field = root.querySelector("textarea:focus");
      const height = root.clientHeight - (root.querySelector("[data-v2-memory-header]")?.clientHeight ?? 0);
      root.style.setProperty("--answer-height", Math.max(64, Math.min(112, height - 150)) + "px");
      if (field) {
        const region = field.closest("[data-v2-memory-writing]");
        (region && region.clientHeight <= height ? region : field).scrollIntoView({ block: "nearest" });
      }
    }
    fit();
    viewport?.addEventListener("resize", fit);
    viewport?.addEventListener("scroll", position);
    window.addEventListener("resize", fit);
    return () => {
      viewport?.removeEventListener("resize", fit);
      viewport?.removeEventListener("scroll", position);
      window.removeEventListener("resize", fit);
      siblings.forEach(el => { el.inert = false; });
      if (!locked) document.body.classList.remove("modal-open");
      document.body.style.overflow = overflow;
      if (opener instanceof window.HTMLElement && opener.isConnected) opener.focus({ preventScroll: true });
    };
  }, []);

  useEffect(() => {
    const panel = dialog.current?.querySelector<HTMLElement>("[data-v2-memory-result]");
    if (panel) panel.focus({ preventScroll: true });
  }, [result]);

  useEffect(() => {
    function keyboard(event: KeyboardEvent) {
      if (event.isComposing || event.keyCode === 229) return;
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        if (result !== "saving") onClose();
      }
      if (event.key !== "Tab") return;
      const root = dialog.current!;
      const available = Array.from(root.querySelectorAll<HTMLElement>(focusable))
        .filter(el => !el.closest("[inert]"));
      const index = available.findIndex(el => el === document.activeElement);
      if (index < 0 || (event.shiftKey ? index === 0 : index === available.length - 1)) {
        event.preventDefault();
        available[event.shiftKey ? available.length - 1 : 0]?.focus();
      }
    }
    document.addEventListener("keydown", keyboard, true);
    return () => document.removeEventListener("keydown", keyboard, true);
  }, [onClose, result]);

  function trackControls() {
    const scroller = body.current;
    const pause = scroller?.querySelector("[data-memory-pause]");
    setControlsHidden(!!scroller && !!pause &&
      pause.getBoundingClientRect().top < scroller.getBoundingClientRect().top);
  }

  return { dialog, title, body, trackControls, controlsHidden };
}

// Only move the inner scroll area when a newly hidden phrase is outside it.
export function useFollowBlank(step: TrainerStep, enabled: boolean) {
  const passage = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!enabled) return;
    const blank = passage.current?.querySelector("[data-current-blank]");
    const scroller = passage.current?.closest("[data-v2-memory-body]");
    if (!blank || !scroller) return;
    const box = blank.getBoundingClientRect();
    const bounds = scroller.getBoundingClientRect();
    if (box.top < bounds.top || box.bottom > bounds.bottom) {
      scroller.scrollTop += box.top - bounds.top - Math.max(0, (bounds.height - box.height) / 2);
    }
  }, [step, enabled]);
  return passage;
}

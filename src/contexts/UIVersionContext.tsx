"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

export type UIVersion = "classic" | "new";

const UIVersionContext = createContext<{ version: UIVersion; setVersion: (version: UIVersion) => void } | null>(null);

export function syncThemeColor() {
  const canvas = getComputedStyle(document.documentElement).getPropertyValue("--ov-canvas").trim();
  if (canvas) document.querySelector('meta[data-app-theme-color="true"]')?.setAttribute("content", canvas);
}

export function UIVersionProvider({ children }: { children: ReactNode }) {
  const [version, setVersion] = useState<UIVersion | null>(null);

  useEffect(() => {
    const saved = window.localStorage.getItem("one-verse-ui-version");
    setVersion(saved === "new" ? "new" : "classic");
  }, []);

  useEffect(() => {
    if (!version) return;
    document.documentElement.dataset.uiVersion = version;
    syncThemeColor();
    window.localStorage.setItem("one-verse-ui-version", version);
  }, [version]);

  return <UIVersionContext.Provider value={{ version: version ?? "classic", setVersion }}>{children}</UIVersionContext.Provider>;
}

export function useUIVersion() {
  const context = useContext(UIVersionContext);
  if (!context) throw new Error("useUIVersion must be used within UIVersionProvider");
  return context;
}

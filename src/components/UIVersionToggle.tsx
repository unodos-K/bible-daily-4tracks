"use client";

import { useUIVersion, type UIVersion } from "@/contexts/UIVersionContext";

export default function UIVersionToggle() {
  const { version, setVersion } = useUIVersion();
  return <aside className="ui-version-toggle" aria-label="화면 스타일">
    {(["classic", "new"] as UIVersion[]).map((option) => <button key={option} type="button" onClick={() => setVersion(option)} aria-pressed={version === option}>{option === "classic" ? "고요한 숲" : "따스한 서재"}</button>)}
  </aside>;
}

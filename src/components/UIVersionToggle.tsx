"use client";

import { useUIVersion } from "@/contexts/UIVersionContext";
import { uiVersions } from "@/lib/uiVersions";
import { themeMusic } from "@/lib/trainerMusic";
import { themeIcons } from "@/components/themeIcons";

export default function UIVersionToggle() {
  const { version, setVersion } = useUIVersion();
  return (
    <aside className="ui-version-toggle" aria-label="화면 스타일">
      {uiVersions.map(option => {
        const Icon = themeIcons[option];
        return (
          <button key={option} type="button" onClick={() => setVersion(option)} aria-pressed={version === option}>
            <Icon size={19} aria-hidden />
            {themeMusic[option].theme}
          </button>
        );
      })}
    </aside>
  );
}

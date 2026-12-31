import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        background: "var(--background)",
        foreground: "var(--foreground)",
        "canvas": "var(--ov-canvas)",
        "surface": "var(--ov-surface)",
        "ink": "var(--ov-ink)",
        "muted": "var(--ov-muted)",
        "action": "var(--ov-action)",
        "on-action": "var(--ov-on-action)",
        "soft": "var(--ov-soft)",
        "line": "var(--ov-line)",
        "verse": "var(--ov-verse)",
        "verse-ink": "var(--ov-verse-ink)",
        "gold": "var(--ov-gold)",
        "mark": "var(--ov-mark)",
        "mark-ink": "var(--ov-mark-ink)",
        "success": "var(--ov-success)",
        "danger": "var(--ov-danger)",
        "warning": "var(--ov-warning)",
        "on-danger": "var(--ov-on-danger)",
      },
    },
  },
  plugins: [],
};
export default config;

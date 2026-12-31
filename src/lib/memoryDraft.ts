import type { OneVerse } from "./storage";

const prefix = "oneverse:memory-draft:v1:";
const lifetime = 24 * 60 * 60 * 1000;

// No recording, transcript, score or completion state is restored from this device.
export interface MemoryDraft {
  chunks: string;
  step: number;
  seconds: number;
  manual?: boolean;
  elapsed: number;
  challenge: boolean;
  writing: string;
  method: "writing" | "voice" | null;
  practice: number[];
  assisted: boolean;
  revealed: boolean;
  practiceDone: boolean;
  misses: number;
  base: string | null;
}

export function memoryDraftKey(userId: string, day: number, verse: OneVerse) {
  return userId ? prefix + JSON.stringify([userId, day, verse.trackType, verse.book,
    verse.chapter, verse.verse, verse.selectionId ?? null]) : "";
}

export function discardMemoryDraft(key: string) {
  try { if (key) window.localStorage.removeItem(key); } catch { /* Storage disabled. */ }
}

export function writeMemoryDraft(key: string, draft: MemoryDraft) {
  if (!key) return false;
  try {
    window.localStorage.setItem(key, JSON.stringify({ ...draft, expires: Date.now() + lifetime }));
    return true;
  } catch {
    return false;
  }
}

export function readMemoryDraft(key: string): MemoryDraft | null {
  if (!key) return null;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const d = JSON.parse(raw);
    if (Number.isFinite(d.expires) && d.expires > Date.now() &&
        typeof d.chunks === "string" && typeof d.writing === "string" &&
        (d.manual === undefined || typeof d.manual === "boolean") &&
        [3, 5, 10].includes(d.seconds) && Number.isInteger(d.step) && d.step >= 0 &&
        Number.isFinite(d.elapsed) && d.elapsed >= 0 && d.elapsed <= d.seconds * 1000 &&
        (d.base === null || typeof d.base === "string") &&
        [null, "voice", "writing"].includes(d.method) &&
        [d.challenge, d.assisted, d.revealed, d.practiceDone].every(x => typeof x === "boolean") &&
        Number.isInteger(d.misses) && d.misses >= 0 &&
        Array.isArray(d.practice) && d.practice.length <= 2 &&
        d.practice.every((i: number) => Number.isInteger(i) && i >= 0)) return d;
  } catch { /* Ignore unavailable or malformed drafts. */ }
  discardMemoryDraft(key);
  return null;
}

export function cleanMemoryDrafts(signOut = false) {
  try {
    for (let i = window.localStorage.length - 1; i >= 0; i--) {
      const key = window.localStorage.key(i);
      if (!key?.startsWith(prefix)) continue;
      if (signOut) discardMemoryDraft(key);
      else readMemoryDraft(key);
    }
  } catch { /* Local storage is optional. */ }
}

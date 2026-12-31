import type { OneVerse } from "@/lib/storage";

export type MemoInput =
  | { section: "meditation" | "prayer"; value: string }
  | { section: "thanks"; value: string[] }
  | { section: "application"; value: { checked: boolean; text: string }[] };

const prefix = "oneverse:memo-draft:v1:";
const lifetime = 24 * 60 * 60 * 1000;

export function draftKey(userId: string, day: number, verse: OneVerse) {
  return prefix + JSON.stringify([userId, day, verse.trackType, verse.book, verse.chapter, verse.verse, ...(verse.selectionId ? [verse.selectionId] : [])]);
}

function validInput(input: MemoInput): boolean {
  if (input.section === "meditation" || input.section === "prayer") return typeof input.value === "string";
  if (!Array.isArray(input.value) || !input.value.length) return false;
  if (input.section === "thanks") return input.value.every(item => typeof item === "string");
  return input.section === "application" && input.value.every(
    item => item && typeof item.text === "string" && typeof item.checked === "boolean",
  );
}

export function readDraft(key: string): { input: MemoInput; base: string } | null {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (Number.isFinite(data.expires) && data.expires > Date.now() &&
        typeof data.base === "string" && validInput(data.input)) return data;
  } catch {
    // A disabled browser store or malformed draft must not block the editor.
  }
  clearDraft(key);
  return null;
}

export function writeDraft(key: string, input: MemoInput, base: string) {
  try {
    window.localStorage.setItem(key, JSON.stringify({ input, base, expires: Date.now() + lifetime }));
    return true;
  } catch {
    return false;
  }
}

export function clearDraft(key: string) {
  try { window.localStorage.removeItem(key); } catch { /* Storage unavailable. */ }
}

export function cleanMemoDrafts(signOut = false) {
  try {
    for (let i = window.localStorage.length - 1; i >= 0; i--) {
      const key = window.localStorage.key(i);
      if (!key?.startsWith(prefix)) continue;
      if (signOut) clearDraft(key);
      else readDraft(key);
    }
  } catch { /* Storage unavailable. */ }
}

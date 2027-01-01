import { supabase } from "./supabase";
import type { Json } from "@/types/supabase";
export { getNextUnreadDay } from "./readingRecords";

export interface ReadingSettings {
  journeyId?: string;
  startDate: string; // YYYY-MM-DD
  currentDay: number; // 현재 진행 중인 Day (1 ~ 365)
  hasStarted: boolean; // 온보딩 완료 여부
}

export interface MemoData {
  meditation?: string;
  prayer?: string;
  thanks?: string;
  application?: { text: string; checked: boolean }[];
}

export interface OneVerse {
  /** Server-side selection version, never written into one_verse JSON. */
  selectionId?: string;
  trackType: string;
  book: string;
  chapter: number;
  verse: number;
  rawText: string;
  displayText: string;
  chunks: string[];
  reference: string;
  isMemorized?: boolean;
  memorizedAt?: string; // ISO String
  memorizedMethods?: Array<'voice' | 'writing'>;
  memo?: string | MemoData;
  memoUpdatedAt?: string; // ISO String
}

export interface DayRecord {
  dayIndex: number;
  readDate: string; // YYYY-MM-DD
  completedAt: string; // ISO String
  oneVerse?: OneVerse;
}

export interface OneVerseRecord {
  dayIndex: number;
  readDate: string;
  completedAt: string | null;
  oneVerse: OneVerse;
}

export type ShareableOneVerseRecord = DayRecord | OneVerseRecord;
export type OneVerseRecordsMap = Record<number, OneVerseRecord>;

export type OneVerseCandidate = OneVerse;

export type ReadRecordsMap = Record<number, DayRecord>; // key: dayIndex (1~365)

type JsonObject = { [key: string]: Json | undefined };

type CandidateRow = {
  user_id: string;
  day_index: number;
  track_type: string;
  book: string;
  chapter: number;
  verse: number;
  raw_text: string;
  display_text: string;
  chunks: Json;
  reference: string;
  created_at: string;
};

type CandidateQueryError = { message: string } | null;
type CandidateTable = {
  select: (columns: string) => {
    eq: (column: string, value: string | number) => {
      order: (column: string, options: { ascending: boolean }) => PromiseLike<{ data: CandidateRow[] | null; error: CandidateQueryError }>;
    };
  };
  upsert: (row: Omit<CandidateRow, "created_at">, options: { onConflict: string; ignoreDuplicates: boolean }) => PromiseLike<{ error: CandidateQueryError }>;
  delete: () => {
    eq: (column: string, value: string | number) => {
      eq: (column: string, value: string | number) => {
        eq: (column: string, value: string | number) => {
          eq: (column: string, value: string | number) => {
            eq: (column: string, value: string | number) => PromiseLike<{ error: CandidateQueryError }>;
          };
        };
      };
    };
  };
};

// This table is introduced by the pending candidate migration. Keep its
// provisional shape local until generated types can be refreshed after apply.
const candidateTable = () => supabase.from("one_verse_candidates" as never) as unknown as CandidateTable;

function isJson(value: unknown): value is Json {
  if (value === null || typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return true;
  }
  if (Array.isArray(value)) return value.every(isJson);
  if (typeof value !== 'object') return false;
  return Object.values(value).every(isJson);
}

function isJsonObject(value: Json | null): value is JsonObject {
  return value !== null && !Array.isArray(value) && typeof value === 'object';
}

function parseMemo(value: Json | undefined): string | MemoData | undefined {
  if (typeof value === 'string') return value;
  if (value === null || Array.isArray(value) || typeof value !== 'object') return undefined;

  const application = Array.isArray(value.application)
    ? value.application.flatMap(item => (
      item !== null
      && !Array.isArray(item)
      && typeof item === 'object'
      && typeof item.text === 'string'
      && typeof item.checked === 'boolean'
        ? [{ text: item.text, checked: item.checked }]
        : []
    ))
    : undefined;

  return {
    ...(typeof value.meditation === 'string' ? { meditation: value.meditation } : {}),
    ...(typeof value.prayer === 'string' ? { prayer: value.prayer } : {}),
    ...(typeof value.thanks === 'string' ? { thanks: value.thanks } : {}),
    ...(application ? { application } : {}),
  };
}

export function parseOneVerse(value: Json | null): OneVerse | undefined {
  if (
    !isJsonObject(value)
    || typeof value.trackType !== 'string'
    || typeof value.book !== 'string'
    || typeof value.chapter !== 'number'
    || typeof value.verse !== 'number'
    || typeof value.rawText !== 'string'
    || typeof value.displayText !== 'string'
    || !Array.isArray(value.chunks)
    || !value.chunks.every(chunk => typeof chunk === 'string')
    || typeof value.reference !== 'string'
  ) return undefined;
  const memo = parseMemo(value.memo);

  return {
    trackType: value.trackType,
    book: value.book,
    chapter: value.chapter,
    verse: value.verse,
    rawText: value.rawText,
    displayText: value.displayText,
    chunks: value.chunks,
    reference: value.reference,
    ...(typeof value.isMemorized === 'boolean' ? { isMemorized: value.isMemorized } : {}),
    ...(typeof value.memorizedAt === 'string' ? { memorizedAt: value.memorizedAt } : {}),
    ...(Array.isArray(value.memorizedMethods) ? { memorizedMethods: value.memorizedMethods.filter((method): method is 'voice' | 'writing' => method === 'voice' || method === 'writing') } : {}),
    ...(memo !== undefined ? { memo } : {}),
    ...(typeof value.memoUpdatedAt === 'string' ? { memoUpdatedAt: value.memoUpdatedAt } : {}),
  };
}

function recordVerse(row: { one_verse: Json | null; selection_id: string | null }) {
  const verse = parseOneVerse(row.one_verse);
  if (verse && row.selection_id) verse.selectionId = row.selection_id;
  return verse;
}

function serializeOneVerse(value: OneVerse): Json {
  const serialized: unknown = JSON.parse(JSON.stringify({ ...value, selectionId: undefined }));
  if (!isJson(serialized)) {
    throw new Error('One Verse cannot be serialized as JSON');
  }
  return serialized;
}

function parseCandidateRow(row: CandidateRow): OneVerseCandidate | undefined {
  return parseOneVerse({
    trackType: row.track_type,
    book: row.book,
    chapter: row.chapter,
    verse: row.verse,
    rawText: row.raw_text,
    displayText: row.display_text,
    chunks: row.chunks,
    reference: row.reference,
  });
}

export async function fetchOneVerseCandidates(dayIndex: number, currentUserId?: string): Promise<OneVerseCandidate[]> {
  const userId = currentUserId ?? await getUserId();
  if (!userId) return [];

  const { data, error } = await candidateTable()
    .select("user_id, day_index, track_type, book, chapter, verse, raw_text, display_text, chunks, reference, created_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: true });

  if (error) {
    console.error("One Verse candidate fetch error:", error);
    throw error;
  }

  return (data ?? [])
    .filter((row) => row.day_index === dayIndex)
    .flatMap((row) => {
      const candidate = parseCandidateRow(row);
      return candidate ? [candidate] : [];
    });
}

export async function saveOneVerseCandidate(dayIndex: number, candidate: OneVerseCandidate, currentUserId?: string, journeyId?: string): Promise<boolean> {
  const userId = currentUserId ?? await getUserId();
  if (!userId) return false;

  if (journeyId) {
    const { data, error } = await supabase.rpc('write_journey_verse', {
      p_owner: userId, p_journey: journeyId, p_day: dayIndex, p_action: 'mark',
      p_verse: serializeOneVerse(candidate), p_expected: null,
    });
    return !error && data === true;
  }
  const { error } = await candidateTable().upsert({
    user_id: userId,
    day_index: dayIndex,
    track_type: candidate.trackType,
    book: candidate.book,
    chapter: candidate.chapter,
    verse: candidate.verse,
    raw_text: candidate.rawText,
    display_text: candidate.displayText,
    chunks: candidate.chunks,
    reference: candidate.reference,
  }, {
    onConflict: "user_id,day_index,book,chapter,verse",
    ignoreDuplicates: true,
  });

  if (error) {
    console.error("One Verse candidate save error:", error);
    return false;
  }
  return true;
}

export async function removeOneVerseCandidate(dayIndex: number, candidate: OneVerseCandidate, currentUserId?: string, journeyId?: string): Promise<boolean> {
  const userId = currentUserId ?? await getUserId();
  if (!userId) return false;

  if (journeyId) {
    const { data, error } = await supabase.rpc('write_journey_verse', {
      p_owner: userId, p_journey: journeyId, p_day: dayIndex, p_action: 'unmark',
      p_verse: serializeOneVerse(candidate), p_expected: null,
    });
    return !error && data === true;
  }
  const { error } = await candidateTable()
    .delete()
    .eq("user_id", userId)
    .eq("day_index", dayIndex)
    .eq("book", candidate.book)
    .eq("chapter", candidate.chapter)
    .eq("verse", candidate.verse);

  if (error) {
    console.error("One Verse candidate delete error:", error);
    return false;
  }
  return true;
}

// Fetch user ID securely from session
export async function getUserId(): Promise<string | null> {
  const { data: { session } } = await supabase.auth.getSession();
  return session?.user?.id || null;
}

export async function fetchReadingSettings(currentUserId?: string): Promise<ReadingSettings | null> {
  const userId = currentUserId ?? await getUserId();
  if (!userId) return null;
  const { data, error } = await supabase.from('reading_settings').select('*').eq('user_id', userId).maybeSingle();
  if (error) {
    console.error("fetchReadingSettings error:", error);
    throw error;
  }
  if (!data) return null;
  return {
    startDate: data.start_date,
    journeyId: data.journey_id ?? undefined,
    currentDay: 1,
    hasStarted: true
  };
}

export async function saveReadingSettings(startDate: string, currentUserId?: string): Promise<void> {
  const userId = currentUserId ?? await getUserId();
  if (!userId) return;
  const { error } = await supabase.from('reading_settings').upsert({
    user_id: userId,
    start_date: startDate
  }, { onConflict: 'user_id', ignoreDuplicates: true });
  if (error) console.error("saveReadingSettings error:", error);
}

export async function fetchReadRecords(currentUserId?: string): Promise<ReadRecordsMap> {
  const userId = currentUserId ?? await getUserId();
  if (!userId) return {};
  const { data, error } = await supabase.from('reading_records').select('*').eq('user_id', userId);
  if (error) {
    console.error("fetchReadRecords error:", error);
    throw error;
  }
  if (!data) return {};
  
  const result: ReadRecordsMap = {};
  data.forEach(row => {
    if (!row.completed_at) return;
    result[row.day_index] = {
      dayIndex: row.day_index,
      readDate: row.read_date,
      completedAt: row.completed_at,
      oneVerse: recordVerse(row),
    };
  });
  return result;
}

/** Retrieves a One Verse for follow-up actions, including an incomplete draft. */
export async function fetchOneVerseRecord(dayIndex: number, currentUserId?: string): Promise<OneVerseRecord | null> {
  const userId = currentUserId ?? await getUserId();
  if (!userId) return null;

  const { data, error } = await supabase
    .from('reading_records')
    .select('day_index, read_date, completed_at, one_verse, selection_id')
    .eq('user_id', userId)
    .eq('day_index', dayIndex)
    .maybeSingle();

  if (error) {
    console.error("fetchOneVerseRecord error:", error);
    throw error;
  }
  if (!data) return null;

  const oneVerse = recordVerse(data);
  if (!oneVerse) return null;

  return {
    dayIndex: data.day_index,
    readDate: data.read_date,
    completedAt: data.completed_at,
    oneVerse,
  };
}

/**
 * Returns every persisted final One Verse, including incomplete drafts.
 * Completion-only consumers should continue using fetchReadRecords.
 */
export async function fetchOneVerseRecords(currentUserId?: string): Promise<OneVerseRecordsMap> {
  const userId = currentUserId ?? await getUserId();
  if (!userId) return {};

  const { data, error } = await supabase
    .from('reading_records')
    .select('day_index, read_date, completed_at, one_verse, selection_id')
    .eq('user_id', userId)
    .not('one_verse', 'is', null);

  if (error) {
    console.error("fetchOneVerseRecords error:", error);
    throw error;
  }

  return (data ?? []).reduce<OneVerseRecordsMap>((result, row) => {
    const oneVerse = recordVerse(row);
    if (oneVerse) {
      result[row.day_index] = {
        dayIndex: row.day_index,
        readDate: row.read_date,
        completedAt: row.completed_at,
        oneVerse,
      };
    }
    return result;
  }, {});
}

export async function saveDayRecord(record: DayRecord, currentUserId?: string): Promise<boolean> {
  const userId = currentUserId ?? await getUserId();
  if (!userId) return false;
  const { error } = await supabase.from('reading_records').upsert({
    user_id: userId,
    day_index: record.dayIndex,
    read_date: record.readDate,
    completed_at: record.completedAt,
    one_verse: record.oneVerse ? serializeOneVerse(record.oneVerse) : null,
  }, { onConflict: 'user_id, day_index' });
  if (error) {
    console.error("One Verse Save Error:", error);
    return false;
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('records_updated'));
  }
  return true;
}

/** First selection completes; replacements preserve completion/date and archive old private data. */
export async function saveOneVerseSelection(dayIndex: number, oneVerse: OneVerse | null, expected: OneVerse | null, currentUserId?: string, journeyId?: string): Promise<false | { firstCompletion: boolean }> {
  const userId = currentUserId ?? await getUserId();
  if (!userId) return false;

  // Preserve unknown legacy JSON fields in the RPC's compare-and-swap token.
  // This read is not the concurrency guarantee: the RPC compares again under a row lock.
  const { data: record, error: loadError } = await supabase.from('reading_records')
    .select('one_verse, completed_at').eq('user_id', userId).eq('day_index', dayIndex).maybeSingle();
  if (loadError) return false;
  const snapshot = record?.one_verse ?? null;
  const parsed = parseOneVerse(snapshot);
  if (snapshot !== null && !parsed) return false;
  if (JSON.stringify(parsed ?? null) !== JSON.stringify(expected ? parseOneVerse(serializeOneVerse(expected)) : null)) return false;

  const { data, error } = journeyId ? await supabase.rpc('write_journey_verse', {
    p_owner: userId, p_journey: journeyId, p_day: dayIndex, p_action: 'select',
    p_verse: oneVerse ? serializeOneVerse(oneVerse) : null, p_expected: snapshot,
  }) : await supabase.rpc('set_one_verse_selection', {
    p_day_index: dayIndex,
    p_one_verse: oneVerse ? serializeOneVerse(oneVerse) : null,
    p_expected: snapshot,
  });
  if (error || data !== true) {
    return false;
  }
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('records_updated'));
  return { firstCompletion: !!oneVerse && !record?.completed_at };
}

export type MemoryMethod = 'voice' | 'writing';
type ProgressChange = { kind: 'memory'; value: MemoryMethod }
  | { kind: keyof MemoData; value: NonNullable<MemoData[keyof MemoData]> };

// A partial update must never fall back to replacing a stale One Verse.
export async function saveVerseProgress(
  userId: string, day: number, verse: OneVerse, change: ProgressChange,
): Promise<OneVerse> {
  if (!userId) throw new Error('AUTH_REQUIRED');
  const { book, chapter, verse: number, trackType, selectionId } = verse;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20000);
  const { data, error } = await Promise.resolve(supabase.rpc('save_one_verse_progress', {
    p_owner: userId, p_day: day,
    p_target: { book, chapter, verse: number, trackType, selectionId: selectionId ?? null },
    p_kind: change.kind, p_value: change.value,
    p_base: (change.kind === 'memory' ? verse.memorizedAt : verse.memoUpdatedAt) ?? null,
  }).abortSignal(controller.signal)).finally(() => clearTimeout(timeout));
  if (error) throw new Error(error.message);
  const saved = parseOneVerse(data);
  if (!saved || saved.book !== book || saved.chapter !== chapter || saved.verse !== number ||
      saved.trackType !== trackType) throw new Error('WRITE_FAILED');
  if (change.kind === 'memory' && (!saved.isMemorized || !saved.memorizedAt ||
      !saved.memorizedMethods?.includes(change.value))) throw new Error('WRITE_FAILED');
  if (selectionId) saved.selectionId = selectionId;
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('records_updated'));
  return saved;
}

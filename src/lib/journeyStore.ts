import type { Json } from "@/types/supabase";
import { supabase } from "./supabase";
import { parseOneVerse, type OneVerse } from "./storage";
import type { Journey } from "./journey";

export async function loadJourneys(owner: string) {
  const { data, error } = await supabase.rpc("reading_journeys", { p_owner: owner });
  if (error || !Array.isArray(data)) throw error ?? new Error("INVALID_JOURNEYS");
  return data as Journey[];
}

type Item = { day: number; verse: OneVerse };
type Raw = {
  day_index: number;
  one_verse?: Json;
  track_type?: string;
  raw_text?: string;
  display_text?: string;
  [key: string]: Json | undefined;
};
export async function loadJourneyItems(owner: string, journey: Journey) {
  const { data, error } = await supabase.rpc("reading_journey_detail", { p_owner: owner, p_id: journey.id });
  if (error || !data || typeof data !== "object" || Array.isArray(data))
    throw error ?? new Error("INVALID_JOURNEY");
  function parse(rows: Json | undefined, marks = false): Item[] {
    if (!Array.isArray(rows)) throw new Error("INVALID_JOURNEY");
    return (rows as Raw[])
      .flatMap((row) => {
        const verse = parseOneVerse(
          marks
            ? { ...row, trackType: row.track_type, rawText: row.raw_text, displayText: row.display_text }
            : (row.one_verse ?? null),
        );
        return verse ? [{ day: row.day_index, verse }] : [];
      })
      .reverse();
  }
  return { verses: parse(data.records), marks: parse(data.marks, true), history: parse(data.history) };
}

export async function restartJourney(owner: string, current?: Journey) {
  const { data, error } = await supabase.rpc("start_reading_journey", {
    p_owner: owner,
    p_expected: current?.id ?? null,
    p_start: current?.start ?? null,
  });
  if (error || !data) throw error ?? new Error("RESTART_FAILED");
}

export async function removeJourney(owner: string, journey: Journey) {
  if (!journey.closed || !journey.id) throw new Error("ACTIVE_JOURNEY");
  const { data, error } = await supabase.rpc("delete_reading_archive", { p_owner: owner, p_id: journey.id });
  if (error || data !== true) throw error ?? new Error("DELETE_FAILED");
}

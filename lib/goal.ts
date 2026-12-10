// Sign-up: work out the goal (persona) from plain facts instead of asking people to
// pick one of four goals they may not recognise. Pure, tested.

import type { Persona, Units } from "./physiology/types";

/** How the person relates to the place the plan is for. */
export type Situation =
  | "LIVE" // I live here
  | "MOVED" // I've moved here, or I'm staying a while (2+ weeks)
  | "TRIP" // a short trip, and I'm there now
  | "PRETRIP"; // I'm not there yet — travelling soon

/** How long a pre-trip stay will last, which decides the plan after arrival. */
export type StayLength = "SHORT" | "LONG";

/**
 * The goal that fits the facts. Living somewhere → heatwave readiness (the plan judges
 * heat against what's normal there); moving or staying → full acclimatization; a short
 * trip → the gentler trip plan. Travelling soon → the plan for AFTER arrival (short stay
 * → trip plan, longer → acclimatization); the pre-trip phase runs before it.
 */
export function derivePersona(situation: Situation, stay: StayLength = "LONG"): Persona {
  switch (situation) {
    case "LIVE":
      return "HEATWAVE_READY";
    case "MOVED":
      return "ACCLIMATIZER";
    case "TRIP":
      return "VACATIONER";
    case "PRETRIP":
      return stay === "SHORT" ? "VACATIONER" : "ACCLIMATIZER";
  }
}

/** The situation a stored persona most likely came from (to prefill a re-run of sign-up). */
export function situationFromPersona(persona: Persona, preTrip: boolean): Situation {
  if (preTrip) return "PRETRIP";
  if (persona === "HEATWAVE_READY" || persona === "LEARN_TO_SWEAT") return "LIVE";
  if (persona === "VACATIONER") return "TRIP";
  return "MOVED";
}

// Countries that use °F for everyday weather.
const FAHRENHEIT_REGIONS = new Set(["US", "LR", "MM", "BS", "BZ", "KY", "PW", "FM", "MH"]);

/** A sensible default unit from the browser's language tag (e.g. "en-US" → °F). */
export function defaultUnits(languageTag: string | undefined | null): Units {
  const region = (languageTag ?? "").split("-")[1]?.toUpperCase();
  return region && FAHRENHEIT_REGIONS.has(region) ? "F" : "C";
}

/** Local calendar date as YYYY-MM-DD (no time zone shift). */
export function localDateKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Whole calendar days from `from` to the local date `toKey` (YYYY-MM-DD); negative if past. */
export function daysUntilDateKey(from: Date, toKey: string): number {
  const [y, m, d] = toKey.split("-").map(Number);
  const target = new Date(y, m - 1, d).getTime();
  const start = new Date(from.getFullYear(), from.getMonth(), from.getDate()).getTime();
  return Math.round((target - start) / 86_400_000);
}

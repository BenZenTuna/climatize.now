// Seasonal context: how today's heat compares to what's NORMAL for this place and time
// of year. Turns "today's peak feels like 38°C" into "…and that's 7°C above the seasonal
// normal here" — the "why this matters" hook, because unusual heat is more dangerous than
// routine heat: neither bodies nor places are adjusted to it (the same reasoning behind the
// heatwave anomaly logic). Pure function; the normal itself is fetched in the weather layer.

export type SeasonalBand = "COOLER" | "NEAR_NORMAL" | "WARMER" | "MUCH_WARMER";

export interface SeasonalContext {
  band: SeasonalBand;
  label: string; // short chip, e.g. "8° above normal"
  title: string; // one-line takeaway
  detail: string; // 1–2 sentence plain-language explanation
  todayPeakC: number; // today's peak feels-like (rounded)
  normalPeakC: number; // the seasonal-normal peak feels-like (rounded)
  anomalyC: number; // today − normal (rounded; negative = cooler than normal)
}

export interface SeasonalInput {
  /** Today's peak feels-like (heat index, °C). */
  todayPeakC: number;
  /** The seasonal-normal peak feels-like for this place/date (°C), from recent years. */
  normalPeakC: number;
}

// Anomaly thresholds (°C). "Warmer/cooler than normal" starts at ±3°C so day-to-day noise
// doesn't read as remarkable; a big jump (≥7°C) is called out as genuinely unusual.
const NEAR_C = 3;
const BIG_C = 7;

/**
 * Compare today's peak to the seasonal normal and describe it plainly. The band and copy
 * escalate with the anomaly: much-warmer-than-normal days carry the strongest "be extra
 * careful — this is unusual heat" message.
 */
export function seasonalContext(input: SeasonalInput): SeasonalContext {
  const todayPeakC = Math.round(input.todayPeakC);
  const normalPeakC = Math.round(input.normalPeakC);
  const anomalyC = Math.round(input.todayPeakC - input.normalPeakC);
  const mag = Math.abs(anomalyC);

  const label =
    mag < 1 ? "about normal" : `${mag}° ${anomalyC > 0 ? "above" : "below"} normal`;

  const base = { todayPeakC, normalPeakC, anomalyC, label };

  if (anomalyC >= BIG_C) {
    return {
      ...base,
      band: "MUCH_WARMER",
      title: "Much hotter than normal for here right now",
      detail:
        "Today is well above the seasonal norm for this place — the kind of unusual heat that catches people out, because neither bodies nor buildings here are used to it. Treat it more cautiously than the temperature alone suggests.",
    };
  }
  if (anomalyC >= NEAR_C) {
    return {
      ...base,
      band: "WARMER",
      title: "A bit hotter than normal for the season",
      detail:
        "Today runs warmer than typical for this time of year here, so it can feel harder than you'd expect. Give yourself a little extra margin on timing, shade, and hydration.",
    };
  }
  if (anomalyC <= -NEAR_C) {
    return {
      ...base,
      band: "COOLER",
      title: "Cooler than normal for the season",
      detail:
        "Today is milder than typical for this time of year here — a gentler day than the season usually brings.",
    };
  }
  return {
    ...base,
    band: "NEAR_NORMAL",
    title: "About normal for the season",
    detail:
      "Today's heat is close to what's typical for this place and time of year, so it should feel about as you'd expect.",
  };
}

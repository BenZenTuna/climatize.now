// Outdoor-air advisories: air quality (US EPA AQI) and UV (WHO Global Solar UV Index),
// each turned from a bare number into a plain-language "what this means for being active
// outside" fact — mirroring humidity.ts / recovery.ts. Pure functions.
//
// WHY these belong in a HEAT app: a heat-acclimatization session is outdoor exertion, and
// exertion raises how much air you breathe in (so pollution matters more, not less) and how
// long your skin is in the sun. Both bracket the heat session. They are ADVISORY ONLY — they
// never gate the safety overlay (heat is the only thing that hard-stops a plan); they inform.

import { US_AQI_BANDS, UV_INDEX_BANDS } from "./constants";

// ---------------------------------------------------------------------------
// Air quality (US EPA AQI)
// ---------------------------------------------------------------------------

export type AirQualityLevel =
  | "GOOD"
  | "MODERATE"
  | "SENSITIVE"
  | "UNHEALTHY"
  | "VERY_UNHEALTHY"
  | "HAZARDOUS";

export interface AirQualityFact {
  level: AirQualityLevel;
  label: string; // short chip, e.g. "Unhealthy"
  title: string; // one-line takeaway
  detail: string; // 1–2 sentence plain-language guidance for outdoor activity
  usAqi: number; // the AQI being described (rounded)
  pm25: number | null; // fine-particle concentration µg/m³, if available (rounded)
  /** True once air quality warrants rethinking an OUTDOOR heat session (AQI ≥ 101). */
  advisesCaution: boolean;
}

export interface AirQualityInput {
  usAqi: number;
  pm25?: number | null;
}

/**
 * Interpret the current US AQI for someone about to be active outdoors. Because a heat
 * session means breathing harder, the advice tightens a band earlier than passive
 * "just being outside" guidance would: from "Unhealthy for Sensitive Groups" (101) up we
 * suggest shortening or moving the session indoors.
 */
export function airQualityFact(input: AirQualityInput): AirQualityFact {
  const usAqi = Math.round(input.usAqi);
  const pm25 = input.pm25 != null && Number.isFinite(input.pm25) ? Math.round(input.pm25) : null;
  const base = { usAqi, pm25 };

  if (usAqi >= US_AQI_BANDS.HAZARDOUS) {
    return {
      ...base,
      level: "HAZARDOUS",
      label: "Hazardous",
      title: "Hazardous air — stay indoors",
      detail:
        "This is emergency-level air pollution. Don't do today's session outdoors — stay inside with windows closed and air filtered if you can. This overrides the heat plan.",
      advisesCaution: true,
    };
  }
  if (usAqi >= US_AQI_BANDS.VERY_UNHEALTHY) {
    return {
      ...base,
      level: "VERY_UNHEALTHY",
      label: "Very unhealthy",
      title: "Very unhealthy air — skip outdoor exertion",
      detail:
        "Everyone is likely to feel effects. Move today's heat session indoors (a warm room still works) and avoid outdoor exercise; keep windows closed against the smoke or smog.",
      advisesCaution: true,
    };
  }
  if (usAqi >= US_AQI_BANDS.UNHEALTHY) {
    return {
      ...base,
      level: "UNHEALTHY",
      label: "Unhealthy",
      title: "Unhealthy air — shorten or move the session indoors",
      detail:
        "Exercising outdoors makes you breathe in more of it, so cut today's outdoor exposure short or do it indoors. If you have a heart or lung condition, asthma, or are older or pregnant, stay inside.",
      advisesCaution: true,
    };
  }
  if (usAqi >= US_AQI_BANDS.SENSITIVE) {
    return {
      ...base,
      level: "SENSITIVE",
      label: "Sensitive groups",
      title: "Unhealthy for sensitive groups",
      detail:
        "Fine for most people, but if you have a heart or lung condition, asthma, or are older or pregnant, keep the outdoor session shorter and easier — or move it indoors — and stop if your chest tightens or you start coughing.",
      advisesCaution: true,
    };
  }
  if (usAqi >= US_AQI_BANDS.MODERATE) {
    return {
      ...base,
      level: "MODERATE",
      label: "Moderate",
      title: "Air quality is acceptable",
      detail:
        "Fine to be active outdoors. If you're unusually sensitive to air pollution, notice how you feel on longer or harder efforts and ease off if you need to.",
      advisesCaution: false,
    };
  }
  return {
    ...base,
    level: "GOOD",
    label: "Good",
    title: "Air quality is good",
    detail: "Clean air — nothing to work around. Train outdoors as planned.",
    advisesCaution: false,
  };
}

// ---------------------------------------------------------------------------
// UV (WHO Global Solar UV Index)
// ---------------------------------------------------------------------------

export type UvLevel = "LOW" | "MODERATE" | "HIGH" | "VERY_HIGH" | "EXTREME";

export interface UvFact {
  level: UvLevel;
  label: string; // short chip, e.g. "Very high"
  title: string; // one-line takeaway
  detail: string; // 1–2 sentence sun-protection guidance
  uvMax: number; // today's PEAK UV index (rounded) — the level shown is this
  uvNow: number; // the current UV index (rounded), for context
  /** True once sun protection is warranted at the day's peak (UV ≥ 3). */
  advisesProtection: boolean;
}

export interface UvInput {
  uvMax: number; // the day's peak UV index (drives the planning-relevant level)
  uvNow: number; // the current UV index
}

/**
 * Interpret today's UV for planning outdoor time. The level is taken from the day's PEAK
 * (usually around solar noon) because that's what you'd plan around; the current value is
 * carried for context. Note the natural synergy with the heat plan: the cooler morning /
 * evening windows this app already steers exposure toward are also the LOW-UV hours, so
 * following the heat timing tends to reduce sun load too.
 */
export function uvFact(input: UvInput): UvFact {
  const uvMax = Math.max(0, Math.round(input.uvMax));
  const uvNow = Math.max(0, Math.round(input.uvNow));
  const base = { uvMax, uvNow };

  if (uvMax >= UV_INDEX_BANDS.EXTREME) {
    return {
      ...base,
      level: "EXTREME",
      label: "Extreme",
      title: "Extreme UV around midday",
      detail:
        "Unprotected skin can burn in minutes. Avoid the midday sun entirely — keep outdoor time to early morning or evening (which are your cooler windows anyway), and cover up with sunscreen, a hat, and sunglasses.",
      advisesProtection: true,
    };
  }
  if (uvMax >= UV_INDEX_BANDS.VERY_HIGH) {
    return {
      ...base,
      level: "VERY_HIGH",
      label: "Very high",
      title: "Very high UV around midday",
      detail:
        "Skin burns quickly under the midday sun. Cover up, use SPF 30+ and reapply it, and favour the early/late windows — the same cooler hours the plan already points you to.",
      advisesProtection: true,
    };
  }
  if (uvMax >= UV_INDEX_BANDS.HIGH) {
    return {
      ...base,
      level: "HIGH",
      label: "High",
      title: "High UV around midday",
      detail:
        "Sunscreen, a hat, and sunglasses if you're out midday, and seek shade between about 10am and 4pm. Your cooler morning/evening exercise windows are gentler on your skin too.",
      advisesProtection: true,
    };
  }
  if (uvMax >= UV_INDEX_BANDS.MODERATE) {
    return {
      ...base,
      level: "MODERATE",
      label: "Moderate",
      title: "Moderate UV today",
      detail:
        "Wear sunscreen and a hat if you'll be out around the middle of the day. Your cooler exercise windows are lower-UV anyway.",
      advisesProtection: true,
    };
  }
  return {
    ...base,
    level: "LOW",
    label: "Low",
    title: "UV is low today",
    detail: "No special sun protection needed for today's outdoor time.",
    advisesProtection: false,
  };
}

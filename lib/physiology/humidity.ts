// Humidity, explained as a FACT — not just a number. Humidity is the single most
// important variable in this whole app: it drives the heat index, the wet-bulb
// temperature, and WBGT, because it decides whether sweat can evaporate (your body's
// main way of cooling itself). The same air temperature is safe in dry air and
// dangerous in humid air. So this turns the live relative humidity + wet-bulb into a
// plain-language "what this means for your body right now" fact. Pure function.

import { HEAT_INDEX_BANDS_C, WET_BULB_C } from "./constants";

// At/above this relative humidity, warm air reads as "humid" — sweat evaporates slowly
// enough that the same temperature feels hotter and cooling takes longer.
const HUMID_RH_PCT = 60;
// Below this relative humidity, air is "dry" — evaporation is efficient, but fluid loss
// is silent (sweat dries before you notice it), so dehydration creeps up.
const DRY_RH_PCT = 30;

export type HumidityLevel = "DRY" | "COMFORTABLE" | "HUMID" | "OPPRESSIVE";

export interface HumidityFact {
  level: HumidityLevel;
  label: string; // short chip, e.g. "Humid"
  title: string; // one-line takeaway
  detail: string; // 1–2 sentence plain-language explanation
  rhPct: number; // the relative humidity being described (rounded)
  /** True when humidity is actively making the heat harder to shed right now. */
  humidDriven: boolean;
}

export interface HumidityInput {
  humidityPct: number;
  airTempC: number;
  wetBulbC: number;
  heatIndexC: number;
}

/**
 * Interpret the current humidity for the user. The "does humidity matter for heat?"
 * question depends on temperature too — 85% humidity at 10°C is not oppressive — so the
 * hot/sticky buckets are gated on it actually being warm (heat index at/above the NWS
 * Caution line), and the wet-bulb temperature (which already blends heat + humidity)
 * decides the dangerous end. Very dry air is called out even when it's cool, because the
 * silent fluid loss it causes matters whenever you're active.
 */
export function humidityFact(input: HumidityInput): HumidityFact {
  const rhPct = Math.round(input.humidityPct);
  const heatRelevant = input.heatIndexC >= HEAT_INDEX_BANDS_C.CAUTION; // 26.7°C / 80°F

  // Dry air first — checked before the wet-bulb tiers, because wet-bulb also climbs in
  // HOT-DRY air and must never mislabel bone-dry air as "humid". Efficient cooling, but
  // fluid loss is silent, so this matters even in extreme heat (where it's the main risk).
  if (input.humidityPct < DRY_RH_PCT) {
    return {
      level: "DRY",
      label: "Dry air",
      title: "Dry air — efficient cooling, but easy to dehydrate",
      detail:
        "Sweat evaporates fast, so your body cools itself well — but you lose fluid without feeling it (sweat dries before you notice). Drink on a schedule, not just when thirsty, and watch for dry lips and a scratchy throat.",
      rhPct,
      humidDriven: false,
    };
  }

  // Genuinely humid air (high RH) AND hot enough for a dangerous wet-bulb — sweat can
  // barely evaporate, so the body's main cooling route is throttled.
  if (heatRelevant && input.humidityPct >= HUMID_RH_PCT && input.wetBulbC >= WET_BULB_C.CAUTION) {
    return {
      level: "OPPRESSIVE",
      label: "Oppressive",
      title: "Very humid — your body can barely cool itself",
      detail:
        "Sweat can't evaporate in air this humid, so your main cooling system is throttled and heat builds fast. Keep any exposure short, wet your skin and keep air moving over it, and lean on active cooling rather than toughing it out.",
      rhPct,
      humidDriven: true,
    };
  }

  // Warm and humid — sweat evaporates slowly, so it feels hotter than the thermometer.
  if (heatRelevant && input.humidityPct >= HUMID_RH_PCT) {
    return {
      level: "HUMID",
      label: "Humid",
      title: "Humid — it feels hotter than the thermometer says",
      detail:
        "Sweat evaporates slowly in humid air, so the same temperature feels hotter and cooling down takes longer. Favour shade and a breeze, keep the pace easy, and give yourself extra recovery time.",
      rhPct,
      humidDriven: true,
    };
  }

  // Everything else: moderate humidity, or simply not hot enough for it to matter.
  return {
    level: "COMFORTABLE",
    label: "Comfortable",
    title: heatRelevant
      ? "Comfortable humidity — your body can cool itself well"
      : "Humidity isn't adding heat stress right now",
    detail: heatRelevant
      ? "Humidity is in a comfortable range, so sweat evaporates freely and your body can shed heat efficiently. Nothing special needed beyond normal hydration."
      : "It's mild enough that humidity isn't loading your body right now. Just keep water handy if you're active.",
    rhPct,
    humidDriven: false,
  };
}

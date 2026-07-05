// Session prep: turn today's conditions + planned session into concrete, actionable
// "what to wear" and a "when to drink what" hydration schedule — so the plan feels like
// something you can act on, not generic advice. Pure functions.
//
// Both are GUIDANCE, keyed to the session-window conditions (heat, humidity, UV) and the
// session length/intensity. They never change the plan or the safety gates — they dress it.

import { HEAT_INDEX_BANDS_C, SESSION_PREP } from "./constants";
import type { Intensity } from "./types";
import type { HumidityLevel } from "./humidity";
import type { UvLevel } from "./air";

// ---------------------------------------------------------------------------
// What to wear
// ---------------------------------------------------------------------------

export interface ClothingGuidance {
  items: string[]; // concrete things to wear / bring
  note: string; // one-line summary
}

export interface ClothingInput {
  windowFeelsLikeC: number; // the session window's heat index
  humidityLevel: HumidityLevel;
  uvLevel: UvLevel | null;
  intensity: Intensity;
}

/**
 * Concrete clothing/gear for today's session, branching on how hot the window is, whether
 * the air is humid or dry, how strong the UV is, and how hard you'll be working.
 */
export function clothingGuidance(input: ClothingInput): ClothingGuidance {
  const warm = input.windowFeelsLikeC >= HEAT_INDEX_BANDS_C.CAUTION; // 26.7°C / 80°F
  const items: string[] = [];

  if (warm) {
    items.push("Light, loose, light-coloured clothing — it reflects heat and lets air move.");
    items.push(
      input.intensity === "MODERATE"
        ? "Moisture-wicking activewear and comfortable shoes for the brisker stretches."
        : "Breathable fabrics (cotton/linen or technical tees) rather than anything tight or synthetic-heavy.",
    );
  } else {
    items.push("Dress normally for the temperature — it's mild in your window; just keep it comfortable.");
  }

  // Humidity: in sticky air, evaporation is the bottleneck, so a wet cloth helps; in dry
  // air the risk is silent fluid loss and sun, so cover and protect.
  if (input.humidityLevel === "HUMID" || input.humidityLevel === "OPPRESSIVE") {
    items.push("Bring a damp bandana or small towel for your neck — evaporation helps most when the air is humid.");
    items.push("Expect sweat not to dry, so keep layers minimal and pack a dry shirt to change into.");
  } else if (input.humidityLevel === "DRY" && warm) {
    items.push("Lip balm and a water bottle you'll actually use — dry air dehydrates you without you noticing.");
  }

  // UV — tie sun protection to the actual index (from the UV advisory).
  if (input.uvLevel === "EXTREME" || input.uvLevel === "VERY_HIGH") {
    items.push("Wide-brim hat, sunglasses, and SPF 30+ on all exposed skin — reapply it; the UV is strong.");
    items.push("Cover up with light long sleeves if you'll be in open sun.");
  } else if (input.uvLevel === "HIGH" || input.uvLevel === "MODERATE") {
    items.push("A hat, sunglasses, and sunscreen on exposed skin if you'll be in the sun.");
  }

  const note = warm
    ? "Dress to stay cool and let sweat evaporate; protect against the sun."
    : "Nothing special needed — dress for a mild day.";

  return { items, note };
}

// ---------------------------------------------------------------------------
// Hydration schedule
// ---------------------------------------------------------------------------

export interface HydrationPlan {
  pre: string; // before you head out
  during: string; // while you're active
  post: string; // afterwards
  electrolytes: boolean; // whether electrolytes are worth adding
  electrolyteNote: string; // when/why (or why plain water is fine)
}

export interface HydrationInput {
  minutes: number; // planned session length
  intensity: Intensity;
  windowFeelsLikeC: number;
  humidityLevel: HumidityLevel;
}

/**
 * A concrete pre / during / post fluid schedule, scaled to the session length and how much
 * you're likely to sweat (length, intensity, heat, humidity). Volumes are general
 * evidence-informed ranges (ACSM/CDC), framed as guidance — drink to thirst and pale-yellow
 * urine remains the real target.
 */
export function hydrationSchedule(input: HydrationInput): HydrationPlan {
  const warm = input.windowFeelsLikeC >= HEAT_INDEX_BANDS_C.CAUTION;
  const hardOrHot = input.intensity === "MODERATE" || input.windowFeelsLikeC >= HEAT_INDEX_BANDS_C.EXTREME_CAUTION;
  const humid = input.humidityLevel === "HUMID" || input.humidityLevel === "OPPRESSIVE";

  const pre = "Top up before you go: about 400–500 ml (2 cups) of water in the hour or two beforehand.";

  const during =
    input.minutes <= SESSION_PREP.SIP_SCHEDULE_MIN
      ? "It's a short session — keep water on you and take a few good sips partway through; no need to force it."
      : hardOrHot
        ? "Sip often — roughly 200–300 ml every 15–20 minutes. Don't wait until you feel thirsty; in this heat thirst lags behind."
        : "Sip regularly — roughly 150–250 ml every 15–20 minutes rather than waiting until you're thirsty.";

  const post =
    "Afterwards, keep drinking until your urine is pale yellow. If you sweated heavily, aim for about 1.5× the fluid you think you lost over the next couple of hours.";

  // Electrolytes matter once you sweat meaningfully: a longer session, a hard/hot one, or
  // sticky humid air where you keep sweating without cooling.
  const electrolytes =
    input.minutes >= SESSION_PREP.ELECTROLYTE_MIN || hardOrHot || (humid && warm);
  const electrolyteNote = electrolytes
    ? "You'll sweat a fair bit, so add electrolytes — a pinch of salt in your water, an electrolyte tab, or a sports drink. Plain water alone over a long, sweaty session can leave your sodium low."
    : "Plain water is plenty for a session this short and mild — no need for sports drinks.";

  return { pre, during, post, electrolytes, electrolyteNote };
}

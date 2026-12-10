import type { Units } from "./physiology/types";

/** Format a Celsius value for display in the user's chosen units. */
export function fmtTemp(celsius: number, units: Units, digits = 0): string {
  const v = units === "F" ? (celsius * 9) / 5 + 32 : celsius;
  return `${v.toFixed(digits)}°${units}`;
}

/**
 * Format a °C range (e.g. a window's coolest→warmest hour) in the user's units,
 * collapsing to a single value when the two ends round to the same number.
 */
export function fmtTempRange(lowC: number, highC: number, units: Units): string {
  const conv = (c: number) => Math.round(units === "F" ? (c * 9) / 5 + 32 : c);
  const lo = conv(lowC);
  const hi = conv(highC);
  return lo === hi ? `${lo}°${units}` : `${lo}–${hi}°${units}`;
}

export const PERSONA_LABEL: Record<string, string> = {
  ACCLIMATIZER: "Acclimatizing to a hotter place",
  LEARN_TO_SWEAT: "Restoring my sweat response",
  VACATIONER: "Making the most of a hot trip",
  HEATWAVE_READY: "Getting ready for a heatwave",
};

/** A text-color class for a heat-index value, so "feels like" reads its danger at a glance. */
export function heatTextColor(celsius: number): string {
  if (celsius >= 39) return "text-red-600";
  if (celsius >= 32) return "text-orange-600";
  if (celsius >= 27) return "text-amber-600";
  return "text-emerald-600";
}

// The plan engine. It PROPOSES a day's plan from the acclimatization model, then
// the safety overlay DISPOSES (can always cap or override it). Output is a fully
// structured, plain-language plan + the numbers that drove it (auditable).

import { assessSafety } from "./safety";
import {
  heatGapC,
  rampTargetMinutes,
  scoreFeedback,
  updateAdaptationDays,
} from "./acclimatization";
import { RECOGNITION, DISCLAIMER, HEAT_STIMULUS_FLOOR_C } from "./constants";
import type {
  Persona,
  Intensity,
  Adjustment,
  FeedbackSignal,
  HeatConditions,
  ScreeningFlags,
  DailyFeedback,
  DayPlanResult,
} from "./types";

export interface PlanInput {
  persona: Persona;
  conditions: HeatConditions;
  screening: ScreeningFlags;
  originBaselineHeatIndexC: number;
  /**
   * Representative "how hot is it here" heat index (°C) for the origin↔current GAP
   * — the day's PEAK, not the cool exposure window. Exposure is still timed to the
   * safe window (`conditions`), but the adaptation challenge is the day's real heat.
   * Defaults to `conditions.heatIndexC` when omitted.
   */
  currentHeatIndexForGapC?: number;
  /** Running adaptation-days total BEFORE today (0 on day one). */
  priorAdaptationDays: number;
  /** Yesterday's feedback, if any — drives the visible day-to-day adjustment. */
  yesterday?: DailyFeedback | null;
  /** Fully-missed days since the last completed session (for decay). */
  missedDays?: number;
  /** Days left on the trip (vacationer persona). */
  tripDaysRemaining?: number | null;
  /** Safest time-of-day window label, from the weather layer (Phase 2). */
  safestWindowLabel?: string;
  /**
   * Set once the program is finished ("keep it" mode). Sessions then come every 2–3
   * days instead of daily: on a day that isn't due the engine returns a rest day (it
   * only ever LOWERS exposure, so the safety overlay above is never bypassed), and a
   * due session is worded as keeping the tolerance rather than building it.
   */
  maintenance?: { sessionDue: boolean; nextSessionInDays: number } | null;
}

const INTENSITY_ORDER: Intensity[] = ["REST", "LIGHT", "MODERATE"];

function capIntensity(value: Intensity, max: Intensity): Intensity {
  return INTENSITY_ORDER.indexOf(value) <= INTENSITY_ORDER.indexOf(max) ? value : max;
}
function downshift(value: Intensity): Intensity {
  return INTENSITY_ORDER[Math.max(0, INTENSITY_ORDER.indexOf(value) - 1)];
}

function signalToAdjustment(signal: FeedbackSignal): Adjustment {
  switch (signal) {
    case "ADVANCE":
      return "ADVANCED";
    case "REDUCE":
      return "REDUCED";
    case "ABORT":
      return "ABORTED";
    case "HOLD":
      return "HELD";
  }
}

function pickIntensity(persona: Persona, adaptationDays: number, gapC: number): Intensity {
  if (adaptationDays < 2 || gapC >= 12) return "LIGHT"; // ease in / big gap
  if (persona === "VACATIONER") return "LIGHT"; // damage control, never push
  return "MODERATE"; // acclimatizer & learn-to-sweat can use light–moderate activity
}

function cautionMinutesCap(persona: Persona): number {
  return persona === "VACATIONER" ? 20 : 25;
}

function defaultWindow(level: string): string {
  return level === "HARD_STOP"
    ? "wait for a cooler day or the coolest hours (usually around dawn)"
    : "the coolest part of the day — early morning is usually safest";
}

/** "night (around 9pm)" → "night"; a generic phrase for the verbose default labels. */
function windowShortLabel(window: string): string {
  const m = window.match(/^(.*?)\s*\(around/i);
  return m ? m[1].trim() : "planned";
}

export function generateDayPlan(input: PlanInput): DayPlanResult {
  const { persona, conditions, screening, originBaselineHeatIndexC } = input;

  const dayPeakHeatIndexC = input.currentHeatIndexForGapC ?? conditions.heatIndexC;
  const gapC = heatGapC(dayPeakHeatIndexC, originBaselineHeatIndexC);
  const safety = assessSafety(conditions, screening);

  const score = input.yesterday ? scoreFeedback(input.yesterday) : null;
  const adjustment: Adjustment | null = score ? signalToAdjustment(score.signal) : null;
  const adaptationDays = updateAdaptationDays(
    input.priorAdaptationDays,
    score?.adaptationDelta ?? 0,
    input.missedDays ?? 0,
  );

  const window = input.safestWindowLabel ?? defaultWindow(safety.level);
  const windowShort = windowShortLabel(window);

  // --- Hard environmental stop: overrides everything ---
  if (safety.level === "HARD_STOP") {
    return hardStopPlan(input, safety, gapC, adaptationDays, adjustment, window);
  }

  // --- Not enough heat to train: stand the heat programme down honestly rather than
  // prescribe a sweat-in-the-heat session there's no heat for (e.g. a hot-adapted
  // traveller who's moved somewhere cool, or a mild day at home). ---
  if (dayPeakHeatIndexC < HEAT_STIMULUS_FLOOR_C) {
    return standDownPlan(input, safety, gapC, dayPeakHeatIndexC, adaptationDays, adjustment, window);
  }

  // --- Keep-it mode, between sessions: a planned rest day. ---
  if (input.maintenance && !input.maintenance.sessionDue) {
    return maintenanceRestPlan(input.maintenance.nextSessionInDays, safety, gapC, adaptationDays, adjustment, window);
  }

  // --- Otherwise, build from the ramp, then apply caps ---
  let minutes = rampTargetMinutes(persona, adaptationDays, gapC);
  let intensity = pickIntensity(persona, adaptationDays, gapC);

  // Same-day modifier from yesterday's signal (ADVANCE/HOLD already reflected in
  // the higher adaptation-days, so only pull back on REDUCE/ABORT here).
  if (score?.signal === "REDUCE") {
    minutes = Math.round(minutes * 0.6);
    intensity = downshift(intensity);
  } else if (score?.signal === "ABORT") {
    minutes = 0;
    intensity = "REST";
  }

  // Screening caps.
  if (safety.riskTier === "ELEVATED") {
    minutes = Math.round(minutes * 0.7);
    intensity = capIntensity(intensity, "LIGHT");
  } else if (safety.riskTier === "HIGH") {
    minutes = Math.min(minutes, 20);
    intensity = "REST"; // passive only, and clinician-gated
  }

  // Caution gate caps active exposure and keeps it gentle.
  if (safety.level === "CAUTION") {
    minutes = Math.min(minutes, cautionMinutesCap(persona));
    intensity = capIntensity(intensity, "LIGHT");
  }

  minutes = Math.max(0, minutes);

  const keeping = !!input.maintenance;
  const headline = buildHeadline(safety.level, minutes, intensity, persona, keeping);
  const steps = buildSteps(persona, minutes, intensity, safety.level, safety.riskTier, window);
  const cautions = buildCautions(safety, persona, windowShort);
  const rationale = buildRationale({
    persona,
    gapC,
    safetyLevel: safety.level,
    envSummary: safety.environmentalSummary,
    windowShort,
    feedbackNotes: score?.notes ?? [],
    minutes,
    intensity,
    window,
    tripDaysRemaining: input.tripDaysRemaining ?? null,
    keeping,
  });

  return {
    safetyLevel: safety.level,
    riskTier: safety.riskTier,
    exposureMinutesTarget: minutes,
    intensity,
    timeWindow: window,
    headline,
    steps,
    hydration: buildHydration(intensity, safety.level),
    cautions,
    recognition: RECOGNITION,
    rationale,
    adjustmentFromYesterday: adjustment,
    disclaimer: DISCLAIMER,
    gapC,
    adaptationDays,
  };
}

// ---------------------------------------------------------------------------
// Content builders
// ---------------------------------------------------------------------------

function hardStopPlan(
  input: PlanInput,
  safety: ReturnType<typeof assessSafety>,
  gapC: number,
  adaptationDays: number,
  adjustment: Adjustment | null,
  window: string,
): DayPlanResult {
  const cautions = [
    `It's not safe to be active in this heat today — ${safety.environmentalSummary}.`,
  ];
  if (safety.screeningReasons.length > 0) {
    cautions.push(
      `You also flagged: ${safety.screeningReasons.join("; ")}, so taking the day off from the heat matters even more.`,
    );
  }
  cautions.push("Progress doesn't matter more than safety — skipping heat today is the right call.");

  return {
    safetyLevel: "HARD_STOP",
    riskTier: safety.riskTier,
    exposureMinutesTarget: 0,
    intensity: "REST",
    timeWindow: window,
    headline: "Too dangerous for heat exposure today — shelter and cool down.",
    steps: [
      "Stay somewhere cool: air conditioning if you have it, otherwise the shadiest, breeziest spot.",
      "Cool your skin actively: cool (not ice-cold) showers, damp cloths on neck/wrists, a fan.",
      "Sip water steadily through the day; add some electrolytes if you've been sweating.",
      "Avoid exertion and direct sun — no training today, regardless of your goal.",
      `If you want to move, do it ${window}, and keep it brief and easy.`,
    ],
    hydration:
      "Drink to thirst plus a bit more — pale-yellow urine is the target. Include electrolytes if you've been sweating or feel low.",
    cautions,
    recognition: RECOGNITION,
    rationale:
      "The heat-strain numbers are above the safe ceiling, so no amount of goal or progress justifies exposure today. " +
      "The plan is to shelter, cool, and hydrate, and pick the program back up when conditions ease.",
    adjustmentFromYesterday: adjustment,
    disclaimer: DISCLAIMER,
    gapC,
    adaptationDays,
  };
}

/**
 * "Nothing to adapt to today" — the day isn't hot enough for a heat-acclimatization
 * stimulus, so the heat programme stands down instead of faking a session. The wording
 * branches on WHY: a negative gap means the place is genuinely cooler than the body is
 * used to (heat tolerance will gently fade — normal), while a small positive gap just
 * means a mild day. Deliberately gives no cold-exposure advice (a separate, parked
 * domain); it only declines to prescribe heat that isn't there.
 */
function standDownPlan(
  input: PlanInput,
  safety: ReturnType<typeof assessSafety>,
  gapC: number,
  dayPeakHeatIndexC: number,
  adaptationDays: number,
  adjustment: Adjustment | null,
  window: string,
): DayPlanResult {
  const colder = gapC < 0;
  const peak = Math.round(dayPeakHeatIndexC);
  const baseline = Math.round(input.originBaselineHeatIndexC);

  const headline = colder
    ? "It's cooler than your body is used to — no heat training needed today."
    : "Not enough heat to train today — enjoy the mild weather.";

  const rationale = colder
    ? `Today only reaches about ${peak}°C — cooler than the ~${baseline}°C your body is used to, so there's no heat to adapt to right now. Heat tolerance fades gently over a couple of weeks without heat, which is normal; we'll pick the ramp back up when you reach warmer days.`
    : `It only reaches about ${peak}°C today — below the level where heat training does much. Nothing to force: enjoy it, stay generally active, and we'll resume the ramp on the next genuinely hot day.`;

  const steps = [
    "No heat session today — there isn't enough heat to build tolerance.",
    "Stay active for your general fitness if you like — just don't go seeking heat.",
    "Keep hydrating and eating normally.",
    colder
      ? "Heading somewhere hot next? Expect to ease back in — a couple of cool weeks softens heat tolerance."
      : "We'll bring your heat ramp back automatically once the weather turns genuinely hot.",
  ];

  const cautions: string[] = [];
  if (safety.screeningReasons.length > 0) {
    cautions.push(
      `You flagged: ${safety.screeningReasons.join("; ")}. Still worth easing into heat gradually when it returns.`,
    );
  }

  return {
    safetyLevel: safety.level,
    riskTier: safety.riskTier,
    exposureMinutesTarget: 0,
    intensity: "REST",
    timeWindow: window,
    headline,
    steps,
    hydration:
      "Drink to thirst through the day — pale-yellow urine is the target. Nothing special needed in weather this mild.",
    cautions,
    recognition: RECOGNITION,
    rationale,
    adjustmentFromYesterday: adjustment,
    disclaimer: DISCLAIMER,
    gapC,
    adaptationDays,
  };
}

/**
 * Keep-it mode, on a day between sessions: rest. The adaptation holds over a planned
 * gap (MAINTAIN), so there's nothing to gain from heat today. Exposure is 0 — always on
 * the safe side of whatever the overlay would allow.
 */
function maintenanceRestPlan(
  nextSessionInDays: number,
  safety: ReturnType<typeof assessSafety>,
  gapC: number,
  adaptationDays: number,
  adjustment: Adjustment | null,
  window: string,
): DayPlanResult {
  const next = nextSessionInDays <= 1 ? "tomorrow" : `in ${nextSessionInDays} days`;
  return {
    safetyLevel: safety.level,
    riskTier: safety.riskTier,
    exposureMinutesTarget: 0,
    intensity: "REST",
    timeWindow: window,
    headline: `Rest day — your heat tolerance holds. Next keep-it session ${next}.`,
    steps: [
      "No heat session today — a day off between sessions doesn't cost you anything.",
      "Stay active in the cooler hours if you like; just don't go seeking heat.",
      "Keep drinking through the day — pale-yellow urine is the target.",
      `Your next keep-it session is ${next}.`,
    ],
    hydration: "Drink to thirst through the day — pale-yellow urine is the target.",
    cautions: [],
    recognition: RECOGNITION,
    rationale:
      "You've finished the program. Heat tolerance fades slowly without heat, but a session every 2–3 days holds it — so today is a planned rest day, not a missed one.",
    adjustmentFromYesterday: adjustment,
    disclaimer: DISCLAIMER,
    gapC,
    adaptationDays,
  };
}

function buildHeadline(
  level: string,
  minutes: number,
  intensity: Intensity,
  persona: Persona,
  keeping = false,
): string {
  if (minutes <= 0) {
    return "Rest and recover today — no heat exposure.";
  }
  const activityPhrase =
    intensity === "REST"
      ? "passive heat exposure"
      : intensity === "MODERATE"
        ? "light–moderate activity in the heat"
        : "light activity in the heat";
  const prefix = level === "CAUTION" ? "Go gently today: " : "Today: ";
  const goal = keeping
    ? "to keep the heat tolerance you've built"
    : persona === "LEARN_TO_SWEAT"
      ? "to wake up your sweat response"
      : persona === "VACATIONER"
        ? "to feel more functional in the heat"
        : "to build heat tolerance";
  return `${prefix}${minutes} min of ${activityPhrase} ${goal}.`;
}

function buildSteps(
  persona: Persona,
  minutes: number,
  intensity: Intensity,
  level: string,
  riskTier: string,
  window: string,
): string[] {
  if (minutes <= 0) {
    return [
      "Take a rest day from heat exposure.",
      "Keep hydrating and stay cool.",
      "We'll resume the ramp once you're feeling better and conditions allow.",
    ];
  }
  const activity =
    intensity === "MODERATE"
      ? "an easy walk with a few brisker stretches, or light chores"
      : intensity === "LIGHT"
        ? "a relaxed walk or gentle movement"
        : "passive time in the warmth — sitting or gentle movement, no exertion";

  const steps = [
    `Plan your exposure for ${window}.`,
    `Do about ${minutes} minutes of ${activity} — warm enough to start sweating, never to feel unwell.`,
    "Keep water with you and sip throughout.",
    "Cool down actively afterwards — shade or AC, a cool drink, water on your skin — and notice how you feel.",
  ];

  if (persona === "LEARN_TO_SWEAT") {
    steps.splice(1, 0, "Aim to get a light sweat going — that's the signal we're retraining.");
  }
  if (persona === "VACATIONER") {
    steps.push("Time sightseeing/activity for cooler hours and take shade/AC breaks often.");
  }
  if (riskTier !== "NONE") {
    steps.push(
      "Because of your health screening, keep it on the gentle end and stop at the first sign of feeling unwell.",
    );
  }
  if (level === "CAUTION") {
    steps.push("Conditions are on the warm side, so favour shade and keep the pace easy.");
  }
  return steps;
}

function buildHydration(intensity: Intensity, level: string): string {
  const base =
    "Drink water before, during, and after. Target pale-yellow urine — not clear, not dark.";
  if (intensity === "MODERATE" || level === "CAUTION") {
    return `${base} Add electrolytes (a pinch of salt or a sports drink) since you'll be sweating.`;
  }
  return base;
}

function buildCautions(
  safety: ReturnType<typeof assessSafety>,
  persona: Persona,
  windowShort: string,
): string[] {
  const cautions: string[] = [];
  if (safety.environmentalSummary) {
    cautions.push(
      `Heat note: even in your ${windowShort} window, ${safety.environmentalSummary}.`,
    );
  }
  if (safety.screeningReasons.length > 0) {
    cautions.push(
      `You flagged: ${safety.screeningReasons.join("; ")}. Go gentler than you think you need to.`,
    );
  }
  if (safety.riskTier === "HIGH") {
    cautions.push(
      "Your screening puts you at higher heat risk — please check with a clinician before any heat-exposure program, and keep today passive.",
    );
  }
  if (persona === "VACATIONER") {
    cautions.push(
      "Honest note: a few days isn't enough to fully acclimatize — this is about feeling better and staying safe, not finishing adaptation.",
    );
  }
  return cautions;
}

function buildRationale(args: {
  persona: Persona;
  gapC: number;
  safetyLevel: string;
  envSummary: string;
  windowShort: string;
  feedbackNotes: string[];
  minutes: number;
  intensity: Intensity;
  window: string;
  tripDaysRemaining: number | null;
  keeping?: boolean;
}): string {
  const gap = Math.round(args.gapC);
  const gapPhrase =
    gap >= 8
      ? `Where you are now feels about ${gap}°C hotter than your baseline — a big jump, so we start gentle and ramp slowly.`
      : gap >= 3
        ? `Where you are now feels about ${gap}°C hotter than your baseline, so there's real adapting to do.`
        : "The heat here is close to what your body is already used to, so only a light nudge is needed.";

  const personaPhrase = args.keeping
    ? "You've finished the program — now a session every 2–3 days keeps what you built."
    : args.persona === "ACCLIMATIZER"
      ? "We build tolerance over about two weeks, with most of the gains in the first week."
      : args.persona === "LEARN_TO_SWEAT"
        ? "We're gently retraining your sweat response, so even modest warmth with light activity helps — and we ramp slowly."
        : "On a short trip your body can't fully acclimatize, so this optimises for feeling functional: hydration, cooling, and short exposures at the safest times.";

  const feedbackPhrase = args.feedbackNotes.length > 0 ? ` ${args.feedbackNotes.join(" ")}` : "";

  const safetyPhrase =
    args.safetyLevel === "CAUTION" && args.envSummary
      ? ` Conditions are on the warm side — even in your ${args.windowShort} window, ${args.envSummary} — so today is capped and kept gentle.`
      : "";

  const activityWord =
    args.intensity === "REST"
      ? "passive heat exposure"
      : args.intensity === "MODERATE"
        ? "light–moderate activity"
        : "light activity";
  const targetPhrase =
    args.minutes > 0
      ? ` So today's target is ${args.minutes} minutes of ${activityWord} in ${args.window}.`
      : " So today is a rest-and-recover day.";

  return `${gapPhrase} ${personaPhrase}${feedbackPhrase}${safetyPhrase}${targetPhrase}`;
}

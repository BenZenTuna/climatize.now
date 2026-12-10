// Pre-trip mode: preparing at home in the two weeks BEFORE travelling somewhere hot.
//
// The physiology is the heatwave PREPARE phase again: there's no ambient heat at home
// to train in, so short-term heat acclimation uses artificial heat — a hot bath or a
// sauna right after easy exercise — ramped session by session. The dose constants and
// the health gating are shared with heatwave mode (HEATWAVE_PROTOCOL, assessScreening),
// so the safety overlay's screening is reused, never weakened: elevated risk shortens
// and cools the session, high risk withholds it and points to a clinician.
//
// What's new is the calendar: sessions start inside PRETRIP.windowDays of arrival (so
// the gains haven't faded by the time you land), alternate days at first, daily in the
// last week, the last one two days out, and a rest day before travel. Pure functions.

import { assessScreening } from "./safety";
import { HEATWAVE_PROTOCOL, HEAT_STIMULUS_FLOOR_C, PRETRIP } from "./constants";
import type { RiskTier, ScreeningFlags } from "./types";

// The core doesn't know the person's units, so texts carry both.
const both = (c: number) => `${Math.round(c)}°C (${Math.round((c * 9) / 5 + 32)}°F)`;
const bothDelta = (d: number) => `${Math.round(d)}°C (${Math.round((d * 9) / 5)}°F)`;

export type PreTripDayKind = "EARLY" | "SESSION" | "REST" | "TRAVEL_PREP" | "ARRIVE";

/** What kind of day it is, by how many days remain until arrival (0 = arrival day). */
export function preTripDayKind(daysToArrival: number): PreTripDayKind {
  if (daysToArrival <= 0) return "ARRIVE";
  if (daysToArrival > PRETRIP.windowDays) return "EARLY";
  if (daysToArrival < PRETRIP.lastSessionDays) return "TRAVEL_PREP";
  if (daysToArrival <= PRETRIP.dailyFromDays) return "SESSION";
  // Before the daily stretch: every other day, counting from the window's first day.
  return (PRETRIP.windowDays - daysToArrival) % 2 === 0 ? "SESSION" : "REST";
}

/** How many prep sessions the whole window holds (for "session 3 of 10"). */
export function preTripSessionsPlanned(): number {
  let n = 0;
  for (let d = PRETRIP.windowDays; d >= 1; d--) if (preTripDayKind(d) === "SESSION") n++;
  return n;
}

/** One pre-trip check-in, keyed by local date in the store. */
export interface PreTripCheckIn {
  done: boolean;
  unwell: boolean;
}

/**
 * Sessions that count toward the dose ramp: completed sessions, minus two for every
 * session that made you feel unwell (so a bad reaction steps the dose back instead of
 * pushing on). Never negative.
 */
export function preTripDoseSessions(checkIns: PreTripCheckIn[]): number {
  const good = checkIns.filter((c) => c.done && !c.unwell).length;
  const unwell = checkIns.filter((c) => c.unwell).length;
  return Math.max(0, good - 2 * unwell);
}

export type PreTripStage =
  | "NO_PREP_NEEDED"
  | "EARLY"
  | "SESSION"
  | "REST"
  | "TRAVEL_PREP"
  | "UNWELL_REST";

export interface PreTripInput {
  /** Whole days until arrival; ≥ 1 while this mode is active. */
  daysToArrival: number;
  destinationLabel: string;
  /** Expected peak feels-like at the destination around arrival (°C), or null if unknown. */
  destinationPeakC: number | null;
  /** What the body is used to at home (°C heat index). */
  homeBaselineC: number;
  screening: ScreeningFlags;
  /** Sessions counted toward the dose (see preTripDoseSessions). */
  doseSessions: number;
  /** Felt unwell after a session within the last two days. */
  unwellRecently: boolean;
}

export interface PreTripPlan {
  stage: PreTripStage;
  /** Expected destination peak minus the home baseline (°C), or null if unknown. */
  gapC: number | null;
  bathMinutes: number;
  bathTempC: number;
  saunaMinutes: number;
  headline: string;
  steps: string[];
  cautions: string[];
  rationale: string;
  riskTier: RiskTier;
  screeningReasons: string[];
  /** Screening means no unsupervised hot bath/sauna (prep is practical only). */
  withheld: boolean;
}

function clamp01(x: number): number {
  return Math.max(0, Math.min(1, x));
}

const ARRIVAL_STEPS = [
  "Pack light, loose, light-coloured clothes, a hat, and a refillable water bottle.",
  "Plan the first three days there gently — no big hikes or hard training straight away.",
  "On arrival day the app switches to your daily plan for there, starting gently.",
];

/**
 * Today's pre-trip guidance. Order matters: no prep when the trip isn't meaningfully
 * hotter; nothing yet when it's too early; rest the day before travel; rest after a bad
 * reaction; then the screening gate (high risk → no hot sessions), then session vs rest.
 */
export function preTripPlan(input: PreTripInput): PreTripPlan {
  const { tier, reasons } = assessScreening(input.screening);
  const gapC = input.destinationPeakC == null ? null : input.destinationPeakC - input.homeBaselineC;
  const factor = tier === "ELEVATED" ? HEATWAVE_PROTOCOL.elevatedFactor : 1;
  const progress = clamp01(input.doseSessions / PRETRIP.rampSessions);
  const ramp = (start: number, full: number) => Math.round((start + (full - start) * progress) * factor);
  const bathMinutes = ramp(HEATWAVE_PROTOCOL.bathStartMinutes, HEATWAVE_PROTOCOL.bathFullMinutes);
  const saunaMinutes = ramp(HEATWAVE_PROTOCOL.saunaStartMinutes, HEATWAVE_PROTOCOL.saunaFullMinutes);
  const bathTempC = tier === "ELEVATED" ? HEATWAVE_PROTOCOL.bathWarmTempC : HEATWAVE_PROTOCOL.bathHotTempC;
  const dest = input.destinationLabel.split(",")[0];

  const base = {
    gapC,
    bathMinutes: 0,
    bathTempC,
    saunaMinutes: 0,
    cautions: [] as string[],
    riskTier: tier,
    screeningReasons: reasons,
    withheld: false,
  };

  const jump =
    gapC == null
      ? `We couldn't read the weather in ${dest}, so we're assuming it will be hot.`
      : `${dest} should feel up to about ${both(input.destinationPeakC!)} — about ${bothDelta(gapC)} hotter than what your body is used to at home.`;

  // 1. Not meaningfully hotter → nothing to prepare.
  if (
    input.destinationPeakC != null &&
    gapC != null &&
    (gapC < PRETRIP.minGapC || input.destinationPeakC < HEAT_STIMULUS_FLOOR_C)
  ) {
    return {
      ...base,
      stage: "NO_PREP_NEEDED",
      headline: `${dest} won't be much hotter than you're used to — no prep sessions needed.`,
      steps: [
        "Nothing to train for before you go — keep up your normal routine.",
        ...ARRIVAL_STEPS,
      ],
      rationale: `${jump} That's too small a jump to be worth hot baths or sauna sessions. We'll still check the heat each day once you're there.`,
    };
  }

  // 2. Too early — gains made now would fade before arrival.
  if (input.daysToArrival > PRETRIP.windowDays) {
    const startsIn = input.daysToArrival - PRETRIP.windowDays;
    return {
      ...base,
      stage: "EARLY",
      headline: `Prep starts in ${startsIn} day${startsIn === 1 ? "" : "s"} — two weeks before you travel.`,
      steps: [
        "Nothing heat-related yet: adaptation made now would fade before you arrive.",
        "Keep up regular exercise — fitter bodies adapt to heat faster.",
        "Come back when prep starts; the app will have your first session ready.",
      ],
      rationale: `${jump} Heat adaptation built at home fades by roughly a few percent a day, so the useful window is the last two weeks before you go.`,
    };
  }

  // 3. The day before travel — rest.
  if (preTripDayKind(input.daysToArrival) === "TRAVEL_PREP") {
    return {
      ...base,
      stage: "TRAVEL_PREP",
      headline: "You travel tomorrow — no session today. Rest, drink well, and pack for the heat.",
      steps: ARRIVAL_STEPS,
      rationale: `${jump} A rest day before travel lets you arrive fresh; the sessions you've done carry over for days.`,
    };
  }

  // 4. A bad reaction recently → rest and reassess.
  if (input.unwellRecently) {
    return {
      ...base,
      stage: "UNWELL_REST",
      headline: "You felt unwell after a session — rest today and tomorrow.",
      steps: [
        "No bath or sauna today. Drink water with a little salt, eat normally, and rest.",
        "When you restart, we'll step the session back down to a shorter one.",
        "If you fainted, had chest pain, confusion, or a racing heart, see a doctor before any more heat sessions.",
      ],
      cautions: ["Feeling unwell in the heat is a signal to back off, not to push through."],
      rationale: "Artificial heat raises your core temperature and loads your heart; a session that made you feel unwell means the dose was too much for now.",
    };
  }

  // 5. High risk → no unsupervised hot bath/sauna.
  if (tier === "HIGH") {
    return {
      ...base,
      stage: preTripDayKind(input.daysToArrival) === "SESSION" ? "SESSION" : "REST",
      withheld: true,
      headline: "Prepare for the heat gently — and check with a clinician first.",
      steps: [
        "Because of your health screening, don't start hot baths or saunas on your own — check with a clinician first; they raise your core temperature and load your heart.",
        "Ask them too about your medicines in the heat (some change how you sweat or handle fluids).",
        ...ARRIVAL_STEPS,
      ],
      cautions: [
        `You flagged: ${reasons.join("; ")}. In a hot place this raises your risk, so preparation is about planning and safety, not pushing heat.`,
      ],
      rationale: `${jump} Short-term heat acclimation normally uses hot baths or saunas before travel. Your screening puts you at higher risk from that load, so we hold it back and focus on arriving well prepared.`,
    };
  }

  // 6. A rest day between sessions.
  if (preTripDayKind(input.daysToArrival) === "REST") {
    return {
      ...base,
      stage: "REST",
      headline: "Rest day — next prep session tomorrow.",
      steps: [
        "No bath or sauna today; a day between the first sessions helps you recover.",
        "Normal exercise is fine — easy to moderate.",
      ],
      rationale: `${jump} The first week alternates session and rest days; the last week before you go is daily.`,
    };
  }

  // 7. A session day.
  const steps = [
    `After 20–30 min of easy exercise (a brisk walk, an easy jog or bike ride), get into a ${both(bathTempC)} bath up to your chest for about ${bathMinutes} min — or sit in a sauna for about ${saunaMinutes} min.`,
    "Warm through until you're sweating freely — never to feeling faint, dizzy, or unwell. Get out early if you do.",
    "Cool down gently afterwards and rehydrate with water plus a little salt (with food or a sports drink).",
    "Tick it off below — the next session builds on it.",
  ];
  const cautions = [
    "Don't use a sauna or hot bath after alcohol, and skip a session if you already feel unwell or dehydrated.",
  ];
  if (tier === "ELEVATED") {
    steps.splice(
      3,
      0,
      `Because you flagged ${reasons.join("; ")}, keep it shorter and cooler than you think you need, and stop at the first sign of feeling unwell.`,
    );
    cautions.unshift(`You flagged: ${reasons.join("; ")}. Don't do heat sessions alone.`);
  }
  return {
    ...base,
    stage: "SESSION",
    bathMinutes,
    saunaMinutes,
    headline: `Today: about ${bathMinutes} min in a ${both(bathTempC)} bath (or ${saunaMinutes} min in a sauna) after easy exercise.`,
    steps,
    cautions,
    rationale: `${jump} A short course of hot baths or sauna sessions in the last two weeks before you go starts the same changes the heat would (more and earlier sweating, more blood volume), so the first days there are easier. It doesn't replace easing in once you arrive.`,
  };
}

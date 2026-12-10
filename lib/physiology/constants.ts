// Named physiology constants. Each safety threshold cites a source. These are
// best-effort starting points and are meant to be reviewed by a clinician before
// any real-world use (see open-questions.md, Q1). Keep them here, named and
// tunable — never inline magic numbers into the logic.

import type { RecognitionGuidance } from "./types";

// ---------------------------------------------------------------------------
// Heat Index category bands, expressed in °C.
// Source: US National Weather Service (Weather Prediction Center) Heat Index.
//   80°F = 26.7°C · 90°F = 32.2°C · 103°F = 39.4°C · 125°F = 51.7°C
// ---------------------------------------------------------------------------
export const HEAT_INDEX_BANDS_C = {
  CAUTION: 26.7, // 80°F
  EXTREME_CAUTION: 32.2, // 90°F
  DANGER: 39.4, // 103°F
  EXTREME_DANGER: 51.7, // 125°F
} as const;

// ---------------------------------------------------------------------------
// WBGT flag thresholds (°C).
// Source: ACSM position stand on exertional heat illness; US Army WBGT flags.
//   ~28°C approaches "very high / cease"; ~31°C is the black-flag cease point.
// ---------------------------------------------------------------------------
export const WBGT_C = {
  HIGH: 28.0,
  BLACK: 31.0,
} as const;

// ---------------------------------------------------------------------------
// Wet-bulb thresholds (°C).
// Context: theoretical human survivability limit ~35°C; empirical critical limit
// for YOUNG, HEALTHY adults ~31°C (Vecellio et al., 2022, J Appl Physiol). Because
// this product may be used by older or vulnerable people, the hard ceiling is set
// conservatively well below those limits.
// ---------------------------------------------------------------------------
export const WET_BULB_C = {
  CAUTION: 25.0,
  HARD_STOP: 28.0,
} as const;

// HARD_STOP: above any of these, NO active exposure is ever prescribed — shelter
// and active cooling only, regardless of goal or progress (brief §3, §4).
export const HARD_STOP = {
  wetBulbC: WET_BULB_C.HARD_STOP, // 28.0
  heatIndexC: HEAT_INDEX_BANDS_C.DANGER, // 39.4
  wbgtC: WBGT_C.BLACK, // 31.0
} as const;

// CAUTION: at/above any of these, scale back to gentle, passive-leaning exposure.
export const CAUTION = {
  wetBulbC: WET_BULB_C.CAUTION, // 25.0
  heatIndexC: HEAT_INDEX_BANDS_C.EXTREME_CAUTION, // 32.2
  wbgtC: WBGT_C.HIGH, // 28.0
} as const;

// For ELEVATED-risk users we lower the environmental gates by this many °C; HIGH
// risk lowers them by 1.5× this.
export const ELEVATED_RISK_TIGHTEN_C = 2.0;

// A fan cools by moving air over sweaty skin, so whether it still helps depends on
// BOTH air temperature AND humidity — and counter-intuitively, a fan keeps helping
// to a HIGHER air temperature when the air is HUMID (moving air still drives
// evaporation from wet skin) and stops helping — even adds heat / speeds dehydration
// — at a LOWER air temperature when the air is HOT and DRY (it then adds convective
// heat faster than it aids the little sweat that dry air already evaporates). So the
// "is a fan still useful?" air-temperature limit SLIDES with humidity between these
// two anchors, interpolated over the RH band below.
// Source: Jay et al. and Morris et al. (biophysical modelling + human trials: fans
// beneficial in warm-humid heat, detrimental in very-hot-dry heat, esp. older
// adults); US CDC/EPA excessive-heat guidance; WHO advice on fan use in heatwaves.
export const FAN_LIMIT_AIR_TEMP_C = {
  DRY: 35, // ~95°F: in dry air a fan stops reliably helping near skin temperature
  HUMID: 40, // ~104°F: in humid air a fan still helps well past skin temperature
} as const;
export const FAN_LIMIT_RH_PCT = {
  DRY: 30, // at/below this RH, use the DRY air-temperature limit
  HUMID: 60, // at/above this RH, use the HUMID air-temperature limit
} as const;

// Overnight recovery. Heat acclimatization and heat-illness recovery both depend on
// the body shedding heat overnight; humidity (a high dew point) keeps nights warm
// and sticky so they never cool, wrecking sleep and recovery — a leading driver of
// heat-wave harm. A "warm night" starts at WARM_HEAT_INDEX; a night is judged
// oppressively humid ("won't cool off") at/above MUGGY_WET_BULB. (The CAUTION 26.7
// and EXTREME_CAUTION 32.2 heat-index bands mark poor / dangerous nights.)
// Source: warm-night ("tropical night") heat-mortality literature; sleep-in-heat and
// nocturnal-heat physiology (e.g. 2003 European heatwave analyses).
export const OVERNIGHT_C = {
  WARM_HEAT_INDEX: 23, // overnight-min feels-like at/above this = a "warm" night
  MUGGY_WET_BULB: 20, // wet-bulb at/above this ≈ dew point ~20°C = oppressively humid
} as const;

// When picking the "good window to be outside", an hour counts as part of the cool
// block if its heat index is within this many °C of the period's COOLEST hour — so
// the window hugs the genuinely cooler stretch (e.g. 8–10pm) instead of the whole
// morning/evening. On a genuinely cool day the comfortable floor (HEAT_INDEX_BANDS_C
// .CAUTION) keeps the window from being needlessly tight.
export const WINDOW_COMFORT_BAND_C = 3;

// Below this day-peak "feels-like" (heat index, °C) there simply isn't enough heat to
// drive a heat-acclimatization stimulus (which needs a genuinely raised core
// temperature). So instead of prescribing a heat session it can't deliver — telling
// someone to "sweat in the heat" in a 12°C city, or ramping a heat programme UP when
// a hot-adapted traveller moves somewhere cool — the engine STANDS THE HEAT PROGRAMME
// DOWN for the day and says so honestly. It is deliberately the NWS "Caution" line
// (26.7°C / 80°F): below it there's no heat-illness-relevant load to train against.
// NOTE: this is NOT cold adaptation — that's a separate, parked domain (open-questions
// Q6b). It only declines to fake a heat session when there's no heat. Tunable; pending
// the same clinician review as the other thresholds (Q1).
export const HEAT_STIMULUS_FLOOR_C = HEAT_INDEX_BANDS_C.CAUTION; // 26.7°C / 80°F

// ---------------------------------------------------------------------------
// Outdoor-air advisories (air quality + UV). ADDITIVE and ADVISORY ONLY — they
// inform the user about the OTHER hazards of being outside (pollution, sun) that
// bracket a heat session, but they do NOT gate the safety overlay (heat remains the
// only thing that hard-stops a plan; wiring AQI/UV into the overlay would need its own
// threshold review — see open-questions Q1). These are STANDARD published breakpoints,
// not novel numbers: US EPA AirNow AQI categories, and the WHO Global Solar UV Index.
// ---------------------------------------------------------------------------

// Session-prep thresholds (what-to-wear + hydration planner). Guidance, not safety gates —
// they decide when the copy adds electrolytes / heavier sun protection. General
// evidence-informed defaults (ACSM/CDC hydration guidance); tunable, pending Q1.
export const SESSION_PREP = {
  // Sip-during guidance kicks in for sessions longer than this (min); shorter = a few sips.
  SIP_SCHEDULE_MIN: 20,
  // Electrolytes advised once a session is at least this long (min) — meaningful sweat loss.
  ELECTROLYTE_MIN: 45,
} as const;

// US EPA AQI category lower bounds (the AQI is a 0–500+ index; these are the breakpoints
// between named categories). Source: US EPA "Air Quality Index (AQI) Basics", AirNow.
export const US_AQI_BANDS = {
  MODERATE: 51, // 51–100  Moderate
  SENSITIVE: 101, // 101–150 Unhealthy for Sensitive Groups
  UNHEALTHY: 151, // 151–200 Unhealthy
  VERY_UNHEALTHY: 201, // 201–300 Very Unhealthy
  HAZARDOUS: 301, // 301+    Hazardous
} as const;

// WHO Global Solar UV Index category lower bounds. Source: WHO "Global Solar UV Index:
// A Practical Guide" (2002). Exercise sun-protection advice keys off these.
export const UV_INDEX_BANDS = {
  MODERATE: 3, // 3–5   Moderate
  HIGH: 6, // 6–7   High
  VERY_HIGH: 8, // 8–10  Very high
  EXTREME: 11, // 11+   Extreme
} as const;

// ---------------------------------------------------------------------------
// Adaptation program parameters.
// Heat acclimatization: ~7–14 days, most gains in week one; the daily stimulus is
// roughly 60–90 min of raised core temperature; adaptation DECAYS without exposure
// (noticeable within ~a week). (Brief §3.)
//
// Per persona: the FULL daily dose (minutes) and how many effective adaptation-days
// the ramp takes to reach it. We aim the full dose into the 60–90 min stimulus band
// for genuine acclimatizers, a gentler 60 for sweat-retraining, and a conservative
// 35 for vacationers (damage control — full adaptation isn't possible in a few days).
// ---------------------------------------------------------------------------
export const PERSONA_PROGRAM = {
  ACCLIMATIZER: { fullDoseMinutes: 75, rampDays: 8 },
  LEARN_TO_SWEAT: { fullDoseMinutes: 60, rampDays: 14 },
  VACATIONER: { fullDoseMinutes: 35, rampDays: 4 },
  // HEATWAVE_READY runs on its own heatwave module (detect → prepare → cope), not
  // the ambient-exposure ramp, but it still flows through the shared engine, so it
  // needs an entry. Values mirror a short, damage-control ramp (like the vacationer).
  HEATWAVE_READY: { fullDoseMinutes: 45, rampDays: 6 },
} as const;

// How the daily target ramps from a gentle start to the full dose. The starting
// dose is a FRACTION of the full dose set by how big the origin↔current heat gap
// is — a bigger gap starts lower, stretches the ramp, and climbs more gradually.
export const RAMP = {
  startFractionSmallGap: 0.6, // tiny gap → begin at 60% of the full dose
  startFractionLargeGap: 0.3, // huge gap → begin at 30%
  gapPenaltyLowC: 2, // heat gap at/below this °C → no penalty
  gapPenaltyHighC: 18, // heat gap at/above this °C → full penalty
  largeGapRampStretch: 0.4, // a full-penalty gap lengthens the ramp by up to 40%
  largeGapCurve: 0.5, // …and makes the early climb more gradual (concave)
  decayPerMissedDay: 0.5, // adaptation-days lost per fully-missed day
} as const;

// ---------------------------------------------------------------------------
// Heatwave mode (for people in a MILD climate facing a sudden heat spike they're
// not adapted to). What makes a temperate-zone heatwave dangerous is the ANOMALY
// relative to what locals are used to, not an absolute temperature — an
// unacclimatized population plus no cooling infrastructure is why these waves are
// the deadliest kind (2003 Europe; 2021 Pacific-NW heat dome). So a "heatwave day"
// here is judged BOTH in absolute terms AND relative to the local recent baseline.
// This makes the detection self-correcting: for someone already living in a hot
// climate the anomaly is small, so their normal hot day is not flagged as a wave.
// ---------------------------------------------------------------------------
export const HEATWAVE = {
  absoluteFloorC: 30, // a day's peak feels-like must reach this to count as a wave day
  anomalyC: 8, // …AND be this many °C above the local recent baseline
  minRunDays: 2, // a future run of ≥ this many consecutive hot days = an incoming wave
  prepareHorizonDays: 10, // only look this far ahead for an incoming wave
} as const;

// Short-term heat acclimation via ARTIFICIAL heat, for the days BEFORE the wave —
// because in a mild climate there's no ambient heat to train in yet. The strongest
// practical evidence is post-exercise hot-water immersion (a ~40°C bath for ~40 min
// right after easy exercise, daily, lowers resting + exercising core temperature in
// temperate-dwelling people — Zurawlew et al. 2016/2018); sauna bathing is an
// equivalent, culturally-natural route in the Nordics (Scoon et al. 2007). The dose
// ramps from a gentle start toward the full dose as the wave approaches (progress is
// driven by days-until-wave, so it needs no logs). Screening tightens or withholds
// it, since sauna/hot baths raise core temperature and load the heart.
export const HEATWAVE_PROTOCOL = {
  rampDays: 6, // ramp the artificial-heat dose to full over ~this many pre-wave days
  bathStartMinutes: 15,
  bathFullMinutes: 40, // Zurawlew protocol: ~40 min
  bathHotTempC: 40, // Zurawlew protocol: 40°C
  bathWarmTempC: 38, // gentler bath temperature for elevated-risk users
  saunaStartMinutes: 8,
  saunaFullMinutes: 20,
  elevatedFactor: 0.7, // elevated-risk users get a shorter, gentler session
} as const;

// ---------------------------------------------------------------------------
// After the program: keeping the adaptation ("maintenance"), and coming back.
// Heat acclimatization decays without heat — roughly 2.5% of the gains per day
// without exposure, faster for some markers — but it is HELD by intermittent
// exposure, and re-induction after a lapse is quicker than the first time.
// Sources: Pandolf 1998, "Time course of heat acclimation and its decay" (Int J
// Sports Med 19 Suppl 2); Daanen, Racinais & Périard 2018, "Heat acclimation decay
// and re-induction: a systematic review and meta-analysis" (Sports Med 48).
// Tunable, pending the same clinician review as the other thresholds (Q1).
// ---------------------------------------------------------------------------
export const MAINTAIN = {
  // A keep-it session is due once this many days have passed since the last one —
  // the "every 2–3 days" rhythm (a session, a rest day, then the next session).
  sessionEveryDays: 2,
  // Planned rest days between keep-it sessions don't count as missed: a day without a
  // session only decays the running total once the gap since the last session reaches this.
  decayAfterGapDays: 3,
  // No check-in and no visit for this many days → the app greets you with a
  // "welcome back" choice instead of silently carrying on.
  lapseDays: 7,
} as const;

// ---------------------------------------------------------------------------
// Pre-trip mode: preparing at home BEFORE flying somewhere hot. Same physiology as the
// heatwave prepare phase — there's no ambient heat at home to train in, so short-term
// heat acclimation uses ARTIFICIAL heat (post-exercise hot bath / sauna, dose constants
// shared with HEATWAVE_PROTOCOL). Timing: start within the last ~2 weeks so the gains
// haven't faded by arrival, build the dose session by session, and finish 1–2 days
// before travel. Sources: Racinais et al. 2015 consensus, "Consensus recommendations on
// training and competing in the heat" (Br J Sports Med 49); Zurawlew et al. 2016;
// Scoon et al. 2007. Tunable, pending clinician review (Q1) — the sauna/hot-bath
// contraindications especially.
// ---------------------------------------------------------------------------
export const PRETRIP = {
  windowDays: 14, // prep sessions begin this many days before arrival
  dailyFromDays: 7, // alternate days before this point, daily sessions from here on
  lastSessionDays: 2, // the last session is 2 days out; the day before travel is a rest day
  rampSessions: 5, // the artificial-heat dose reaches full after this many completed sessions
  minGapC: 4, // a destination less than this much hotter than home needs no prep sessions
} as const;

// Recognition guidance shipped with EVERY plan (brief §4).
export const RECOGNITION: RecognitionGuidance = {
  heatExhaustion: [
    "Heavy sweating; cool, pale or clammy skin",
    "Headache, dizziness, or feeling faint",
    "Nausea, weakness, or muscle cramps",
    "Fast, weak pulse",
  ],
  heatStroke: [
    "Hot, red skin — sweating may have STOPPED",
    "Confusion, slurred speech, or agitation",
    "Very high body temperature (≈ 40°C / 104°F or above)",
    "Fainting or loss of consciousness",
  ],
  stopNow: [
    "Confusion, fainting, or a seizure",
    "Skin hot and dry, or you've stopped sweating despite the heat",
    "Repeated vomiting, or you can't keep fluids down",
    "Symptoms that worsen or don't ease within ~30 minutes of cooling and rest",
  ],
};

export const DISCLAIMER =
  "This is wellbeing guidance — not a medical device, and not medical advice. It can't diagnose or treat any condition. If you feel unwell, stop, cool down, and seek help.";

// Browser-side program logic. Fetches weather directly from the user's browser and
// runs the (pure, tested) physiology engine on the client. No server, no storage.
// The running adaptation total is derived by REPLAYING the stored logs, so we never
// need to persist computed plans.

import {
  fetchMultiDayForecast,
  fetchCurrentConditions,
  fetchAirQuality,
  fetchSeasonalNormalC,
  pickWindowAnchor,
  findGoodWindows,
  coolChartSpans,
  heatwaveNormalHeatIndexC,
  skyKindFromWmo,
  dominantDaySky,
  ORIGIN_BAND_HEAT_INDEX_C,
} from "./weather/open-meteo";
import type { MultiDayForecast, SafestWindow, WindowDisplay, HourPoint, SkyKind } from "./weather/open-meteo";
export type { WindowDisplay } from "./weather/open-meteo";
import { generateDayPlan } from "./physiology/plan-engine";
import { assessScreening, evaluateEnvironment } from "./physiology/safety";
import { restOfDayGuidance, type RestOfDayGuidance } from "./physiology/recovery";
import { overnightRecoveryGuidance, type OvernightGuidance } from "./physiology/overnight";
import { humidityFact, type HumidityFact } from "./physiology/humidity";
import { airQualityFact, uvFact, type AirQualityFact, type UvFact } from "./physiology/air";
import { seasonalContext, type SeasonalContext } from "./physiology/seasonal";
import {
  clothingGuidance,
  hydrationSchedule,
  type ClothingGuidance,
  type HydrationPlan,
} from "./physiology/session-prep";
import {
  detectHeatwave,
  isHeatwaveDay,
  heatwavePreparePlan,
  heatwaveCopePlan,
  type HeatwaveDetection,
  type HeatwavePreparePlan,
  type HeatwaveCopePlan,
} from "./physiology/heatwave";
import { HEAT_INDEX_BANDS_C, HEATWAVE } from "./physiology/constants";
import {
  scoreFeedback,
  updateAdaptationDays,
  personaRampDays,
} from "./physiology/acclimatization";
import type { AppState, StoredLog } from "./store";
import type {
  DailyFeedback,
  DayPlanResult,
  HeatConditions,
  Intensity,
  Persona,
  SafetyLevel,
  Units,
} from "./physiology/types";

function toFeedback(l: StoredLog): DailyFeedback {
  return {
    completedExposure: l.completedExposure,
    sweatResponse: l.sweatResponse,
    perceivedExertion: l.perceivedExertion,
    sleepQuality: l.sleepQuality,
    thirst: l.thirst,
    overallFeeling: l.overallFeeling,
    headache: l.headache,
    dizziness: l.dizziness,
    nausea: l.nausea,
    redFlag: l.redFlag,
  };
}

export function tightenFor(state: AppState): number {
  const tier = assessScreening(state.screening).tier;
  return tier === "HIGH" ? 3 : tier === "ELEVATED" ? 2 : 0;
}

function originBaseline(state: AppState): number {
  if (state.origin.baselineHeatIndexC != null) return state.origin.baselineHeatIndexC;
  if (state.origin.band && ORIGIN_BAND_HEAT_INDEX_C[state.origin.band] != null) {
    return ORIGIN_BAND_HEAT_INDEX_C[state.origin.band];
  }
  return ORIGIN_BAND_HEAT_INDEX_C.TEMPERATE;
}

/** Replay the logs to get the running adaptation-days total before `uptoDay`. */
export function adaptationAfter(state: AppState, uptoDay: number): number {
  let a = 0;
  for (let d = 0; d < uptoDay; d++) {
    const log = state.logs[d];
    a = log
      ? updateAdaptationDays(a, scoreFeedback(toFeedback(log)).adaptationDelta, 0)
      : updateAdaptationDays(a, 0, 1); // missed day → decay
  }
  return a;
}

function tripDaysRemaining(state: AppState): number | null {
  if (state.persona !== "VACATIONER" || !state.tripEndISO) return null;
  const end = new Date(state.tripEndISO).getTime();
  return Math.max(0, Math.ceil((end - Date.now()) / 86_400_000));
}

/**
 * The program day derived from the real calendar (day 0 = the start date), plus a
 * test-only `dayOffset`. So skipping real days naturally registers as missed days
 * (decay) when the logs are replayed.
 */
export function currentProgramDay(state: AppState): number {
  const startOfDay = (d: Date) =>
    new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const elapsed = Math.round(
    (startOfDay(new Date()) - startOfDay(new Date(state.startISO))) / 86_400_000,
  );
  return Math.max(0, elapsed + (state.dayOffset ?? 0));
}

/**
 * The safest window the user can still act on today: only hours at/after "now",
 * spilling into tomorrow morning if today is nearly over. Shared by the Today and
 * program views so "today" reads the same on both.
 */
function pickUpcomingWindow(mdf: MultiDayForecast, tighten: number): SafestWindow {
  const today = mdf.days[0];
  let pool = today.hours.filter((h) => h.time >= mdf.now.time);
  if (pool.length < 3 && mdf.days[1]) pool = [...pool, ...mdf.days[1].hours];
  if (pool.length === 0) pool = today.hours;
  return pickWindowAnchor(pool, tighten);
}

function findUpcomingGoodWindows(mdf: MultiDayForecast, tighten: number): WindowDisplay[] {
  const today = mdf.days[0];
  let pool = today.hours.filter((h) => h.time >= mdf.now.time);
  if (pool.length < 3 && mdf.days[1]) pool = [...pool, ...mdf.days[1].hours];
  if (pool.length === 0) pool = today.hours;
  return findGoodWindows(pool, tighten);
}

function labelHour(hour: number): string {
  const period = hour < 12 ? "am" : "pm";
  const hr = hour % 12 === 0 ? 12 : hour % 12;
  return `around ${hr}${period}`;
}

/**
 * What's left of TODAY's heat, for the rest-of-day recovery advice: the peak
 * feels-like and air temp over the hours still ahead, and roughly when it stops
 * being caution-warm. Looks only at hours at/after "now" so it tracks the day down.
 */
function computeRestOfDay(mdf: MultiDayForecast): {
  guidance: RestOfDayGuidance;
  peakFeelsLikeC: number;
} {
  const remaining = mdf.days[0].hours.filter((h) => h.time >= mdf.now.time);
  const pool = remaining.length ? remaining : [mdf.now];
  const peakFeelsLikeC = Math.max(...pool.map((h) => h.conditions.heatIndexC));
  // Humidity at the hottest-AIR hour drives the fan caveat, so read them together.
  const hottestAir = pool.reduce((a, b) => (b.conditions.tempC > a.conditions.tempC ? b : a));
  const hotHours = pool.filter((h) => h.conditions.heatIndexC >= HEAT_INDEX_BANDS_C.CAUTION);
  const lastHot = hotHours.length ? hotHours[hotHours.length - 1] : null;
  const guidance = restOfDayGuidance({
    peakHeatIndexC: peakFeelsLikeC,
    peakAirTempC: hottestAir.conditions.tempC,
    peakAirHumidityPct: hottestAir.conditions.humidityPct,
    hotUntil: lastHot ? labelHour(lastHot.hour) : null,
  });
  return { guidance, peakFeelsLikeC };
}

/**
 * The coming NIGHT's recovery outlook: walk forward from "now" to the first upcoming
 * run of night-band hours (8pm–7am) and read the coolest moment — how far it drops
 * (heat index + air temp) and whether it stays muggy (wet-bulb). Returns null when
 * there isn't enough night ahead to say anything useful (e.g. late morning).
 */
function computeOvernight(
  mdf: MultiDayForecast,
): { guidance: OvernightGuidance; lowFeelsLikeC: number } | null {
  const forward = [...mdf.days[0].hours, ...(mdf.days[1]?.hours ?? [])].filter(
    (h) => h.time >= mdf.now.time,
  );
  const isNight = (h: HourPoint) => h.hour >= 20 || h.hour <= 7;
  const start = forward.findIndex(isNight);
  if (start === -1) return null;
  const night: HourPoint[] = [];
  for (let i = start; i < forward.length && isNight(forward[i]); i++) night.push(forward[i]);
  if (night.length < 2) return null;

  const coolest = night.reduce((a, b) =>
    b.conditions.heatIndexC < a.conditions.heatIndexC ? b : a,
  );
  const guidance = overnightRecoveryGuidance({
    minHeatIndexC: coolest.conditions.heatIndexC,
    minAirTempC: coolest.conditions.tempC,
    coolestWetBulbC: coolest.conditions.wetBulbC,
    coolestAround: labelHour(coolest.hour),
  });
  return { guidance, lowFeelsLikeC: coolest.conditions.heatIndexC };
}

// ---------------------------------------------------------------------------
// Today
// ---------------------------------------------------------------------------

/** Today's full-day feels-like curve (24 hourly values) for the heat-curve chart. */
export interface HeatCurve {
  feelsC: number[]; // length 24, index = local hour; raw °C (chart converts for display)
  levels: SafetyLevel[]; // length 24, index = local hour; the hour's safety verdict (for the scrubber)
  windows: [number, number][]; // cool-window hour spans to shade [startHour, endHour]
  nowHour: number; // 0–23
  sky: SkyKind[]; // length 24, index = local hour; forecast sky category for the icons
}

/** One upcoming day in the heatwave outlook strip. */
export interface HeatwaveForecastPoint {
  label: string; // "Today" | "Fri" | …
  peakFeelsLikeC: number;
  isHot: boolean; // a heatwave day for this person (absolute + anomaly gates)
}

/**
 * The heatwave view — only set for the HEATWAVE_READY persona. Carries the detection
 * plus whichever plan the phase calls for (PREPARE → artificial-heat protocol,
 * ONGOING → coping guidance; both null when NONE), the robust local "normal" the
 * anomaly is measured against, and a short forecast strip for context.
 */
export interface HeatwaveTodayData {
  detection: HeatwaveDetection;
  prepare: HeatwavePreparePlan | null;
  cope: HeatwaveCopePlan | null;
  /** The place's robust "normal daily high" (median of a long recent window), °C. */
  baselineC: number;
  forecast: HeatwaveForecastPoint[];
}

export interface TodayView {
  programDay: number;
  plan: DayPlanResult;
  current: HeatConditions;
  currentLabel: string;
  windKmh: number; // current wind speed for the hero
  goodWindows: WindowDisplay[]; // morning + evening slots with time ranges and temps
  heatCurve: HeatCurve; // today's hour-by-hour feels-like curve
  windowConditions: HeatConditions;
  peakFeelsLikeC: number; // the day's hottest heat index
  timingMatters: boolean; // false when the whole day is comfortable → "go whenever"
  humidity: HumidityFact; // plain-language read of the current humidity
  airQuality: AirQualityFact | null; // outdoor air-quality advisory (null if unavailable)
  uv: UvFact | null; // UV / sun-protection advisory (null if unavailable)
  seasonal: SeasonalContext | null; // how today compares to the seasonal normal (null if unavailable)
  clothing: ClothingGuidance; // what to wear for today's session (conditions-specific)
  hydration: HydrationPlan; // concrete pre/during/post fluid schedule for the session
  nowSafetyLevel: SafetyLevel; // how dangerous it is RIGHT NOW (vs the safe window)
  restOfDay: RestOfDayGuidance; // how to spend the rest of today (with/without AC)
  restOfDayPeakFeelsLikeC: number; // peak feels-like over the hours still ahead
  overnight: OvernightGuidance | null; // the coming night's recovery outlook (humidity-aware)
  overnightLowFeelsLikeC: number | null; // the coolest feels-like the night reaches
  yesterdayTargetMinutes: number | null;
  heatwave: HeatwaveTodayData | null; // set only for the HEATWAVE_READY persona
  originInfo: OriginInfo | null; // the home/origin city + its live temperature (travel personas)
  units: Units;
}

/** The home/origin the user is adapting FROM — its live temperature vs. here. */
export interface OriginInfo {
  label: string;
  nowTempC: number | null; // live current air temp at the origin (null if band-only)
  nowFeelsLikeC: number | null;
  baselineC: number; // the frozen "what your body is used to" baseline
}

/**
 * The origin city's live conditions for the "coming from" strip. Only for a genuine
 * different-location origin (fetches its current temperature); a band-only origin falls
 * back to the typical baseline; same-as-here (e.g. the heatwave persona) → null.
 */
async function computeOriginInfo(state: AppState): Promise<OriginInfo | null> {
  const o = state.origin;
  const baselineC = originBaseline(state);
  const sameAsHere = o.lat === state.current.lat && o.lon === state.current.lon;
  if (o.lat != null && o.lon != null && !sameAsHere) {
    const cur = await fetchCurrentConditions(o.lat, o.lon).catch(() => null);
    return {
      label: o.label,
      nowTempC: cur?.tempC ?? null,
      nowFeelsLikeC: cur?.apparentTempC ?? null,
      baselineC,
    };
  }
  if ((o.lat == null || o.lon == null) && o.band) {
    return { label: o.label, nowTempC: null, nowFeelsLikeC: null, baselineC };
  }
  return null;
}

/**
 * The heatwave view for the HEATWAVE_READY persona (null otherwise). Reads each
 * forecast day's PEAK feels-like and classifies the run relative to `referenceC` — a
 * robust "normal daily high" for this place (median of a long recent window) so that a
 * wave already in progress can't quietly redefine normal upward and hide itself.
 */
function computeHeatwave(
  mdf: MultiDayForecast,
  state: AppState,
  referenceC: number,
): HeatwaveTodayData | null {
  if (state.persona !== "HEATWAVE_READY") return null;
  const baselineC = referenceC;
  const hwDays = mdf.days.map((d, i) => ({
    peakHeatIndexC: d.peak.heatIndexC,
    label: i === 0 ? "Today" : fmtWeekday(d.date),
  }));
  const detection = detectHeatwave(hwDays, baselineC);
  const forecast: HeatwaveForecastPoint[] = hwDays.slice(0, 8).map((d) => ({
    label: d.label,
    peakFeelsLikeC: d.peakHeatIndexC,
    isHot: isHeatwaveDay(d.peakHeatIndexC, baselineC),
  }));
  return {
    detection,
    prepare: detection.phase === "PREPARE" ? heatwavePreparePlan(detection, state.screening) : null,
    cope: detection.phase === "ONGOING" ? heatwaveCopePlan(detection, state.screening) : null,
    baselineC,
    forecast,
  };
}

/**
 * Today's hour-by-hour feels-like curve (all 24 hours, index = local hour) plus the
 * recommended cool-window spans and the current hour — for the heat-curve chart.
 * Any gaps are filled forward/back so the line stays continuous.
 */
function buildHeatCurve(mdf: MultiDayForecast, tighten: number, timingMatters: boolean): HeatCurve {
  const today = mdf.days[0];
  const raw = new Array<number | null>(24).fill(null);
  for (const p of today.hours) {
    if (p.hour >= 0 && p.hour < 24) raw[p.hour] = p.conditions.heatIndexC;
  }
  let last: number | null = null;
  for (let i = 0; i < 24; i++) {
    if (raw[i] != null) last = raw[i];
    else raw[i] = last;
  }
  let next: number | null = null;
  for (let i = 23; i >= 0; i--) {
    if (raw[i] != null) next = raw[i];
    else raw[i] = next;
  }
  const feelsC = raw.map((v) => v ?? 25);

  // Per-hour WMO weather code → sky category, gap-filled the same way, for the icons.
  const rawCode = new Array<number | null>(24).fill(null);
  for (const p of today.hours) {
    if (p.hour >= 0 && p.hour < 24 && p.weatherCode != null) rawCode[p.hour] = p.weatherCode;
  }
  let lastCode: number | null = null;
  for (let i = 0; i < 24; i++) {
    if (rawCode[i] != null) lastCode = rawCode[i];
    else rawCode[i] = lastCode;
  }
  let nextCode: number | null = null;
  for (let i = 23; i >= 0; i--) {
    if (rawCode[i] != null) nextCode = rawCode[i];
    else rawCode[i] = nextCode;
  }
  const sky = rawCode.map((c) => skyKindFromWmo(c));

  // Per-hour safety verdict (for the touch/hover scrubber's readout), gap-filled the
  // same way so every hour has a level even where the forecast had a hole.
  const rawLevel = new Array<SafetyLevel | null>(24).fill(null);
  for (const p of today.hours) {
    if (p.hour >= 0 && p.hour < 24) rawLevel[p.hour] = evaluateEnvironment(p.conditions, tighten).level;
  }
  let lastLevel: SafetyLevel | null = null;
  for (let i = 0; i < 24; i++) {
    if (rawLevel[i] != null) lastLevel = rawLevel[i];
    else rawLevel[i] = lastLevel;
  }
  let nextLevel: SafetyLevel | null = null;
  for (let i = 23; i >= 0; i--) {
    if (rawLevel[i] != null) nextLevel = rawLevel[i];
    else rawLevel[i] = nextLevel;
  }
  const levels = rawLevel.map((l) => l ?? "NORMAL");

  // On a comfortable day every hour is fine, so shading "cool windows" is just noise —
  // drop them so the chart doesn't imply hours to avoid that don't exist. On a day that
  // DOES have a hot stretch, shade every genuinely cool hour across the whole 24h —
  // including the overnight/sleeping hours when they stay cool — so the band shows the
  // real cool stretch, not an artificial cut-off at ~10pm. (The plan's recommended
  // session windows stay waking-hours morning/evening; this is chart shading only.)
  const windows = timingMatters ? coolChartSpans(today.hours, tighten) : [];
  return { feelsC, levels, windows, nowHour: mdf.now.hour, sky };
}

export async function buildTodayView(state: AppState): Promise<TodayView> {
  const tighten = tightenFor(state);
  // One multi-day fetch gives the same calendar-day peak the program view uses, so
  // the two screens always agree on today's numbers. The heatwave persona needs a
  // longer horizon so it can spot a wave building over the next week or two, plus a
  // separate robust "normal" (median of a long recent window) to measure the anomaly
  // against — fetched in parallel, and computed LIVE so it never freezes at a bad
  // moment (a median is spike-robust, so recomputing it daily is safe).
  const daysToFetch =
    state.persona === "HEATWAVE_READY" ? HEATWAVE.prepareHorizonDays + HEATWAVE.minRunDays + 1 : 2;
  const [mdf, heatwaveNormalC, originInfo, airUv, seasonalNormalC] = await Promise.all([
    fetchMultiDayForecast(state.current.lat, state.current.lon, daysToFetch, tighten),
    state.persona === "HEATWAVE_READY"
      ? heatwaveNormalHeatIndexC(state.current.lat, state.current.lon).catch(() => null)
      : Promise.resolve(null),
    computeOriginInfo(state),
    // Additive advisories — each best-effort, never blocks or fails the heat view (null on error).
    fetchAirQuality(state.current.lat, state.current.lon).catch(() => null),
    fetchSeasonalNormalC(state.current.lat, state.current.lon).catch(() => null),
  ]);
  const today = mdf.days[0];
  const window = pickUpcomingWindow(mdf, tighten);
  const todayGoodWindows = findUpcomingGoodWindows(mdf, tighten);

  // The day's PEAK heat is the real adaptation challenge (the gap); exposure is
  // still timed to the cool window above. When that peak stays below the heat floor
  // the whole day is comfortable, so timing doesn't matter — surface that instead of
  // fixed "morning/evening" windows that don't discriminate.
  const dayPeakHeatIndexC = today.peak.heatIndexC;
  const timingMatters = dayPeakHeatIndexC >= HEAT_INDEX_BANDS_C.CAUTION;

  const heatCurve = buildHeatCurve(mdf, tighten, timingMatters);
  const restOfDay = computeRestOfDay(mdf);
  const overnight = computeOvernight(mdf);
  const humidity = humidityFact({
    humidityPct: mdf.now.conditions.humidityPct,
    airTempC: mdf.now.conditions.tempC,
    wetBulbC: mdf.now.conditions.wetBulbC,
    heatIndexC: mdf.now.conditions.heatIndexC,
  });

  // Outdoor-air advisories (additive; each independently present only if its data came back).
  const airQuality =
    airUv && airUv.usAqi != null ? airQualityFact({ usAqi: airUv.usAqi, pm25: airUv.pm25 }) : null;
  const uv =
    airUv && (airUv.uvMax != null || airUv.uvNow != null)
      ? uvFact({ uvMax: airUv.uvMax ?? airUv.uvNow ?? 0, uvNow: airUv.uvNow ?? 0 })
      : null;
  const seasonal =
    seasonalNormalC != null
      ? seasonalContext({ todayPeakC: dayPeakHeatIndexC, normalPeakC: seasonalNormalC })
      : null;

  const D = currentProgramDay(state);
  const prior = adaptationAfter(state, Math.max(0, D - 1));
  const yLog = D > 0 ? state.logs[D - 1] : undefined;

  const plan = generateDayPlan({
    persona: state.persona,
    conditions: window.point.conditions,
    currentHeatIndexForGapC: dayPeakHeatIndexC,
    screening: state.screening,
    originBaselineHeatIndexC: originBaseline(state),
    priorAdaptationDays: prior,
    yesterday: yLog ? toFeedback(yLog) : null,
    missedDays: D > 0 && !yLog ? 1 : 0,
    tripDaysRemaining: tripDaysRemaining(state),
    safestWindowLabel: window.label,
  });

  const clothing = clothingGuidance({
    windowFeelsLikeC: window.point.conditions.heatIndexC,
    humidityLevel: humidity.level,
    uvLevel: uv?.level ?? null,
    intensity: plan.intensity,
  });
  const hydration = hydrationSchedule({
    minutes: plan.exposureMinutesTarget,
    intensity: plan.intensity,
    windowFeelsLikeC: window.point.conditions.heatIndexC,
    humidityLevel: humidity.level,
  });

  return {
    programDay: D,
    plan,
    current: mdf.now.conditions,
    currentLabel: state.current.label,
    windKmh: mdf.nowWindKmh,
    goodWindows: todayGoodWindows,
    heatCurve,
    windowConditions: window.point.conditions,
    peakFeelsLikeC: dayPeakHeatIndexC,
    timingMatters,
    humidity,
    airQuality,
    uv,
    seasonal,
    clothing,
    hydration,
    nowSafetyLevel: evaluateEnvironment(mdf.now.conditions, tighten).level,
    restOfDay: restOfDay.guidance,
    restOfDayPeakFeelsLikeC: restOfDay.peakFeelsLikeC,
    overnight: overnight?.guidance ?? null,
    overnightLowFeelsLikeC: overnight?.lowFeelsLikeC ?? null,
    yesterdayTargetMinutes: state.history[D - 1]?.targetMinutes ?? null,
    heatwave: computeHeatwave(mdf, state, heatwaveNormalC ?? originBaseline(state)),
    originInfo,
    units: state.units,
  };
}

// ---------------------------------------------------------------------------
// Instant conditions check (anonymous — no onboarding, no health screening)
// ---------------------------------------------------------------------------

/** A one-shot read of a place's heat conditions right now, for the public /check tool. */
export interface InstantCheck {
  label: string;
  now: HeatConditions;
  windKmh: number;
  nowSafetyLevel: SafetyLevel;
  nowSummary: string; // plain-language read of right-now conditions ("" when mild)
  peakFeelsLikeC: number; // the day's hottest feels-like
  peakSafetyLevel: SafetyLevel;
  timingMatters: boolean; // false when the whole day is comfortable → "go whenever"
  goodWindows: WindowDisplay[]; // morning + evening slots with ranges
  windowLabel: string; // best upcoming window label
  windowSafetyLevel: SafetyLevel;
  humidity: HumidityFact;
  airQuality: AirQualityFact | null;
  uv: UvFact | null;
  seasonal: SeasonalContext | null;
  units: Units;
}

/**
 * Read a location's live heat conditions WITHOUT any profile: no persona, no health
 * screening (so the safety gates run untightened, and we say so), no stored state. Powers
 * the public "is it safe right now?" check that lets anyone see the core answer before
 * committing to onboarding. Reuses the same window logic + facts as the Today view.
 */
export async function buildInstantCheck(
  lat: number,
  lon: number,
  label: string,
  units: Units,
): Promise<InstantCheck> {
  const [mdf, airUv, seasonalNormalC] = await Promise.all([
    fetchMultiDayForecast(lat, lon, 1, 0),
    fetchAirQuality(lat, lon).catch(() => null),
    fetchSeasonalNormalC(lat, lon).catch(() => null),
  ]);
  const today = mdf.days[0];
  const window = pickUpcomingWindow(mdf, 0);
  const goodWindows = findUpcomingGoodWindows(mdf, 0);

  const peak = today.peak;
  const peakFeelsLikeC = peak.heatIndexC;
  const timingMatters = peakFeelsLikeC >= HEAT_INDEX_BANDS_C.CAUTION;

  const nowEnv = evaluateEnvironment(mdf.now.conditions, 0);
  const humidity = humidityFact({
    humidityPct: mdf.now.conditions.humidityPct,
    airTempC: mdf.now.conditions.tempC,
    wetBulbC: mdf.now.conditions.wetBulbC,
    heatIndexC: mdf.now.conditions.heatIndexC,
  });
  const airQuality =
    airUv && airUv.usAqi != null ? airQualityFact({ usAqi: airUv.usAqi, pm25: airUv.pm25 }) : null;
  const uv =
    airUv && (airUv.uvMax != null || airUv.uvNow != null)
      ? uvFact({ uvMax: airUv.uvMax ?? airUv.uvNow ?? 0, uvNow: airUv.uvNow ?? 0 })
      : null;

  return {
    label,
    now: mdf.now.conditions,
    windKmh: mdf.nowWindKmh,
    nowSafetyLevel: nowEnv.level,
    nowSummary: nowEnv.summary,
    peakFeelsLikeC,
    peakSafetyLevel: evaluateEnvironment(peak, 0).level,
    timingMatters,
    goodWindows,
    windowLabel: window.label,
    windowSafetyLevel: evaluateEnvironment(window.point.conditions, 0).level,
    humidity,
    airQuality,
    uv,
    seasonal:
      seasonalNormalC != null
        ? seasonalContext({ todayPeakC: peakFeelsLikeC, normalPeakC: seasonalNormalC })
        : null,
    units,
  };
}

// ---------------------------------------------------------------------------
// Multi-day program
// ---------------------------------------------------------------------------

export type Outlook = "GOOD" | "TOUGH" | "SHELTER";
export type DayState = "PAST" | "TODAY" | "FUTURE";

/** The full preliminary plan for a day (today/future), revealed when a row expands. */
export interface DayDetail {
  headline: string;
  steps: string[];
  hydration: string;
  rationale: string;
  cautions: string[];
}

export interface ProgramDay {
  programDay: number;
  state: DayState;
  dateLabel: string;
  minutes: number;
  intensity: Intensity;
  safetyLevel: SafetyLevel;
  outlook: Outlook;
  goodWindows: WindowDisplay[]; // morning + evening slots with time ranges and temps
  feelsLikeC: number | null;
  beyondForecast: boolean;
  completed: boolean | null;
  feltOverall: number | null;
  detail: DayDetail | null; // null for past days (no stored plan)
}

/** One day in the 7-day forecast heat-strip. */
export interface ForecastDay {
  label: string; // "Today" | "Wed" | …
  maxFeelsC: number; // the day's peak feels-like
  outlook: Outlook; // window feasibility (GOOD/TOUGH/SHELTER)
  isToday: boolean;
  sky: SkyKind; // representative daytime sky (for the per-day forecast icon)
}

export interface ProgramView {
  persona: Persona;
  currentDay: number;
  totalDays: number;
  adaptationDays: number;
  adaptationPct: number;
  daysLogged: number; // days with a completed log
  heatDoseMinutes: number; // cumulative completed exposure minutes
  fullAdaptLabel: string; // projected "~Jul 9" date full adaptation is reached
  trend7Pct: number; // change in adaptation % over the last 7 days
  forecastStrip: ForecastDay[]; // next 7 days' peak feels-like + outlook
  units: Units;
  currentLabel: string;
  days: ProgramDay[];
}

const PROJECTED_DAILY_GAIN = 1.0;

function programLength(state: AppState): number {
  if (state.persona === "VACATIONER") {
    if (state.tripEndISO) {
      const span =
        Math.ceil(
          (new Date(state.tripEndISO).getTime() - new Date(state.startISO).getTime()) /
            86_400_000,
        ) + 1;
      return Math.max(3, Math.min(14, span));
    }
    return 7;
  }
  return state.persona === "LEARN_TO_SWEAT" ? 21 : 14;
}

function outlookFrom(level: SafetyLevel): Outlook {
  return level === "NORMAL" ? "GOOD" : level === "CAUTION" ? "TOUGH" : "SHELTER";
}

function fmtDateLabel(isoDate: string): string {
  return new Date(`${isoDate}T12:00:00`).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}

function fmtWeekday(isoDate: string): string {
  return new Date(`${isoDate}T12:00:00`).toLocaleDateString("en-US", { weekday: "short" });
}

export async function buildProgramView(state: AppState): Promise<ProgramView> {
  const tighten = tightenFor(state);
  const persona = state.persona;
  const totalDays = programLength(state);
  const currentDay = currentProgramDay(state);
  const origin = originBaseline(state);

  const todayAdaptation = adaptationAfter(state, currentDay);

  const futureSpan = Math.min(16, Math.max(1, totalDays - currentDay));
  const forecast = await fetchMultiDayForecast(
    state.current.lat,
    state.current.lon,
    futureSpan,
    tighten,
  );
  if (forecast.days.length === 0) throw new Error("No forecast days");

  const days: ProgramDay[] = [];
  for (let d = 0; d < totalDays; d++) {
    if (d < currentDay) {
      const h = state.history[d];
      const log = state.logs[d];
      const level = h?.safetyLevel ?? "NORMAL";
      days.push({
        programDay: d,
        state: "PAST",
        dateLabel: `Day ${d + 1}`,
        minutes: h?.targetMinutes ?? 0,
        intensity: h?.intensity ?? "LIGHT",
        safetyLevel: level,
        outlook: outlookFrom(level),
        goodWindows: [],
        feelsLikeC: h?.feelsLikeC ?? null,
        beyondForecast: false,
        completed: log?.completedExposure ?? null,
        feltOverall: log?.overallFeeling ?? null,
        detail: null,
      });
      continue;
    }

    const offset = d - currentDay;
    const beyondForecast = offset >= forecast.days.length;
    const fday = forecast.days[Math.min(offset, forecast.days.length - 1)];
    // For "today", recommend the upcoming window (matches the Today screen); future
    // days use their whole-day best window.
    const dayWindow = offset === 0 ? pickUpcomingWindow(forecast, tighten) : fday.safeWindow;
    const rawGoodWindows = offset === 0 ? findUpcomingGoodWindows(forecast, tighten) : fday.goodWindows;
    const dayGoodWindows = beyondForecast
      ? rawGoodWindows.map((w) => ({ ...w, isEstimate: true }))
      : rawGoodWindows;
    const cond = dayWindow.point.conditions;
    const projectedAdaptation = Math.min(60, todayAdaptation + offset * PROJECTED_DAILY_GAIN);

    const plan = generateDayPlan({
      persona,
      conditions: cond,
      currentHeatIndexForGapC: fday.peak.heatIndexC,
      screening: state.screening,
      originBaselineHeatIndexC: origin,
      priorAdaptationDays: projectedAdaptation,
      safestWindowLabel: dayWindow.label,
    });

    days.push({
      programDay: d,
      state: offset === 0 ? "TODAY" : "FUTURE",
      dateLabel: beyondForecast ? `Day ${d + 1}` : fmtDateLabel(fday.date),
      minutes: plan.exposureMinutesTarget,
      intensity: plan.intensity,
      safetyLevel: plan.safetyLevel,
      outlook: outlookFrom(evaluateEnvironment(cond, tighten).level),
      goodWindows: dayGoodWindows,
      feelsLikeC: fday.peak.heatIndexC, // show the day's real heat, not the cool window
      beyondForecast,
      completed: null,
      feltOverall: null,
      detail: {
        headline: plan.headline,
        steps: plan.steps,
        hydration: plan.hydration,
        rationale: plan.rationale,
        cautions: plan.cautions,
      },
    });
  }

  const rampDays = personaRampDays(persona);
  const adaptationPct = Math.round(Math.min(1, todayAdaptation / rampDays) * 100);

  // Ring stats, all from real state / forecast.
  const daysLogged = Object.values(state.logs).filter((l) => l?.completedExposure).length;
  let heatDoseMinutes = 0;
  for (let d = 0; d < currentDay; d++) {
    if (state.logs[d]?.completedExposure) heatDoseMinutes += state.history[d]?.targetMinutes ?? 0;
  }
  const remainingAdaptDays = Math.max(0, rampDays - todayAdaptation);
  let fullAdaptLabel = "reached";
  if (remainingAdaptDays > 0) {
    const dt = new Date();
    dt.setDate(dt.getDate() + Math.ceil(remainingAdaptDays / PROJECTED_DAILY_GAIN));
    fullAdaptLabel = "~" + dt.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  }
  const prior7 = adaptationAfter(state, Math.max(0, currentDay - 7));
  const trend7Pct = adaptationPct - Math.round(Math.min(1, prior7 / rampDays) * 100);

  const forecastStrip: ForecastDay[] = forecast.days.slice(0, 7).map((fday, i) => ({
    label: i === 0 ? "Today" : fmtWeekday(fday.date),
    maxFeelsC: fday.peak.heatIndexC,
    outlook: outlookFrom(evaluateEnvironment(fday.safeWindow.point.conditions, tighten).level),
    isToday: i === 0,
    sky: dominantDaySky(fday.hours),
  }));

  return {
    persona,
    currentDay,
    totalDays,
    adaptationDays: todayAdaptation,
    adaptationPct,
    daysLogged,
    heatDoseMinutes,
    fullAdaptLabel,
    trend7Pct,
    forecastStrip,
    units: state.units,
    currentLabel: state.current.label,
    days,
  };
}

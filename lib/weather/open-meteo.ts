// Open-Meteo integration (free, no API key). Turns a place name into coordinates,
// fetches the live forecast, shapes it into the physiology core's HeatConditions,
// and picks the safest time-of-day window to be active. Network is the only side
// effect; all interpretation reuses the pure physiology functions.

import { deriveConditions, heatIndexC } from "../physiology/heat-math";
import { evaluateEnvironment } from "../physiology/safety";
import { HEAT_INDEX_BANDS_C, WINDOW_COMFORT_BAND_C } from "../physiology/constants";
import type { HeatConditions, SafetyLevel } from "../physiology/types";

const GEO_URL = "https://geocoding-api.open-meteo.com/v1/search";
const FORECAST_URL = "https://api.open-meteo.com/v1/forecast";
const AIR_QUALITY_URL = "https://air-quality-api.open-meteo.com/v1/air-quality";
const ARCHIVE_URL = "https://archive-api.open-meteo.com/v1/archive";

export interface GeoResult {
  label: string;
  latitude: number;
  longitude: number;
  timezone: string;
}

/**
 * Resolve a place name to coordinates. Open-Meteo matches on plain place names,
 * so a query like "Phoenix, Arizona" is searched as "Phoenix" and the trailing
 * "Arizona" is used to disambiguate among matches. Returns null if nothing fits.
 */
export async function geocode(query: string): Promise<GeoResult | null> {
  const parts = query
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const primary = parts[0] || query;
  const hint = parts.slice(1).join(" ").toLowerCase();

  const url = `${GEO_URL}?name=${encodeURIComponent(primary)}&count=10&language=en&format=json`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Geocoding failed (${res.status})`);
  const data = await res.json();
  const results: Array<Record<string, string>> = data?.results ?? [];
  if (results.length === 0) return null;

  let r = results[0];
  if (hint) {
    const match = results.find((x) =>
      [x.admin1, x.country, x.country_code]
        .filter(Boolean)
        .some((v) => {
          const s = String(v).toLowerCase();
          return s.includes(hint) || hint.includes(s);
        }),
    );
    if (match) r = match;
  }

  const label = [r.name, r.admin1, r.country]
    .filter(Boolean)
    .filter((v: string, i: number, a: string[]) => a.indexOf(v) === i)
    .join(", ");
  return {
    label,
    latitude: Number(r.latitude),
    longitude: Number(r.longitude),
    timezone: String(r.timezone),
  };
}

/** Live place suggestions for autocomplete (multiple matches, best first). */
export async function searchPlaces(query: string, count = 5): Promise<GeoResult[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  const primary = q.split(",")[0].trim() || q;
  const url = `${GEO_URL}?name=${encodeURIComponent(primary)}&count=${count}&language=en&format=json`;
  const res = await fetch(url);
  if (!res.ok) return [];
  const data = await res.json();
  const results: Array<Record<string, string>> = data?.results ?? [];
  return results.map((r) => ({
    label: [r.name, r.admin1, r.country]
      .filter(Boolean)
      .filter((v: string, i: number, a: string[]) => a.indexOf(v) === i)
      .join(", "),
    latitude: Number(r.latitude),
    longitude: Number(r.longitude),
    timezone: String(r.timezone),
  }));
}

export interface HourPoint {
  time: string; // ISO local, e.g. "2026-06-26T14:00"
  hour: number; // 0–23 local
  conditions: HeatConditions;
  solarLoad: number; // 0..1
  weatherCode?: number; // WMO weather code (drives the sky icons)
}

/** A simple sky category for the forecast icons (sun / cloud / rain / …). */
export type SkyKind = "SUN" | "PARTLY" | "CLOUD" | "RAIN" | "SNOW" | "STORM";

/**
 * Map a WMO weather code (Open-Meteo `weather_code`) to a simple sky category.
 * See WMO 4677: 0 clear · 1–2 mainly/partly cloudy · 3 overcast · 45/48 fog ·
 * 51–67 drizzle/rain · 71–77 snow · 80–82 rain showers · 85–86 snow showers ·
 * 95–99 thunderstorm. Unknown/absent → SUN (graceful default).
 */
export function skyKindFromWmo(code: number | undefined | null): SkyKind {
  if (code == null) return "SUN";
  if (code >= 95) return "STORM";
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return "SNOW";
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return "RAIN";
  if (code === 3 || code === 45 || code === 48) return "CLOUD";
  if (code === 1 || code === 2) return "PARTLY";
  return "SUN";
}

/**
 * A single representative sky category for a whole day, from its hourly codes. Looks at
 * the daylight hours (07–20) and calls the day "wet" when rain/snow/storm covers a
 * meaningful share of them (so a genuinely rainy day shows rain, but one stray shower
 * doesn't flip a sunny day); otherwise it reports the dominant dry sky.
 */
export function dominantDaySky(hours: HourPoint[]): SkyKind {
  const day = hours.filter((h) => h.hour >= 7 && h.hour <= 20);
  const pool = day.length ? day : hours;
  if (pool.length === 0) return "SUN";
  const counts: Record<SkyKind, number> = { SUN: 0, PARTLY: 0, CLOUD: 0, RAIN: 0, SNOW: 0, STORM: 0 };
  for (const h of pool) counts[skyKindFromWmo(h.weatherCode)]++;
  const wet = counts.RAIN + counts.SNOW + counts.STORM;
  if (wet >= Math.max(2, Math.round(pool.length * 0.2))) {
    if (counts.STORM > 0 && counts.STORM >= counts.RAIN && counts.STORM >= counts.SNOW) return "STORM";
    return counts.SNOW > counts.RAIN ? "SNOW" : "RAIN";
  }
  if (counts.CLOUD >= counts.SUN && counts.CLOUD >= counts.PARTLY) return "CLOUD";
  if (counts.SUN >= counts.PARTLY) return "SUN";
  return "PARTLY";
}

export interface ForecastResult {
  timezone: string;
  now: HourPoint;
  hours: HourPoint[]; // next ~24h from now
}

// Strong midday clear-sky shortwave radiation is ~700–900 W/m²; map to a 0..1 load.
function solarLoadFrom(radiation: number | undefined | null): number {
  if (!radiation || radiation <= 0) return 0;
  return Math.max(0, Math.min(1, radiation / 800));
}

function parseHour(iso: string): number {
  const m = iso.match(/T(\d{2})/);
  return m ? parseInt(m[1], 10) : 0;
}

function pointFrom(
  time: string,
  tempC: number,
  humidityPct: number,
  apparentTempC: number,
  radiation: number | undefined | null,
  weatherCode?: number | null,
): HourPoint {
  const solarLoad = solarLoadFrom(radiation);
  return {
    time,
    hour: parseHour(time),
    solarLoad,
    conditions: deriveConditions({ tempC, humidityPct, apparentTempC, solarLoad }),
    weatherCode: weatherCode ?? undefined,
  };
}

/**
 * True only when every heat-strain metric is a real number. Open-Meteo can return
 * null/gaps for an hour (forecast edges, some locations), which flow through the
 * heat math as NaN — and a NaN reading would silently bypass the safety gates
 * (every `NaN >= threshold` is false → NORMAL). We drop such points on ingestion so
 * only finite conditions ever reach the engine.
 */
function conditionsFinite(c: HeatConditions): boolean {
  return (
    Number.isFinite(c.tempC) &&
    Number.isFinite(c.humidityPct) &&
    Number.isFinite(c.heatIndexC) &&
    Number.isFinite(c.wetBulbC) &&
    Number.isFinite(c.wbgtC)
  );
}

/** Map the hourly arrays to points, dropping any hour with a non-finite reading. */
function finiteHourlyPoints(h: {
  time?: string[];
  temperature_2m?: number[];
  relative_humidity_2m?: number[];
  apparent_temperature?: number[];
  shortwave_radiation?: number[];
  weather_code?: number[];
}): HourPoint[] {
  const times: string[] = h?.time ?? [];
  const out: HourPoint[] = [];
  for (let i = 0; i < times.length; i++) {
    const p = pointFrom(
      times[i],
      h.temperature_2m?.[i] as number,
      h.relative_humidity_2m?.[i] as number,
      h.apparent_temperature?.[i] as number,
      h.shortwave_radiation?.[i],
      h.weather_code?.[i],
    );
    if (conditionsFinite(p.conditions)) out.push(p);
  }
  return out;
}

/**
 * The current-conditions point, guarded against a non-finite "now" reading: fall
 * back to the nearest valid upcoming hour so the safety verdict and hero are never
 * computed from NaN. `all` must already be the finite-filtered hourly points.
 */
function resolveNow(cur: { time: string; temperature_2m: number; relative_humidity_2m: number; apparent_temperature: number; shortwave_radiation?: number }, all: HourPoint[]): HourPoint {
  const now = pointFrom(
    cur.time,
    cur.temperature_2m,
    cur.relative_humidity_2m,
    cur.apparent_temperature,
    cur.shortwave_radiation,
  );
  if (conditionsFinite(now.conditions)) return now;
  const fallback = all.find((p) => p.time >= cur.time) ?? all[0];
  if (!fallback) throw new Error("Weather data unavailable (no valid readings)");
  return fallback;
}

/** Fetch live current + next-24h hourly conditions for a coordinate. */
export async function fetchForecast(
  latitude: number,
  longitude: number,
): Promise<ForecastResult> {
  const params = new URLSearchParams({
    latitude: String(latitude),
    longitude: String(longitude),
    current: "temperature_2m,relative_humidity_2m,apparent_temperature,shortwave_radiation",
    hourly: "temperature_2m,relative_humidity_2m,apparent_temperature,shortwave_radiation,weather_code",
    timezone: "auto",
    forecast_days: "2",
  });
  const res = await fetch(`${FORECAST_URL}?${params.toString()}`);
  if (!res.ok) throw new Error(`Forecast failed (${res.status})`);
  const data = await res.json();

  const all = finiteHourlyPoints(data.hourly);
  if (all.length === 0) throw new Error("Weather data unavailable (no valid readings)");

  const cur = data.current;
  const now = resolveNow(cur, all);

  const startIdx = Math.max(
    0,
    all.findIndex((p) => p.time >= cur.time),
  );
  const hours = all.slice(startIdx, startIdx + 24);

  return { timezone: data.timezone, now, hours: hours.length ? hours : all.slice(0, 24) };
}

export interface CurrentConditions {
  tempC: number;
  apparentTempC: number;
  humidityPct: number;
}

/** Fetch ONLY the current conditions for a coordinate (light — no hourly). Null on error. */
export async function fetchCurrentConditions(
  latitude: number,
  longitude: number,
): Promise<CurrentConditions | null> {
  const params = new URLSearchParams({
    latitude: String(latitude),
    longitude: String(longitude),
    current: "temperature_2m,relative_humidity_2m,apparent_temperature",
    timezone: "auto",
  });
  const res = await fetch(`${FORECAST_URL}?${params.toString()}`);
  if (!res.ok) return null;
  const data = await res.json();
  const cur = data?.current;
  if (!cur || !Number.isFinite(cur.temperature_2m)) return null;
  return {
    tempC: cur.temperature_2m,
    apparentTempC: Number.isFinite(cur.apparent_temperature)
      ? cur.apparent_temperature
      : cur.temperature_2m,
    humidityPct: Number.isFinite(cur.relative_humidity_2m) ? cur.relative_humidity_2m : 0,
  };
}

const isoDate = (d: Date): string =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/**
 * The seasonal-normal peak "feels-like" for a place at THIS time of year: the mean daily
 * apparent-temperature maximum over a ±7-day calendar window around today, across the past
 * few years (ERA5 reanalysis via Open-Meteo's archive API — free, CORS-`*`, browser-direct).
 * Best-effort and time-bounded: returns null on any error or if it takes too long, so it can
 * never hold up the plan. Each past year is a small independent window, fetched in parallel.
 */
export async function fetchSeasonalNormalC(
  latitude: number,
  longitude: number,
  years = 5,
  /** The calendar date to centre the window on (default today) — pre-trip asks about arrival. */
  around: Date = new Date(),
): Promise<number | null> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4500);
  try {
    const now = around;
    const reqs = Array.from({ length: years }, (_, i) => {
      const center = new Date(now.getFullYear() - (i + 1), now.getMonth(), now.getDate());
      const start = new Date(center);
      start.setDate(start.getDate() - 7);
      const end = new Date(center);
      end.setDate(end.getDate() + 7);
      const params = new URLSearchParams({
        latitude: String(latitude),
        longitude: String(longitude),
        start_date: isoDate(start),
        end_date: isoDate(end),
        daily: "apparent_temperature_max",
        timezone: "auto",
      });
      return fetch(`${ARCHIVE_URL}?${params.toString()}`, { signal: controller.signal })
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null);
    });
    const results = await Promise.all(reqs);
    const vals: number[] = [];
    for (const data of results) {
      for (const v of (data?.daily?.apparent_temperature_max ?? []) as unknown[]) {
        if (Number.isFinite(Number(v))) vals.push(Number(v));
      }
    }
    if (vals.length < 5) return null; // too little data to call a "normal"
    return vals.reduce((s, v) => s + v, 0) / vals.length;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

/** Current air quality (US AQI + fine particles) and UV (now + today's peak). */
export interface AirUvSnapshot {
  usAqi: number | null;
  pm25: number | null;
  uvNow: number | null;
  uvMax: number | null; // today's peak UV index
}

/**
 * Live air quality + UV for a coordinate, from Open-Meteo's separate air-quality API
 * (same no-key, CORS-`*`, browser-direct model as the weather calls). This is an ADDITIVE
 * ADVISORY layer: it returns null on ANY error and each field is independently null-guarded,
 * so a missing/failed air-quality response can never break the (heat) Today view.
 */
export async function fetchAirQuality(
  latitude: number,
  longitude: number,
): Promise<AirUvSnapshot | null> {
  const params = new URLSearchParams({
    latitude: String(latitude),
    longitude: String(longitude),
    current: "us_aqi,pm2_5,uv_index",
    daily: "uv_index_max",
    timezone: "auto",
    forecast_days: "1",
  });
  try {
    const res = await fetch(`${AIR_QUALITY_URL}?${params.toString()}`);
    if (!res.ok) return null;
    const data = await res.json();
    const cur = data?.current;
    if (!cur) return null;
    const num = (x: unknown): number | null => (Number.isFinite(Number(x)) ? Number(x) : null);
    const snap: AirUvSnapshot = {
      usAqi: num(cur.us_aqi),
      pm25: num(cur.pm2_5),
      uvNow: num(cur.uv_index),
      uvMax: num(data?.daily?.uv_index_max?.[0]),
    };
    // Nothing usable → treat as unavailable rather than a card full of blanks.
    if (snap.usAqi == null && snap.uvNow == null && snap.uvMax == null) return null;
    return snap;
  } catch {
    return null;
  }
}

export interface DayForecast {
  date: string; // YYYY-MM-DD (local)
  hours: HourPoint[];
  safeWindow: SafestWindow; // primary window for plan engine
  goodWindows: WindowDisplay[]; // morning + evening slots for display
  peak: HeatConditions; // hottest hour that day (drives the outlook flag)
}

export interface MultiDayForecast {
  timezone: string;
  now: HourPoint;
  nowWindKmh: number; // current wind speed (km/h) for the hero
  days: DayForecast[]; // day 0 = today, then forward
}

/**
 * Fetch the next `days` (1–16) of hourly conditions, grouped by calendar day, each
 * with its safest window and its peak strain. Used to lay out the program ahead.
 */
export async function fetchMultiDayForecast(
  latitude: number,
  longitude: number,
  days = 7,
  tightenC = 0,
): Promise<MultiDayForecast> {
  const n = Math.max(1, Math.min(16, Math.round(days)));
  const params = new URLSearchParams({
    latitude: String(latitude),
    longitude: String(longitude),
    current:
      "temperature_2m,relative_humidity_2m,apparent_temperature,shortwave_radiation,wind_speed_10m",
    hourly: "temperature_2m,relative_humidity_2m,apparent_temperature,shortwave_radiation,weather_code",
    timezone: "auto",
    forecast_days: String(n),
  });
  const res = await fetch(`${FORECAST_URL}?${params.toString()}`);
  if (!res.ok) throw new Error(`Forecast failed (${res.status})`);
  const data = await res.json();

  const all = finiteHourlyPoints(data.hourly);
  if (all.length === 0) throw new Error("Weather data unavailable (no valid readings)");

  const cur = data.current;
  const now = resolveNow(cur, all);

  const byDate = new Map<string, HourPoint[]>();
  for (const p of all) {
    const d = p.time.slice(0, 10);
    const list = byDate.get(d) ?? [];
    list.push(p);
    byDate.set(d, list);
  }

  const forecastDays: DayForecast[] = [...byDate.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, hours]) => {
      const peak = hours.reduce((a, b) =>
        b.conditions.heatIndexC > a.conditions.heatIndexC ? b : a,
      ).conditions;
      return { date, hours, safeWindow: pickWindowAnchor(hours, tightenC), goodWindows: findGoodWindows(hours, tightenC), peak };
    });

  return {
    timezone: data.timezone,
    now,
    nowWindKmh: Number.isFinite(Number(cur.wind_speed_10m)) ? Number(cur.wind_speed_10m) : 0,
    days: forecastDays,
  };
}

export interface SafestWindow {
  label: string;
  point: HourPoint;
}

const WAKING_START = 5;
const WAKING_END = 21;

/**
 * Pick the safest waking-hours window to be active: prefer the lowest safety level
 * (NORMAL over CAUTION over HARD_STOP), then the lowest heat strain. `tightenC`
 * mirrors the safety overlay's tightening for higher-risk users.
 */
export function pickSafestWindow(hours: HourPoint[], tightenC = 0): SafestWindow {
  const waking = hours.filter((p) => p.hour >= WAKING_START && p.hour <= WAKING_END);
  const pool = waking.length ? waking : hours;

  const rank = (l: string) => (l === "NORMAL" ? 0 : l === "CAUTION" ? 1 : 2);
  const best = pool
    .map((p) => ({ p, level: evaluateEnvironment(p.conditions, tightenC).level }))
    .sort((a, b) => {
      if (rank(a.level) !== rank(b.level)) return rank(a.level) - rank(b.level);
      return a.p.conditions.heatIndexC - b.p.conditions.heatIndexC;
    })[0].p;

  return { label: windowLabel(best.hour), point: best };
}

/** A good-conditions time slot for display: period, time range, and an HONEST temp range. */
export interface WindowDisplay {
  period: "morning" | "evening";
  timeRange: string;   // e.g. "8–10pm", "5–7am", "~6am"
  startHour: number;   // first clock hour of the block (0–23)
  endHour: number;     // last clock hour of the block (0–23)
  feelsLowC: number;   // coolest hour's heat index in the window
  feelsHighC: number;  // warmest hour's heat index in the window (the honest worst case)
  level: SafetyLevel;  // worst safety level across the window — so the verdict matches it
  isEstimate: boolean; // true when based on extrapolated (beyond-forecast) data
}

function fmtHour(h: number): string {
  const period = h < 12 ? "am" : "pm";
  const hr = h % 12 === 0 ? 12 : h % 12;
  return `${hr}${period}`;
}

function blockTimeRange(startHour: number, endHour: number): string {
  if (startHour === endHour) return `~${fmtHour(startHour)}`;
  const startP = startHour < 12 ? "am" : "pm";
  const endP = endHour < 12 ? "am" : "pm";
  const startN = startHour % 12 === 0 ? 12 : startHour % 12;
  const endN = endHour % 12 === 0 ? 12 : endHour % 12;
  return startP === endP
    ? `${startN}–${endN}${endP}`       // "6–9am"
    : `${startN}${startP}–${endN}${endP}`; // "11am–1pm" (edge case)
}

// The candidate periods we look for a "good window" inside (local clock hours).
const WINDOW_PERIODS = [
  { period: "morning" as const, lo: 5, hi: 11 },
  { period: "evening" as const, lo: 17, hi: 22 },
];

function rankLevel(l: SafetyLevel): number {
  return l === "NORMAL" ? 0 : l === "CAUTION" ? 1 : 2;
}
function levelFromRank(r: number): SafetyLevel {
  return r === 0 ? "NORMAL" : r === 1 ? "CAUTION" : "HARD_STOP";
}

/**
 * The genuinely-cool contiguous block within a period: anchor on the coolest
 * non-HARD_STOP hour, then grow outward (by consecutive clock hours) while each
 * hour stays within WINDOW_COMFORT_BAND_C of that coolest hour — or below the
 * comfortable floor on a mild day. This hugs the cool stretch (e.g. 8–10pm)
 * instead of returning the whole 5–10pm period. Returns null if every hour in the
 * period is a hard stop (no safe window at all).
 */
function coolBlock(pool: HourPoint[], tightenC: number): HourPoint[] | null {
  const safe = pool.filter(
    (h) => evaluateEnvironment(h.conditions, tightenC).level !== "HARD_STOP",
  );
  if (!safe.length) return null;

  const sorted = [...pool].sort((a, b) => a.hour - b.hour);
  const anchor = safe.reduce((a, b) =>
    b.conditions.heatIndexC < a.conditions.heatIndexC ? b : a,
  );
  const ceiling = Math.max(
    anchor.conditions.heatIndexC + WINDOW_COMFORT_BAND_C,
    HEAT_INDEX_BANDS_C.CAUTION,
  );
  const ok = (h: HourPoint) =>
    h.conditions.heatIndexC <= ceiling &&
    evaluateEnvironment(h.conditions, tightenC).level !== "HARD_STOP";

  let lo = sorted.findIndex((h) => h.hour === anchor.hour);
  let hi = lo;
  while (lo - 1 >= 0 && sorted[lo - 1].hour === sorted[lo].hour - 1 && ok(sorted[lo - 1])) lo--;
  while (hi + 1 < sorted.length && sorted[hi + 1].hour === sorted[hi].hour + 1 && ok(sorted[hi + 1])) hi++;
  return sorted.slice(lo, hi + 1);
}

function blockToDisplay(
  block: HourPoint[],
  period: "morning" | "evening",
  tightenC: number,
  isEstimate: boolean,
): WindowDisplay {
  const his = block.map((h) => h.conditions.heatIndexC);
  const worst = Math.max(
    ...block.map((h) => rankLevel(evaluateEnvironment(h.conditions, tightenC).level)),
  );
  return {
    period,
    timeRange: blockTimeRange(block[0].hour, block[block.length - 1].hour),
    startHour: block[0].hour,
    endHour: block[block.length - 1].hour,
    feelsLowC: Math.min(...his),
    feelsHighC: Math.max(...his),
    level: levelFromRank(worst),
    isEstimate,
  };
}

/**
 * The morning (5–11h) and evening (17–22h) "good windows to be outside", each
 * narrowed to its genuinely-cool block and reported with an HONEST temperature
 * range (coolest→warmest hour) and the window's worst safety level — so the temp
 * and verdict describe the hours actually being recommended, not one cherry-picked
 * coolest hour.
 */
export function findGoodWindows(hours: HourPoint[], tightenC = 0, isEstimate = false): WindowDisplay[] {
  return WINDOW_PERIODS.map(({ period, lo, hi }) => {
    const block = coolBlock(hours.filter((h) => h.hour >= lo && h.hour <= hi), tightenC);
    return block ? blockToDisplay(block, period, tightenC, isEstimate) : null;
  }).filter((w): w is WindowDisplay => w !== null);
}

/**
 * FULL-DAY cool spans for the heat-curve CHART only (not the plan's recommended
 * session windows, which stay waking-hours morning/evening — see findGoodWindows).
 * Every hour of the day (0–23, INCLUDING the overnight/sleeping hours) is shaded when
 * it's genuinely cool: not a HARD_STOP and within WINDOW_COMFORT_BAND_C of the day's
 * coolest hour, or below the comfortable floor. So if the small hours stay cool, the
 * chart's green band now extends through the night instead of stopping at ~10pm —
 * showing the real cool stretch. Returns contiguous [startHour, endHour] spans.
 */
export function coolChartSpans(hours: HourPoint[], tightenC = 0): [number, number][] {
  const byHour = new Map<number, HourPoint>();
  for (const h of hours) if (h.hour >= 0 && h.hour < 24) byHour.set(h.hour, h);
  const present = [...byHour.values()];
  const notHardStop = (p: HourPoint) =>
    evaluateEnvironment(p.conditions, tightenC).level !== "HARD_STOP";
  const safe = present.filter(notHardStop);
  if (!safe.length) return [];

  const coolest = safe.reduce((a, b) =>
    b.conditions.heatIndexC < a.conditions.heatIndexC ? b : a,
  );
  const ceiling = Math.max(
    coolest.conditions.heatIndexC + WINDOW_COMFORT_BAND_C,
    HEAT_INDEX_BANDS_C.CAUTION,
  );
  const isCool = (h: number) => {
    const p = byHour.get(h);
    return p != null && p.conditions.heatIndexC <= ceiling && notHardStop(p);
  };

  const spans: [number, number][] = [];
  let start: number | null = null;
  for (let h = 0; h < 24; h++) {
    if (isCool(h)) {
      if (start === null) start = h;
    } else if (start !== null) {
      spans.push([start, h - 1]);
      start = null;
    }
  }
  if (start !== null) spans.push([start, 23]);
  return spans;
}

/**
 * The anchor hour the plan engine should be evaluated at. We pick the best
 * good-window (lowest worst-level, then coolest warm-edge) and return its WARM EDGE
 * conditions — the hottest moment someone would actually be active in the
 * recommended window — so the safety verdict and dose are honest to that window
 * rather than to a single cherry-picked coolest hour. The label still names the
 * window's coolest "sweet spot". Falls back to the single safest hour when no
 * non-hard-stop block exists (so the engine can still hard-stop the day).
 */
export function pickWindowAnchor(hours: HourPoint[], tightenC = 0): SafestWindow {
  const blocks = WINDOW_PERIODS.map(({ lo, hi }) =>
    coolBlock(hours.filter((h) => h.hour >= lo && h.hour <= hi), tightenC),
  ).filter((b): b is HourPoint[] => b !== null);
  if (!blocks.length) return pickSafestWindow(hours, tightenC);

  const warmEdge = (b: HourPoint[]) =>
    b.reduce((a, h) => (h.conditions.heatIndexC > a.conditions.heatIndexC ? h : a));
  const coolest = (b: HourPoint[]) =>
    b.reduce((a, h) => (h.conditions.heatIndexC < a.conditions.heatIndexC ? h : a));
  const worstRank = (b: HourPoint[]) =>
    Math.max(...b.map((h) => rankLevel(evaluateEnvironment(h.conditions, tightenC).level)));

  const best = blocks
    .map((b) => ({ b, edge: warmEdge(b), worst: worstRank(b) }))
    .sort((a, b) =>
      a.worst !== b.worst
        ? a.worst - b.worst
        : a.edge.conditions.heatIndexC - b.edge.conditions.heatIndexC,
    )[0];

  return { label: windowLabel(coolest(best.b).hour), point: best.edge };
}

function to12h(h: number): string {
  const period = h < 12 ? "am" : "pm";
  const hr = h % 12 === 0 ? 12 : h % 12;
  return `${hr}${period}`;
}

function windowLabel(hour: number): string {
  let part: string;
  if (hour < 8) part = "early morning";
  else if (hour < 11) part = "morning";
  else if (hour < 15) part = "midday";
  else if (hour < 18) part = "afternoon";
  else if (hour < 21) part = "evening";
  else part = "night";
  return `${part} (around ${to12h(hour)})`;
}

// ---------------------------------------------------------------------------
// Origin baseline ("what the body is used to")
// ---------------------------------------------------------------------------

// Typical DAILY-PEAK heat index (°C) for each qualitative climate band — the heat
// the body is used to enduring at home, compared like-for-like against the
// destination's daily peak.
export const ORIGIN_BAND_HEAT_INDEX_C: Record<string, number> = {
  COOL: 18,
  TEMPERATE: 24,
  WARM: 30,
  HOT_HUMID: 35,
};

/**
 * Decay-weighted mean of daily values ordered OLDEST→NEWEST. Recent days count more
 * (exponential decay, `halfLifeDays`), mirroring how heat acclimatization fades over
 * ~2 weeks — so the baseline reflects the heat the body is *currently* carrying.
 */
export function decayWeightedMean(oldestFirst: number[], halfLifeDays = 14): number {
  let weightSum = 0;
  let valueSum = 0;
  const n = oldestFirst.length;
  for (let i = 0; i < n; i++) {
    const age = n - 1 - i; // newest day → age 0
    const w = Math.pow(0.5, age / halfLifeDays);
    weightSum += w;
    valueSum += w * oldestFirst[i];
  }
  return weightSum > 0 ? valueSum / weightSum : 0;
}

/**
 * Median of a numeric list. Unlike a mean it's robust to outliers, so a short run of
 * abnormally hot days (an in-progress heatwave) barely moves it — which is exactly why
 * the heatwave reference uses it instead of a recency-weighted mean.
 */
export function median(values: number[]): number {
  if (values.length === 0) return 0;
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 !== 0 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

/**
 * Origin baseline from the home location's RECENT ACTUAL weather: a decay-weighted
 * average of the last `pastDays` daily-peak heat indices (recent days weighted more).
 * This is the physiologically right signal — heat acclimatization is set by the heat
 * you've lived through over the last ~2–3 weeks, and it automatically captures the
 * season. Returns null if it can't be computed (caller falls back to a band).
 */
/**
 * The past `pastDays` days' DAILY-PEAK heat index (°C), ordered oldest→newest. Shared
 * by the origin baseline (decay-weighted, for the travel personas) and the heatwave
 * reference (median, robust to an in-progress wave). Returns null if it can't fetch.
 */
async function pastDailyPeakHeatIndicesC(
  latitude: number,
  longitude: number,
  pastDays: number,
): Promise<number[] | null> {
  const params = new URLSearchParams({
    latitude: String(latitude),
    longitude: String(longitude),
    hourly: "temperature_2m,relative_humidity_2m",
    timezone: "auto",
    past_days: String(Math.max(1, Math.min(92, Math.round(pastDays)))),
    forecast_days: "1",
  });
  const res = await fetch(`${FORECAST_URL}?${params.toString()}`);
  if (!res.ok) return null;
  const data = await res.json();
  const h = data?.hourly;
  const times: string[] = h?.time ?? [];
  if (times.length === 0) return null;

  // Daily PEAK heat index, grouped by calendar day.
  const peakByDay = new Map<string, number>();
  for (let i = 0; i < times.length; i++) {
    const t = h.temperature_2m?.[i];
    const rh = h.relative_humidity_2m?.[i];
    if (t == null || rh == null) continue;
    const day = times[i].slice(0, 10);
    const hi = heatIndexC(t, rh);
    peakByDay.set(day, Math.max(peakByDay.get(day) ?? -Infinity, hi));
  }
  const peaksOldestFirst = [...peakByDay.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([, v]) => v);
  return peaksOldestFirst.length > 0 ? peaksOldestFirst : null;
}

export async function recentOriginBaselineHeatIndexC(
  latitude: number,
  longitude: number,
  pastDays = 21,
  halfLifeDays = 14,
): Promise<number | null> {
  const peaks = await pastDailyPeakHeatIndicesC(latitude, longitude, pastDays);
  return peaks ? decayWeightedMean(peaks, halfLifeDays) : null;
}

/**
 * The heatwave-detection reference: a robust "normal daily high" for this place — the
 * MEDIAN of the last `pastDays` daily-peak heat indices. Using the median (not a
 * recency-weighted mean) means an in-progress heat spike, even one several days long,
 * barely shifts it — so the anomaly still registers when the user is ALREADY inside the
 * wave, instead of the wave quietly redefining "normal" upward. A longer window than the
 * adaptation baseline (default 35 days) makes it steadier still. Null if it can't fetch.
 */
export async function heatwaveNormalHeatIndexC(
  latitude: number,
  longitude: number,
  pastDays = 35,
): Promise<number | null> {
  const peaks = await pastDailyPeakHeatIndicesC(latitude, longitude, pastDays);
  return peaks ? median(peaks) : null;
}

/**
 * Resolve the origin-baseline heat index (°C) from the best available signal: an
 * explicit stored value, else the home's recent-weather decay-weighted baseline,
 * else a qualitative band, else a temperate default.
 */
export async function resolveOriginBaselineHeatIndexC(opts: {
  explicit?: number | null;
  band?: string | null;
  lat?: number | null;
  lon?: number | null;
}): Promise<number> {
  if (typeof opts.explicit === "number") return opts.explicit;
  if (opts.lat != null && opts.lon != null) {
    try {
      const recent = await recentOriginBaselineHeatIndexC(opts.lat, opts.lon);
      if (recent != null) return recent;
    } catch {
      // fall through to band / default
    }
  }
  if (opts.band && ORIGIN_BAND_HEAT_INDEX_C[opts.band] != null) {
    return ORIGIN_BAND_HEAT_INDEX_C[opts.band];
  }
  return ORIGIN_BAND_HEAT_INDEX_C.TEMPERATE;
}

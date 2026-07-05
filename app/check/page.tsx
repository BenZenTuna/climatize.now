"use client";

import { useState } from "react";
import Link from "next/link";
import { Brand } from "@/app/brand";
import { PlaceInput } from "@/app/onboarding/PlaceInput";
import { geocode, type GeoResult } from "@/lib/weather/open-meteo";
import { buildInstantCheck, type InstantCheck } from "@/lib/client-program";
import { fmtTemp, fmtTempRange } from "@/lib/units";
import { SAFE, windLabel, HumidityCard, AirUvCard, SeasonalCard } from "@/app/today/shared";
import { MapPin, Sun, Moon, ArrowRight, Alert, ShieldCheck } from "@/app/icons";
import type { Units, SafetyLevel } from "@/lib/physiology/types";

// Conditions-oriented verdict copy (the SAFE palette is program-oriented; this reads as
// "how is it out there right now", which is what an anonymous check is asking).
const NOW_VERDICT: Record<SafetyLevel, { label: string; sub: string }> = {
  NORMAL: {
    label: "Comfortable right now",
    sub: "It's in the safe range for being active — nothing to work around at this moment.",
  },
  CAUTION: {
    label: "Warm — take it easy right now",
    sub: "It's on the hot side. Keep any activity light, favour shade, and hydrate.",
  },
  HARD_STOP: {
    label: "Dangerous heat right now",
    sub: "It's past the safe limit for being active. Shelter, cool down, and hydrate — don't exert.",
  },
};

function Stat({ label, value, accent }: { label: string; value: string; accent?: string }) {
  return (
    <div className="px-2 py-2 text-center">
      <div className="text-[10px] font-semibold uppercase tracking-widest text-white/70">{label}</div>
      <div className="mt-0.5 text-[17px] font-bold" style={{ color: accent ?? "#fff" }}>
        {value}
      </div>
    </div>
  );
}

export default function CheckPage() {
  const [text, setText] = useState("");
  const [selected, setSelected] = useState<GeoResult | null>(null);
  const [units, setUnits] = useState<Units>("C");
  const [result, setResult] = useState<InstantCheck | null>(null);
  const [loading, setLoading] = useState(false);
  const [geoLoading, setGeoLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function runCheck(lat: number, lon: number, label: string) {
    setError(null);
    setLoading(true);
    setResult(null);
    try {
      const r = await buildInstantCheck(lat, lon, label, units);
      setResult(r);
    } catch {
      setError("Couldn't read the conditions there — check the location or your connection and try again.");
    } finally {
      setLoading(false);
    }
  }

  async function onCheck() {
    if (selected) return runCheck(selected.latitude, selected.longitude, selected.label);
    const q = text.trim();
    if (!q) return setError("Type a city, or use your location.");
    setError(null);
    setLoading(true);
    setResult(null);
    try {
      const geo = await geocode(q);
      if (!geo) {
        setError("Couldn't find that place — try a city name.");
        return;
      }
      await runCheck(geo.latitude, geo.longitude, geo.label);
    } catch {
      setError("Couldn't look that place up — try again.");
    } finally {
      setLoading(false);
    }
  }

  function useMyLocation() {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setError("Location isn't available in this browser — type a city instead.");
      return;
    }
    setError(null);
    setGeoLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGeoLoading(false);
        runCheck(pos.coords.latitude, pos.coords.longitude, "Your location");
      },
      () => {
        setGeoLoading(false);
        setError("Couldn't get your location — type a city instead.");
      },
      { timeout: 10000, maximumAge: 300000 },
    );
  }

  const busy = loading || geoLoading;
  const verdict = result ? NOW_VERDICT[result.nowSafetyLevel] : null;
  const verdictStyle = result ? SAFE[result.nowSafetyLevel] : null;

  return (
    <main className="mx-auto w-full max-w-xl px-4 py-8 sm:px-5">
      <Brand className="mb-6" />

      <header className="rise mb-6 overflow-hidden rounded-3xl border border-orange-100 bg-gradient-to-br from-orange-500 to-amber-500 p-6 text-white shadow-sm">
        <Sun className="h-7 w-7 text-white/90" />
        <h1 className="mt-2 text-2xl font-bold leading-tight sm:text-3xl">Is it safe out there right now?</h1>
        <p className="mt-2 text-sm leading-relaxed text-white/90">
          Check the live heat, the safest window to be outside, and the air &amp; UV for anywhere —
          no sign-up, nothing saved.
        </p>
      </header>

      {/* Location input */}
      <div className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
        <label className="text-sm font-semibold text-slate-700">Where?</label>
        <div className="mt-2">
          <PlaceInput
            placeholder="Type a city…"
            value={text}
            onChange={(v) => {
              setText(v);
              setSelected(null);
            }}
            onSelect={(p) => {
              setSelected(p);
              setText(p.label);
            }}
            selected={selected}
          />
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            onClick={onCheck}
            disabled={busy}
            className="inline-flex items-center gap-1.5 rounded-xl bg-orange-500 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-orange-600 disabled:opacity-50"
          >
            {loading ? "Checking…" : "Check conditions"}
            {!loading && <ArrowRight className="h-4 w-4" />}
          </button>
          <button
            onClick={useMyLocation}
            disabled={busy}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-50 disabled:opacity-50"
          >
            <MapPin className="h-4 w-4" />
            {geoLoading ? "Locating…" : "Use my location"}
          </button>
        </div>
        {error && (
          <p className="mt-3 flex items-start gap-1.5 text-sm text-red-600">
            <Alert className="mt-0.5 h-4 w-4 shrink-0" />
            {error}
          </p>
        )}
      </div>

      {/* Result */}
      {result && verdict && verdictStyle && (
        <div className="mt-5 space-y-4">
          {/* Location + units toggle */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-1.5 text-lg font-bold text-slate-800">
              <MapPin className="h-4 w-4 shrink-0 text-orange-500" />
              <span className="truncate">{result.label}</span>
            </div>
            <div className="flex shrink-0 overflow-hidden rounded-lg border border-slate-200 text-xs font-semibold">
              {(["C", "F"] as const).map((u) => (
                <button
                  key={u}
                  onClick={() => setUnits(u)}
                  className={`px-2.5 py-1 transition-colors ${
                    units === u ? "bg-orange-500 text-white" : "bg-white text-slate-500 hover:bg-slate-50"
                  }`}
                >
                  °{u}
                </button>
              ))}
            </div>
          </div>

          {/* Right-now hero + verdict */}
          <section
            className="overflow-hidden rounded-[20px] text-white shadow-sm"
            style={{ background: "linear-gradient(135deg,#f97316,#f59e0b)" }}
          >
            <div className="grid grid-cols-4 border-b border-white/15">
              <Stat label="Now" value={fmtTemp(result.now.tempC, units)} />
              <Stat label="Feels" value={fmtTemp(result.now.apparentTempC, units)} accent="#fff7ed" />
              <Stat label="Humidity" value={`${Math.round(result.now.humidityPct)}%`} />
              <Stat label="Wind" value={windLabel(result.windKmh, units)} />
            </div>
          </section>

          <section className="rounded-[20px] p-4" style={{ background: verdictStyle.bg, border: `1px solid ${verdictStyle.border}` }}>
            <div className="flex items-center gap-2">
              <span style={{ color: verdictStyle.accent }} className="flex">
                {result.nowSafetyLevel === "HARD_STOP" ? (
                  <Alert className="h-5 w-5 shrink-0" />
                ) : (
                  <ShieldCheck className="h-5 w-5 shrink-0" />
                )}
              </span>
              <span className="text-[15px] font-bold" style={{ color: verdictStyle.accent }}>
                {verdict.label}
              </span>
            </div>
            <p className="mt-1.5 text-[13.5px] leading-relaxed text-[#44403c]">
              {result.nowSummary ? result.nowSummary[0].toUpperCase() + result.nowSummary.slice(1) + "." : verdict.sub}
            </p>

            {/* Best window / comfortable all day */}
            <div className="mt-3 border-t pt-3" style={{ borderColor: verdictStyle.border }}>
              {result.timingMatters && result.goodWindows.length > 0 ? (
                <>
                  <div className="text-[11px] font-semibold uppercase tracking-widest text-[#78716c]">
                    Best time to be outside
                  </div>
                  <div className="mt-1.5 flex flex-col gap-1.5">
                    {result.goodWindows.map((w) => (
                      <div key={w.period} className="flex items-center gap-2 text-[13.5px] text-[#44403c]">
                        {w.period === "morning" ? (
                          <Sun className="h-4 w-4 text-amber-500" />
                        ) : (
                          <Moon className="h-4 w-4 text-indigo-400" />
                        )}
                        <span className="font-semibold capitalize">{w.period}</span>
                        <span className="font-mono text-[12px] text-[#78716c]">{w.timeRange}</span>
                        <span className="text-[12px] font-semibold text-[#c2410c]">
                          feels {fmtTempRange(w.feelsLowC, w.feelsHighC, units)}
                        </span>
                      </div>
                    ))}
                  </div>
                  <p className="mt-2 text-[12.5px] text-[#78716c]">
                    Hottest part of the day feels like{" "}
                    <strong className="text-[#c2410c]">{fmtTemp(result.peakFeelsLikeC, units)}</strong>.
                  </p>
                </>
              ) : (
                <p className="text-[13.5px] text-[#44403c]">
                  <Sun className="mr-1 inline h-4 w-4 text-amber-500" />
                  Comfortable all day — head out whenever suits you (peak feels like{" "}
                  {fmtTemp(result.peakFeelsLikeC, units)}).
                </p>
              )}
            </div>
          </section>

          {/* Humidity + air/UV + seasonal context (reused from the Today view) */}
          <HumidityCard fact={result.humidity} />
          <AirUvCard air={result.airQuality} uv={result.uv} />
          {result.seasonal && <SeasonalCard ctx={result.seasonal} units={units} />}

          {/* Honesty note + CTA */}
          <p className="text-[12.5px] leading-relaxed text-slate-500">
            This is a general read for that spot — not personalised. A daily plan factors in your
            health screening, adapts to how you feel, and ramps you up safely over time.
          </p>
          <Link
            href="/onboarding"
            className="flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 px-4 py-3 text-sm font-semibold text-white shadow-sm transition-opacity hover:opacity-95"
          >
            Build my daily heat plan
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      )}

      {!result && !busy && (
        <p className="mt-6 text-center text-sm text-slate-400">
          Already have a plan?{" "}
          <Link href="/today" className="text-orange-500 underline">
            Go to today
          </Link>
        </p>
      )}
    </main>
  );
}

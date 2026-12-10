"use client";

// Sign-up in three short steps:
//   1. Where — the place the plan is for (carried over from the front page's quick check),
//      the person's situation there, and where their body is used to.
//   2. Health — the screening questions (they shape or pause the plan).
//   3. Confirm — the goal worked out from step 1 (changeable), units, and the disclaimer.
// The goal is derived (lib/goal.ts) instead of asking people to pick one of four goals.

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { geocode, resolveOriginBaselineHeatIndexC, type GeoResult } from "@/lib/weather/open-meteo";
import { saveState, loadState, takeHandoff, clearHandoff, SNAPSHOT_KEY, type AppState } from "@/lib/store";
import { derivePersona, situationFromPersona, defaultUnits, localDateKey, daysUntilDateKey, type Situation, type StayLength } from "@/lib/goal";
import type { AgeBand, Persona, ScreeningFlags, Units } from "@/lib/physiology/types";
import { PlaceInput } from "./PlaceInput";
import { ArrowRight, Droplet, Flame, Home, MapPin, Sun, Thermometer } from "@/app/icons";

const SITUATIONS: { value: Situation; icon: React.ReactNode; title: string; blurb: string }[] = [
  { value: "LIVE", icon: <Home className="h-5 w-5" />, title: "I live here", blurb: "Hot spells or a heatwave at home." },
  { value: "MOVED", icon: <Thermometer className="h-5 w-5" />, title: "I've moved here, or I'm staying 2+ weeks", blurb: "Build real heat tolerance over about two weeks." },
  { value: "TRIP", icon: <Sun className="h-5 w-5" />, title: "I'm here on a short trip", blurb: "Make the most of the days you have, safely." },
  { value: "PRETRIP", icon: <MapPin className="h-5 w-5" />, title: "I'm not there yet — travelling soon", blurb: "Start preparing at home before you go." },
];

const GOALS: Record<Persona, { icon: React.ReactNode; title: string; blurb: string }> = {
  HEATWAVE_READY: {
    icon: <Flame className="h-5 w-5" />,
    title: "Get through hot spells at home",
    blurb: "Each day judged against what's normal where you live: prepare when heat is coming, cope safely while it's here.",
  },
  ACCLIMATIZER: {
    icon: <Thermometer className="h-5 w-5" />,
    title: "Adapt to the heat here",
    blurb: "A two-week program that builds your heat tolerance step by step, read from the live weather each day.",
  },
  VACATIONER: {
    icon: <Sun className="h-5 w-5" />,
    title: "Make the most of a short trip",
    blurb: "A gentler plan: enjoy the cooler hours, avoid the worst, and feel better each day.",
  },
  LEARN_TO_SWEAT: {
    icon: <Droplet className="h-5 w-5" />,
    title: "Restore my sweat response",
    blurb: "After lots of air conditioning, gently retrain your body to sweat efficiently again.",
  },
};

/** Goals that make sense to switch to, per situation (pre-trip: the stay length decides). */
const ALTERNATIVES: Record<Situation, Persona[]> = {
  LIVE: ["HEATWAVE_READY", "LEARN_TO_SWEAT"],
  MOVED: ["ACCLIMATIZER", "VACATIONER", "LEARN_TO_SWEAT"],
  TRIP: ["VACATIONER", "ACCLIMATIZER"],
  PRETRIP: [],
};

const HEALTH: [keyof ScreeningFlags, string][] = [
  ["heartCondition", "Heart condition"],
  ["kidneyCondition", "Kidney condition"],
  ["pregnant", "Pregnant"],
  ["otherHeatCondition", "Other condition affecting heat tolerance"],
  ["takingDiuretics", "Taking diuretics (water pills)"],
  ["takingBetaBlockers", "Taking beta-blockers"],
  ["takingAnticholinergics", "Taking anticholinergics"],
];

const NO_FLAGS: Omit<ScreeningFlags, "ageBand"> = {
  heartCondition: false,
  kidneyCondition: false,
  pregnant: false,
  takingDiuretics: false,
  takingBetaBlockers: false,
  takingAnticholinergics: false,
  otherHeatCondition: false,
};

const field =
  "w-full rounded-xl border border-slate-300 px-3 py-2 text-slate-900 outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-200";
const card = "rounded-2xl border border-slate-100 bg-white p-4 shadow-sm";
const legend = "text-sm font-semibold text-slate-700";
const choice =
  "flex cursor-pointer items-start gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm transition has-[:checked]:border-orange-400 has-[:checked]:bg-orange-50 has-[:checked]:ring-2 has-[:checked]:ring-orange-200";

function titleCase(s: string): string {
  return s.toLowerCase().replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

function asGeo(p: { label: string; lat: number; lon: number }): GeoResult {
  return { label: p.label, latitude: p.lat, longitude: p.lon, timezone: "auto" };
}

export default function OnboardingForm() {
  const router = useRouter();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  // Step 1
  const [placeText, setPlaceText] = useState("");
  const [placeSel, setPlaceSel] = useState<GeoResult | null>(null);
  const [situation, setSituation] = useState<Situation | null>(null);
  const [homeText, setHomeText] = useState("");
  const [homeSel, setHomeSel] = useState<GeoResult | null>(null);
  const [band, setBand] = useState("");
  const [tripEnd, setTripEnd] = useState("");
  const [arrival, setArrival] = useState("");
  const [stay, setStay] = useState<StayLength>("SHORT");
  // Step 2
  const [ageBand, setAgeBand] = useState<AgeBand>("18_64");
  const [flags, setFlags] = useState(NO_FLAGS);
  // Step 3
  const [goal, setGoal] = useState<Persona | null>(null);
  const [changingGoal, setChangingGoal] = useState(false);
  const [units, setUnits] = useState<Units>("C");
  const [ack, setAck] = useState(false);

  // Prefill: a place handed over from the front page, else the saved plan's details
  // (someone starting a new plan from "Welcome back" or "Program complete").
  useEffect(() => {
    const saved = loadState();
    const handoff = takeHandoff();
    setUnits(saved?.units ?? defaultUnits(navigator.language));
    if (handoff) {
      setPlaceText(handoff.label);
      setPlaceSel(asGeo(handoff));
    } else if (saved) {
      setPlaceText(saved.current.label);
      setPlaceSel(asGeo(saved.current));
    }
    if (!saved) return;
    const sit = situationFromPersona(saved.persona, !!saved.arrivalDate);
    setSituation(sit);
    if (saved.origin.lat != null && saved.origin.lon != null && saved.persona !== "HEATWAVE_READY") {
      setHomeText(saved.origin.label);
      setHomeSel(asGeo({ label: saved.origin.label, lat: saved.origin.lat, lon: saved.origin.lon }));
    } else if (saved.origin.band) {
      setBand(saved.origin.band);
    }
    const { ageBand: savedAge, ...savedFlags } = saved.screening;
    setAgeBand(savedAge);
    setFlags(savedFlags);
    setGoal(saved.persona);
  }, []);

  const derived = situation ? derivePersona(situation, stay) : null;
  const chosenGoal: Persona | null =
    situation && goal && (ALTERNATIVES[situation].includes(goal) || goal === derived) ? goal : derived;
  const placeName = (placeSel?.label ?? placeText).split(",")[0] || "there";

  async function resolvePlace(sel: GeoResult | null, text: string): Promise<GeoResult | null> {
    if (sel) return sel;
    return text.trim() ? await geocode(text).catch(() => null) : null;
  }

  async function nextFromStep1() {
    setError(null);
    if (!situation) return setError("Choose the option that fits you best.");
    setPending(true);
    try {
      const place = await resolvePlace(placeSel, placeText);
      if (!place)
        return setError(
          placeText.trim()
            ? `Couldn't find "${placeText}". Pick a suggestion, or try a city like "Dubai".`
            : situation === "PRETRIP"
              ? "Where are you travelling to?"
              : "Where are you? Type your city.",
        );
      setPlaceSel(place);
      setPlaceText(place.label);
      if (situation !== "LIVE") {
        const home = await resolvePlace(homeSel, homeText);
        if (!home && homeText.trim() && !band)
          return setError(`Couldn't find "${homeText}". Pick a suggestion, or choose a climate instead.`);
        if (!home && !band) return setError("Where is your body used to? A home city, or pick a climate.");
        if (home) {
          setHomeSel(home);
          setHomeText(home.label);
        }
      }
      if (situation === "PRETRIP") {
        if (!arrival) return setError("When do you arrive?");
        const days = daysUntilDateKey(new Date(), arrival);
        if (days < 1) return setError("If you've already arrived, choose \"I'm here on a short trip\" or \"I've moved here\" instead.");
        if (days > 365) return setError("Pick an arrival date within the next year.");
      }
      setStep(2);
      window.scrollTo({ top: 0 });
    } finally {
      setPending(false);
    }
  }

  async function finish() {
    setError(null);
    if (!situation || !placeSel || !chosenGoal) return setStep(1);
    if (!ack) return setError("Please read and accept the disclaimer before continuing.");
    setPending(true);
    try {
      const live = situation === "LIVE";
      const home = live ? placeSel : homeSel;
      const useBand = !live && !home && band ? band : null;
      const baselineHeatIndexC = await resolveOriginBaselineHeatIndexC({
        lat: home?.latitude,
        lon: home?.longitude,
        band: useBand,
      });
      const preTrip = situation === "PRETRIP";
      const [ay, am, ad] = preTrip ? arrival.split("-").map(Number) : [0, 0, 0];

      const state: AppState = {
        version: 1,
        persona: chosenGoal,
        units,
        origin: {
          label: home?.label ?? (useBand ? `${titleCase(useBand)} climate` : "Not specified"),
          lat: home?.latitude ?? null,
          lon: home?.longitude ?? null,
          band: useBand,
          baselineHeatIndexC,
        },
        current: { label: placeSel.label, lat: placeSel.latitude, lon: placeSel.longitude },
        screening: { ageBand, ...flags },
        tripEndISO: situation === "TRIP" && tripEnd ? new Date(tripEnd).toISOString() : null,
        // Pre-trip: the program itself starts on arrival day; until then Today shows the prep plan.
        startISO: preTrip ? new Date(ay, am - 1, ad).toISOString() : new Date().toISOString(),
        dayOffset: 0,
        logs: {},
        history: {},
        arrivalDate: preTrip ? arrival : null,
        preTripLog: {},
      };
      saveState(state);
      clearHandoff();
      try {
        window.localStorage.removeItem(SNAPSHOT_KEY);
      } catch {
        // nothing saved to clear
      }
      router.push("/today");
    } finally {
      setPending(false);
    }
  }

  const today = localDateKey(new Date());

  return (
    <div className="flex flex-col gap-5">
      <StepDots step={step} />

      {step === 1 && (
        <>
          <fieldset className={`flex flex-col gap-2 ${card}`}>
            <legend className={legend}>
              {situation === "PRETRIP" ? "Where are you travelling to?" : "Where is the plan for?"}
            </legend>
            <PlaceInput
              ariaLabel="Place"
              placeholder={situation === "PRETRIP" ? "Destination, e.g. Bangkok" : "City, e.g. Dubai"}
              value={placeText}
              onChange={(v) => {
                setPlaceText(v);
                setPlaceSel(null);
              }}
              onSelect={(p) => {
                setPlaceText(p.label);
                setPlaceSel(p);
              }}
              selected={placeSel}
            />
            <p className="text-xs text-slate-500">
              Your browser reads the weather there directly — your location never leaves your device.
            </p>
          </fieldset>

          <fieldset className="flex flex-col gap-2.5">
            <legend className={`${legend} mb-1`}>What fits you best?</legend>
            {SITUATIONS.map((s) => (
              <label key={s.value} className={choice}>
                <input
                  type="radio"
                  name="situation"
                  value={s.value}
                  className="sr-only"
                  checked={situation === s.value}
                  onChange={() => {
                    setSituation(s.value);
                    setGoal(null);
                  }}
                />
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-orange-100 text-orange-600">{s.icon}</span>
                <span>
                  <span className="block font-semibold text-slate-900">{s.title}</span>
                  <span className="mt-0.5 block text-sm text-slate-600">{s.blurb}</span>
                </span>
              </label>
            ))}
          </fieldset>

          {situation === "PRETRIP" && (
            <fieldset className={`flex flex-col gap-3 ${card}`}>
              <legend className={legend}>Your trip</legend>
              <label className="flex flex-wrap items-center gap-2 text-sm text-slate-700">
                You arrive on
                <input type="date" min={today} value={arrival} onChange={(e) => setArrival(e.target.value)} className={field + " w-auto"} aria-label="Arrival date" />
              </label>
              <div className="flex flex-wrap items-center gap-2 text-sm text-slate-700">
                Staying
                {(
                  [
                    ["SHORT", "less than 2 weeks"],
                    ["LONG", "2 weeks or more"],
                  ] as const
                ).map(([v, label]) => (
                  <label key={v} className="cursor-pointer rounded-full border border-slate-300 px-3 py-1 has-[:checked]:border-orange-400 has-[:checked]:bg-orange-50 has-[:checked]:text-orange-800">
                    <input type="radio" name="stay" className="sr-only" checked={stay === v} onChange={() => setStay(v)} />
                    {label}
                  </label>
                ))}
              </div>
            </fieldset>
          )}

          {situation && situation !== "LIVE" && (
            <fieldset className={`flex flex-col gap-2 ${card}`}>
              <legend className={legend}>Where is your body used to?</legend>
              <PlaceInput
                ariaLabel="Home city"
                placeholder="Home city, e.g. London"
                value={homeText}
                onChange={(v) => {
                  setHomeText(v);
                  setHomeSel(null);
                }}
                onSelect={(p) => {
                  setHomeText(p.label);
                  setHomeSel(p);
                }}
                selected={homeSel}
              />
              <div className="flex items-center gap-2 text-sm text-slate-600">
                <span className="whitespace-nowrap">or pick a climate:</span>
                <select value={band} onChange={(e) => setBand(e.target.value)} className={field + " max-w-xs"} aria-label="Home climate">
                  <option value="">—</option>
                  <option value="COOL">Cool</option>
                  <option value="TEMPERATE">Temperate / mild</option>
                  <option value="WARM">Warm</option>
                  <option value="HOT_HUMID">Hot &amp; humid</option>
                </select>
              </div>
              <p className="text-xs text-slate-500">
                We estimate what your body is used to from your home&apos;s recent weather. The gap between
                that and {placeName} is what the plan works on.
              </p>
            </fieldset>
          )}

          {situation === "TRIP" && (
            <label className={`flex flex-wrap items-center gap-2 text-sm text-slate-700 ${card}`}>
              Trip ends (optional)
              <input type="date" min={today} value={tripEnd} onChange={(e) => setTripEnd(e.target.value)} className={field + " w-auto"} />
            </label>
          )}

          {situation === "LIVE" && (
            <p className="rounded-xl bg-orange-50 px-3 py-2 text-sm text-orange-800">
              That&apos;s all we need here — each day is compared with what&apos;s normal for {placeName}.
            </p>
          )}
        </>
      )}

      {step === 2 && (
        <fieldset className="flex flex-col gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4">
          <legend className={`${legend} px-1`}>A few health questions, for your safety</legend>
          <p className="text-sm text-slate-600">
            These change how the heat treats you, so they shape — or pause — your plan. They stay on
            your device. Tick any that apply.
          </p>
          <label className="flex items-center gap-2 text-sm text-slate-700">
            Age
            <select value={ageBand} onChange={(e) => setAgeBand(e.target.value as AgeBand)} className={field + " w-auto"}>
              <option value="UNDER_18">Under 18</option>
              <option value="18_64">18–64</option>
              <option value="65_PLUS">65 or older</option>
            </select>
          </label>
          <div className="grid gap-2 sm:grid-cols-2">
            {HEALTH.map(([name, label]) => (
              <label
                key={name}
                className="flex cursor-pointer items-center gap-2 rounded-lg bg-white/60 px-2 py-2 text-sm text-slate-700 has-[:checked]:bg-white has-[:checked]:ring-1 has-[:checked]:ring-amber-300"
              >
                <input
                  type="checkbox"
                  checked={!!flags[name as keyof typeof flags]}
                  onChange={(e) => setFlags({ ...flags, [name]: e.target.checked })}
                  className="h-4 w-4 accent-orange-500"
                />
                {label}
              </label>
            ))}
          </div>
          <p className="text-xs text-slate-500">None of these? Just continue.</p>
        </fieldset>
      )}

      {step === 3 && chosenGoal && situation && (
        <>
          <section className={card}>
            <div className={legend}>Your plan</div>
            <div className="mt-2 flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-orange-100 text-orange-600">{GOALS[chosenGoal].icon}</span>
              <span>
                <span className="block font-semibold text-slate-900">{GOALS[chosenGoal].title}</span>
                <span className="mt-0.5 block text-sm text-slate-600">{GOALS[chosenGoal].blurb}</span>
              </span>
            </div>
            <p className="mt-3 text-sm text-slate-600">
              {situation === "PRETRIP"
                ? `Until you arrive, a short at-home prep plan (warm baths or sauna) gets you ready. From arrival day, this plan takes over in ${placeName}.`
                : `For ${placeSel?.label ?? placeName}.`}
            </p>
            {ALTERNATIVES[situation].length > 1 && !changingGoal && (
              <button onClick={() => setChangingGoal(true)} className="mt-2 text-sm font-semibold text-orange-600 underline">
                Not quite right? Choose another goal
              </button>
            )}
            {changingGoal && (
              <div className="mt-3 grid gap-2">
                {ALTERNATIVES[situation].map((p) => (
                  <label key={p} className={choice}>
                    <input type="radio" name="goal" className="sr-only" checked={chosenGoal === p} onChange={() => setGoal(p)} />
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-orange-100 text-orange-600">{GOALS[p].icon}</span>
                    <span>
                      <span className="block text-sm font-semibold text-slate-900">{GOALS[p].title}</span>
                      <span className="block text-xs text-slate-600">{GOALS[p].blurb}</span>
                    </span>
                  </label>
                ))}
              </div>
            )}
          </section>

          <div className={`flex items-center gap-3 ${card}`}>
            <span className="text-sm text-slate-700">Temperatures in</span>
            <div className="flex overflow-hidden rounded-lg border border-slate-300">
              {(["C", "F"] as const).map((u) => (
                <label key={u} className="cursor-pointer px-3 py-1.5 text-sm has-[:checked]:bg-orange-500 has-[:checked]:text-white">
                  <input type="radio" name="units" className="sr-only" checked={units === u} onChange={() => setUnits(u)} />°{u}
                </label>
              ))}
            </div>
          </div>

          <div className="space-y-1.5 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-amber-800">Important — please read</p>
            <p>
              climatize.now is a <strong>general wellbeing tool, not a medical device</strong>. It offers
              rules-based heat-adaptation guidance and is{" "}
              <strong>not a substitute for professional medical advice, diagnosis, or treatment.</strong>
            </p>
            <p>
              <strong>There is no AI running in the app.</strong> Its recommendations were designed and
              programmed with the help of AI during development, then published as a fixed, transparent set of
              rules — they are not generated live and are not personalised by any AI while you use it.
            </p>
            <p>
              By using this platform you accept full responsibility for your own health and safety. All
              recommendations are used entirely <strong>at your own risk.</strong> If you have any
              medical condition, consult a qualified healthcare professional before following any heat
              acclimatization programme.
            </p>
            <p>
              To the fullest extent permitted by law, the creators of climatize.now accept{" "}
              <strong>no liability</strong> for any injury, illness, or adverse health outcome arising from
              use of these recommendations. Nothing here removes any liability that cannot be excluded by law.
            </p>
          </div>

          <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-slate-200 bg-white p-4 text-sm text-slate-700 shadow-sm">
            <input type="checkbox" checked={ack} onChange={(e) => setAck(e.target.checked)} className="mt-0.5 h-4 w-4 shrink-0 accent-orange-500" />
            <span>
              I have read the disclaimer above. I understand this is{" "}
              <strong>general wellbeing guidance — not a medical device and not professional medical
              advice</strong>, and that I use all recommendations <strong>at my own risk</strong>. I will
              stop and seek medical help immediately if I feel unwell.
            </span>
          </label>
        </>
      )}

      {error && (
        <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
          {error}
        </p>
      )}

      <div className="flex gap-2">
        {step > 1 && (
          <button
            type="button"
            onClick={() => {
              setError(null);
              setStep((step - 1) as 1 | 2);
            }}
            className="rounded-2xl border border-slate-200 bg-white px-5 py-3.5 font-semibold text-slate-600 hover:bg-slate-50"
          >
            Back
          </button>
        )}
        <button
          type="button"
          disabled={pending}
          onClick={() => {
            if (step === 1) void nextFromStep1();
            else if (step === 2) {
              setError(null);
              setStep(3);
              window.scrollTo({ top: 0 });
            } else void finish();
          }}
          className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-orange-500 to-orange-600 px-5 py-3.5 font-semibold text-white shadow-lg shadow-orange-600/20 transition hover:from-orange-600 hover:to-orange-700 disabled:opacity-60"
        >
          {pending ? (
            step === 3 ? "Reading the weather…" : "Checking…"
          ) : (
            <>
              {step === 3 ? (situation === "PRETRIP" ? "Start my prep plan" : "Build my first day") : "Continue"}
              <ArrowRight className="h-4 w-4" />
            </>
          )}
        </button>
      </div>
    </div>
  );
}

function StepDots({ step }: { step: 1 | 2 | 3 }) {
  const labels = ["Where", "Health", "Confirm"];
  return (
    <ol className="flex items-center gap-2" aria-label={`Step ${step} of 3`}>
      {labels.map((l, i) => {
        const n = i + 1;
        const on = n <= step;
        return (
          <li key={l} className="flex flex-1 items-center gap-2">
            <span
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold"
              style={on ? { background: "#f97316", color: "#fff" } : { background: "#f5f5f4", color: "#a8a29e" }}
            >
              {n}
            </span>
            <span className={`text-sm font-semibold ${n === step ? "text-slate-900" : "text-slate-400"}`}>{l}</span>
            {n < 3 && <span className="h-px flex-1 bg-slate-200" />}
          </li>
        );
      })}
    </ol>
  );
}

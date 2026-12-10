"use client";

// Shown instead of the plan when someone comes back after a week or more without using
// the app. Heat adaptation fades within a few weeks without heat, so carrying on as if
// nothing happened ("Day 156 of 14") would be wrong — this asks what's true now.

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { AppState } from "@/lib/store";
import { currentProgramDay, daysAway, programLength } from "@/lib/client-program";
import { recentOriginBaselineHeatIndexC } from "@/lib/weather/open-meteo";
import { DC_CARD } from "@/app/dc-styles";
import { ArrowRight, MapPin, RotateCcw, Sun } from "@/app/icons";
import { AppHeader, Disclaimer, WarningSigns } from "@/app/today/chrome";
import type { Units } from "@/lib/physiology/types";

function awayPhrase(days: number): string {
  if (days < 14) return `${days} days`;
  if (days < 60) return `about ${Math.round(days / 7)} weeks`;
  return `about ${Math.round(days / 30)} months`;
}

export function WelcomeBack({
  state,
  update,
  onStartOver,
}: {
  state: AppState;
  update: (s: AppState) => void;
  onStartOver: () => void;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const away = daysAway(state);
  const D = currentProgramDay(state);
  const stillInProgram = D < programLength(state);
  const city = state.current.label.split(",")[0];
  const since = new Date(state.startISO).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
  const setUnits = (u: Units) => update({ ...state, units: u });

  async function startFresh() {
    setPending(true);
    try {
      // What the body is used to has moved on too: re-read home's recent weather when we
      // know where home is (falls back to the stored value if that fails).
      let baseline = state.origin.baselineHeatIndexC;
      if (state.origin.lat != null && state.origin.lon != null) {
        const recent = await recentOriginBaselineHeatIndexC(state.origin.lat, state.origin.lon).catch(() => null);
        if (recent != null) baseline = recent;
      }
      update({
        ...state,
        origin: { ...state.origin, baselineHeatIndexC: baseline },
        startISO: new Date().toISOString(),
        dayOffset: 0,
        logs: {},
        history: {},
        tripEndISO: null,
        arrivalDate: null,
        preTripLog: {},
        completionAck: false,
        resumedDay: undefined,
      });
    } finally {
      setPending(false);
    }
  }

  const option =
    "flex w-full items-start gap-3 rounded-[16px] border px-4 py-3.5 text-left transition-colors";

  return (
    <main className="mx-auto flex w-full max-w-[560px] flex-col gap-3.5 px-[15px] pb-12 pt-[18px]">
      <AppHeader subtitle="Welcome back" units={state.units} setUnits={setUnits} onStartOver={onStartOver} />

      <section className="rounded-[22px] p-5 text-white shadow-[0_18px_38px_-26px_rgba(234,88,12,.55)]" style={{ background: "linear-gradient(135deg,#fb923c 0%,#f97316 52%,#ea580c 100%)" }}>
        <Sun className="h-7 w-7 text-white/90" />
        <h1 className="mt-2 text-[24px] font-bold leading-tight tracking-[-.02em]">Welcome back</h1>
        <p className="mt-1.5 text-[14px] leading-[1.55] text-white/90">
          {`It's been ${awayPhrase(away)} since you last used climatize.now.`} Heat adaptation fades
          within a few weeks without heat, so we won&apos;t pick up as if nothing happened. What&apos;s true
          now?
        </p>
      </section>

      <button
        onClick={startFresh}
        disabled={pending}
        className={`${option} border-orange-300 bg-orange-50 hover:bg-orange-100 disabled:opacity-60`}
      >
        <RotateCcw className="mt-0.5 h-5 w-5 shrink-0 text-orange-600" />
        <span>
          <span className="block text-[15px] font-bold text-stone-900">
            {pending ? "Setting up…" : `Start a fresh plan in ${city}`}
          </span>
          <span className="mt-0.5 block text-[13px] leading-[1.45] text-stone-600">
            Same places and health answers, starting gently from day 1. Best if you&apos;ve been away
            from the heat.
          </span>
        </span>
      </button>

      <button onClick={() => router.push("/onboarding")} className={`${option} border-[#f0e7db] bg-white hover:bg-orange-50`}>
        <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-orange-500" />
        <span>
          <span className="block text-[15px] font-bold text-stone-900">I&apos;m somewhere else now</span>
          <span className="mt-0.5 block text-[13px] leading-[1.45] text-stone-600">
            New place, new trip, or your health has changed — update your details (they&apos;re filled in
            for you).
          </span>
        </span>
      </button>

      {stillInProgram && (
        <button onClick={() => update({ ...state, resumedDay: D })} className={`${option} border-[#f0e7db] bg-white hover:bg-orange-50`}>
          <ArrowRight className="mt-0.5 h-5 w-5 shrink-0 text-orange-500" />
          <span>
            <span className="block text-[15px] font-bold text-stone-900">Pick up where I left off</span>
            <span className="mt-0.5 block text-[13px] leading-[1.45] text-stone-600">
              Day {D + 1} of {programLength(state)}. Your plan is eased to account for the days away.
            </span>
          </span>
        </button>
      )}

      <button onClick={() => router.push("/check")} className={`${option} border-transparent bg-transparent hover:bg-white`}>
        <Sun className="mt-0.5 h-5 w-5 shrink-0 text-amber-500" />
        <span>
          <span className="block text-[15px] font-bold text-stone-900">Just check today&apos;s heat</span>
          <span className="mt-0.5 block text-[13px] leading-[1.45] text-stone-600">A quick read on any place — no plan.</span>
        </span>
      </button>

      <p className={`${DC_CARD} text-[12.5px] leading-[1.5] text-[#78716c]`}>
        Your health answers are from {since}. If anything has changed — a new condition, new
        medicines, a pregnancy — choose &ldquo;I&apos;m somewhere else now&rdquo; to update them first.
      </p>

      <WarningSigns />
      <Disclaimer />
    </main>
  );
}

"use client";

// No live weather and no copy of TODAY's plan for this place. An older plan is not
// reused as today's: without today's weather the safety overlay can't confirm it's safe,
// so — like the overlay's own fail-safe (decisions D40) — heat exposure is withheld until
// the weather can be read again. What stays useful offline: cooling basics, the warning
// signs, and logging a check-in (it's saved on the device).

import Link from "next/link";
import type { AppState } from "@/lib/store";
import { savedAtLabel, type PlanSnapshot } from "@/lib/offline";
import { DC_CARD, DC_MONO_HEAD } from "@/app/dc-styles";
import { ArrowRight, Droplet, Home, RotateCcw, Wind } from "@/app/icons";
import { AppHeader, Disclaimer, WarningSigns } from "@/app/today/chrome";
import type { Units } from "@/lib/physiology/types";

const COOL_BASICS = [
  "Stay somewhere cool through the hottest hours — air conditioning if you have it, otherwise the shadiest, breeziest spot.",
  "Cool your skin: a cool (not ice-cold) shower, damp cloths on your neck and wrists, air moving over damp skin.",
  "Sip water steadily through the day; add some salt or electrolytes if you've been sweating.",
  "Skip exertion in the sun until you can check today's heat.",
];

export function OfflineScreen({
  state,
  snapshot,
  onRetry,
  onStartOver,
  setUnits,
}: {
  state: AppState;
  snapshot: PlanSnapshot | null;
  onRetry: () => void;
  onStartOver: () => void;
  setUnits: (u: Units) => void;
}) {
  const offline = typeof navigator !== "undefined" && navigator.onLine === false;
  return (
    <main className="mx-auto flex w-full max-w-[560px] flex-col gap-3.5 px-[15px] pb-12 pt-[18px]">
      <AppHeader subtitle="Heat adaptation" units={state.units} setUnits={setUnits} onStartOver={onStartOver} />

      <section className="rounded-[20px] border border-[#fde68a] bg-[#fffbeb] p-4">
        <div className="text-[16px] font-bold text-[#78350f]">
          {offline ? "You're offline" : "Can't reach the weather service"}
        </div>
        <p className="mt-1.5 text-[13.5px] leading-[1.55] text-[#92400e]">
          Today&apos;s plan needs today&apos;s live weather — without it we can&apos;t check it&apos;s safe,
          so <strong>no heat session until we can read it</strong>. We&apos;ll try again as soon as
          you&apos;re back online.
        </p>
        {snapshot && (
          <p className="mt-2 text-[12.5px] leading-[1.5] text-[#a16207]">
            Your last saved plan is from {savedAtLabel(snapshot)}. Heat changes day to day, so we
            don&apos;t reuse it for today.
          </p>
        )}
        <button
          onClick={onRetry}
          className="mt-3 inline-flex items-center gap-1.5 rounded-[12px] bg-orange-600 px-4 py-2 text-[13.5px] font-bold text-white hover:bg-orange-700"
        >
          <RotateCcw className="h-4 w-4" /> Try again
        </button>
      </section>

      <section className={DC_CARD}>
        <span className={DC_MONO_HEAD}>Staying cool meanwhile</span>
        <ul className="mt-3 flex flex-col gap-2.5">
          {COOL_BASICS.map((s, i) => (
            <li key={i} className="flex items-start gap-2.5 text-[13.5px] leading-[1.5] text-[#44403c]">
              <span className="mt-0.5 text-orange-500">
                {i === 0 ? <Home className="h-4 w-4" /> : i === 1 ? <Wind className="h-4 w-4" /> : <Droplet className="h-4 w-4" />}
              </span>
              <span>{s}</span>
            </li>
          ))}
        </ul>
      </section>

      <WarningSigns />

      <Link
        href="/log"
        className="flex items-center justify-center gap-2 rounded-[16px] border border-orange-200 bg-white p-3.5 text-[14px] font-bold text-orange-700"
      >
        Log a check-in — it saves on your device <ArrowRight className="h-4 w-4" />
      </Link>

      <Disclaimer />
    </main>
  );
}

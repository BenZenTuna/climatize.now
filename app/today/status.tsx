"use client";

// Small status cards that sit at the top of Today, above the plan, on both layouts:
//   OfflineBanner       — showing today's saved copy because the weather can't be read
//   LogYesterdayCard    — yesterday had a session but no check-in: answer in one tap
//   ProgramCompleteCard — the program just finished; what keep-it mode means
//   PreTripCreditNote   — first days after a pre-trip prep: what it bought you

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { AppState, StoredLog } from "@/lib/store";
import { currentProgramDay, programLength } from "@/lib/client-program";
import { Check, Clock, Sparkle } from "@/app/icons";

/** Yesterday is worth asking about: it had a session planned and nothing was logged. */
export function needsYesterdayCheckIn(state: AppState): boolean {
  const D = currentProgramDay(state);
  if (D < 1 || state.persona === "HEATWAVE_READY") return false;
  return !state.logs[D - 1] && (state.history[D - 1]?.targetMinutes ?? 0) > 0;
}

const QUICK: Record<"good" | "hard" | "skipped", StoredLog> = {
  // "Felt good" scores as a good day; "it was hard" as a strain day (the plan eases);
  // "skipped" holds steady. Symptoms need the full form (linked below the buttons).
  good: {
    completedExposure: true, sweatResponse: 3, perceivedExertion: 3, sleepQuality: 3, thirst: 3,
    overallFeeling: 4, headache: false, dizziness: false, nausea: false, redFlag: false, notes: "Quick check-in",
  },
  hard: {
    completedExposure: true, sweatResponse: 3, perceivedExertion: 4, sleepQuality: 3, thirst: 3,
    overallFeeling: 2, headache: false, dizziness: false, nausea: false, redFlag: false, notes: "Quick check-in",
  },
  skipped: {
    completedExposure: false, sweatResponse: 3, perceivedExertion: 3, sleepQuality: 3, thirst: 3,
    overallFeeling: 3, headache: false, dizziness: false, nausea: false, redFlag: false, notes: "Quick check-in",
  },
};

export function LogYesterdayCard({ state, update }: { state: AppState; update: (s: AppState) => void }) {
  const D = currentProgramDay(state);
  const target = state.history[D - 1]?.targetMinutes ?? 0;
  const weekday = new Date(Date.now() - 86_400_000).toLocaleDateString("en-US", { weekday: "long" });
  const save = (k: keyof typeof QUICK) => update({ ...state, logs: { ...state.logs, [D - 1]: QUICK[k] } });
  const btn =
    "flex-1 rounded-[12px] border px-2 py-2.5 text-[13px] font-semibold transition-colors";
  return (
    <section className="rounded-[18px] border border-[#c7d2fe] bg-[#eef2ff] px-4 py-3.5">
      <div className="flex items-center gap-2 text-[14px] font-bold text-[#3730a3]">
        <Clock className="h-4 w-4" /> Yesterday&apos;s check-in is missing
      </div>
      <p className="mt-1 text-[13px] leading-[1.5] text-[#4338ca]">
        Did you do your {target}-min session on {weekday}? Answering keeps your progress — an empty
        day counts as missed.
      </p>
      <div className="mt-2.5 flex gap-2">
        <button onClick={() => save("good")} className={`${btn} border-[#a5b4fc] bg-white text-[#3730a3] hover:bg-[#e0e7ff]`}>
          Yes — felt good
        </button>
        <button onClick={() => save("hard")} className={`${btn} border-[#a5b4fc] bg-white text-[#3730a3] hover:bg-[#e0e7ff]`}>
          Yes — it was hard
        </button>
        <button onClick={() => save("skipped")} className={`${btn} border-transparent bg-transparent text-[#6366f1] hover:bg-[#e0e7ff]`}>
          Skipped
        </button>
      </div>
      <Link href="/log?day=yesterday" className="mt-2 inline-block text-[12.5px] font-semibold text-[#4f46e5] underline">
        Felt unwell, or want to add details? Use the full check-in →
      </Link>
    </section>
  );
}

export function OfflineBanner({ savedAt }: { savedAt: string }) {
  return (
    <section className="rounded-[18px] border border-[#fde68a] bg-[#fffbeb] px-4 py-3 text-[13px] leading-[1.5] text-[#78350f]">
      <strong>You&apos;re offline.</strong> This is the plan saved at {savedAt} today — conditions may
      have changed since. If it feels hotter than expected, stop and cool down.
    </section>
  );
}

export function ProgramCompleteCard({
  state,
  update,
  adaptationPct,
  daysDone,
  heatDoseMinutes,
}: {
  state: AppState;
  update: (s: AppState) => void;
  adaptationPct: number;
  daysDone: number;
  heatDoseMinutes: number;
}) {
  const router = useRouter();
  const total = programLength(state);
  const trip = state.persona === "VACATIONER";
  const city = state.current.label.split(",")[0];
  return (
    <section
      className="overflow-hidden rounded-[20px] border border-[#bbf7d0] text-[#064e3b] shadow-[0_14px_34px_-22px_rgba(5,150,105,.45)]"
      style={{ background: "linear-gradient(160deg,#ecfdf5 0%,#f0fdf4 60%,#fff 100%)" }}
    >
      <div className="px-4 pb-3.5 pt-4">
        <div className="flex items-center gap-2 text-[16px] font-bold">
          <Sparkle className="h-[18px] w-[18px] text-emerald-600" />
          {trip ? "Your trip plan is complete" : `You finished your ${total}-day program`}
        </div>
        <div className="mt-2.5 grid grid-cols-3 gap-2 text-center">
          {[
            { label: "Adapted", value: `${adaptationPct}%` },
            { label: "Days done", value: `${daysDone} / ${total}` },
            { label: "In the heat", value: `${heatDoseMinutes} min` },
          ].map((s) => (
            <div key={s.label} className="rounded-[12px] border border-[#d1fae5] bg-white/80 px-1 py-2">
              <div className="font-mono text-[9px] uppercase tracking-[.1em] text-emerald-700/70">{s.label}</div>
              <div className="mt-0.5 text-[17px] font-bold text-emerald-900">{s.value}</div>
            </div>
          ))}
        </div>
        <p className="mt-3 text-[13px] leading-[1.55]">
          <strong>Staying in {city}?</strong> Heat tolerance fades without heat, but a session every
          2–3 days keeps it — your plan below now follows that rhythm.
        </p>
        <p className="mt-1.5 text-[13px] leading-[1.55]">
          <strong>Going home, or somewhere new?</strong> Change cities to keep your progress, or start a
          new plan.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            onClick={() => update({ ...state, completionAck: true })}
            className="rounded-[12px] bg-emerald-600 px-4 py-2 text-[13px] font-bold text-white hover:bg-emerald-700"
          >
            Keep it going
          </button>
          <button
            onClick={() => router.push("/change-cities")}
            className="rounded-[12px] border border-emerald-300 bg-white px-3.5 py-2 text-[13px] font-semibold text-emerald-800 hover:bg-emerald-50"
          >
            Change cities
          </button>
          <button
            onClick={() => router.push("/onboarding")}
            className="rounded-[12px] px-3 py-2 text-[13px] font-semibold text-emerald-800 underline"
          >
            New plan
          </button>
        </div>
      </div>
    </section>
  );
}

/** On the first days after arrival, if pre-trip sessions were done. */
export function PreTripCreditNote({ state }: { state: AppState }) {
  const D = currentProgramDay(state);
  const done = Object.values(state.preTripLog ?? {}).filter((c) => c.done).length;
  if (!state.arrivalDate || D > 2 || done === 0) return null;
  return (
    <section className="flex items-start gap-2.5 rounded-[18px] border border-[#bbf7d0] bg-[#ecfdf5] px-4 py-3 text-[13px] leading-[1.5] text-[#065f46]">
      <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
      <span>
        You did {done} prep session{done === 1 ? "" : "s"} before you came — the first days should feel a
        little easier. We still start gently, because the real heat is a bigger load than a bath.
      </span>
    </section>
  );
}

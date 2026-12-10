"use client";

// Pre-trip mode: the at-home prep plan before travelling somewhere hot. Leads with today's
// task (a hot bath / sauna session, a rest day, or "not yet"), a one-tap check-in, then
// the countdown schedule, what changes on arrival, and the warning signs. On arrival day
// the normal Today takes over by itself (programPhase leaves PRE_TRIP).

import { useEffect, useState } from "react";
import type { AppState } from "@/lib/store";
import { buildPreTripView, type PreTripView, type PreTripScheduleDay } from "@/lib/client-program";
import { DC_CARD, DC_MONO_HEAD } from "@/app/dc-styles";
import { Activity, Check, Clock, Droplet, Flame, Home, MapPin, Moon, Sun } from "@/app/icons";
import { PlanPill } from "@/app/today/shared";
import { AppHeader, Centered, Disclaimer, WarningSigns } from "@/app/today/chrome";
import { fmtTemp, PERSONA_LABEL } from "@/lib/units";
import type { Units } from "@/lib/physiology/types";

const STAGE_STYLE: Record<string, { bg: string; border: string; accent: string }> = {
  SESSION: { bg: "#fff7ed", border: "#fed7aa", accent: "#c2410c" },
  REST: { bg: "#f0f9ff", border: "#bae6fd", accent: "#0369a1" },
  EARLY: { bg: "#f0f9ff", border: "#bae6fd", accent: "#0369a1" },
  TRAVEL_PREP: { bg: "#f0f9ff", border: "#bae6fd", accent: "#0369a1" },
  NO_PREP_NEEDED: { bg: "#ecfdf5", border: "#bbf7d0", accent: "#047857" },
  UNWELL_REST: { bg: "#fef2f2", border: "#fecaca", accent: "#b91c1c" },
  WITHHELD: { bg: "#fffbeb", border: "#fde68a", accent: "#b45309" },
};

export function PreTripToday({
  state,
  update,
  onStartOver,
}: {
  state: AppState;
  update: (s: AppState) => void;
  onStartOver: () => void;
}) {
  const [view, setView] = useState<PreTripView | null>(null);
  const key = `${state.arrivalDate}:${state.current.lat}:${state.current.lon}:${JSON.stringify(state.preTripLog ?? {})}`;

  useEffect(() => {
    let cancelled = false;
    buildPreTripView(state).then((v) => !cancelled && setView(v));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const units = state.units;
  const setUnits = (u: Units) => update({ ...state, units: u });
  if (!view) return <Centered>Getting your prep plan ready…</Centered>;

  const { plan } = view;
  const style = STAGE_STYLE[plan.withheld ? "WITHHELD" : plan.stage];
  const dest = view.destinationLabel.split(",")[0];
  const home = view.homeLabel.split(",")[0];
  const sessionDay = plan.stage === "SESSION" && !plan.withheld;
  const checked = view.checkedInToday;

  const checkIn = (done: boolean, unwell: boolean) =>
    update({ ...state, preTripLog: { ...(state.preTripLog ?? {}), [view.todayKey]: { done, unwell } } });
  const undo = () => {
    const next = { ...(state.preTripLog ?? {}) };
    delete next[view.todayKey];
    update({ ...state, preTripLog: next });
  };

  return (
    <main className="mx-auto flex w-full max-w-[560px] flex-col gap-3.5 px-[15px] pb-12 pt-[18px]">
      <AppHeader subtitle="Getting ready to travel" units={units} setUnits={setUnits} onStartOver={onStartOver} />

      {/* COUNTDOWN */}
      <section className="overflow-hidden rounded-[20px] text-white shadow-[0_18px_38px_-26px_rgba(234,88,12,.55)]" style={{ background: "linear-gradient(135deg,#fb923c 0%,#f97316 52%,#ea580c 100%)" }}>
        <div className="px-4 pb-3 pt-3.5">
          <div className="font-mono text-[10px] uppercase tracking-[.16em] text-white/80">Preparing at home · {home}</div>
          <div className="mt-1 flex items-center gap-1.5 text-[22px] font-bold leading-tight tracking-[-.02em]">
            <MapPin className="h-[18px] w-[18px] shrink-0 text-white/90" />
            {dest} in {view.daysToArrival} day{view.daysToArrival === 1 ? "" : "s"}
          </div>
          <div className="mt-0.5 text-[13px] text-white/85">You arrive {view.arrivalLabel}</div>
        </div>
        <div className="grid grid-cols-3 text-center" style={{ background: "rgba(255,255,255,.14)" }}>
          <Stat label={`${dest} then`} value={view.destinationPeakC != null ? `~${fmtTemp(view.destinationPeakC, units)}` : "—"} />
          <Stat label="Used to at home" value={`~${fmtTemp(view.homeBaselineC, units)}`} />
          <Stat
            label="The jump"
            value={plan.gapC != null ? `${plan.gapC >= 0 ? "+" : ""}${Math.round(units === "F" ? (plan.gapC * 9) / 5 : plan.gapC)}°` : "—"}
            last
          />
        </div>
      </section>
      <p className="-mt-1.5 px-1 text-[11.5px] leading-[1.45] text-[#a8a29e]">
        {view.destinationSource === "FORECAST"
          ? `${dest}: the forecast peak "feels-like" around your arrival.`
          : view.destinationSource === "SEASONAL"
            ? `${dest}: the usual peak "feels-like" for that time of year (past 5 years) — too far ahead for a forecast.`
            : `Couldn't read the weather in ${dest} right now.`}
        {view.homeNow && ` ${home} now: ${fmtTemp(view.homeNow.tempC, units)}.`}
      </p>

      {/* TODAY */}
      <section className="rounded-[20px] p-4" style={{ background: style.bg, border: `1px solid ${style.border}` }}>
        <div className={`${DC_MONO_HEAD}`} style={{ color: style.accent }}>
          Today
        </div>
        <h1 className="mt-1 text-[20px] font-bold leading-[1.25] tracking-[-.015em] text-stone-900">{plan.headline}</h1>

        {sessionDay && (
          <div className="mt-3 flex flex-wrap gap-2">
            <PlanPill icon={<Droplet className="h-3.5 w-3.5" />}>
              {plan.bathMinutes} min · {fmtTemp(plan.bathTempC, units)} bath
            </PlanPill>
            <PlanPill icon={<Activity className="h-3.5 w-3.5" />}>or {plan.saunaMinutes} min sauna</PlanPill>
            <PlanPill icon={<Clock className="h-3.5 w-3.5" />}>
              session {Math.min(view.sessionsPlanned, view.sessionsDone + (checked?.done ? 0 : 1))} of {view.sessionsPlanned}
            </PlanPill>
          </div>
        )}

        <ol className="mt-3.5 flex list-none flex-col gap-[10px] p-0">
          {plan.steps.map((s, i) => (
            <li key={i} className="flex items-start gap-[11px]">
              <span className="flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full bg-white text-[12px] font-bold" style={{ color: style.accent }}>
                {i + 1}
              </span>
              <span className="text-[14px] leading-[1.45] text-[#44403c]">{s}</span>
            </li>
          ))}
        </ol>

        {plan.cautions.length > 0 && (
          <ul className="mt-3 space-y-1 text-[12.5px] leading-[1.5] text-[#57534e]">
            {plan.cautions.map((c, i) => (
              <li key={i} className="flex gap-2">
                <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-current opacity-40" />
                <span>{c}</span>
              </li>
            ))}
          </ul>
        )}

        {sessionDay && !checked && (
          <div className="mt-3.5 grid grid-cols-2 gap-2">
            <button onClick={() => checkIn(true, false)} className="col-span-2 flex items-center justify-center gap-1.5 rounded-[12px] bg-orange-600 px-3 py-2.5 text-[14px] font-bold text-white hover:bg-orange-700">
              <Check className="h-4 w-4" /> Done — felt fine
            </button>
            <button onClick={() => checkIn(true, true)} className="rounded-[12px] border border-red-200 bg-white px-3 py-2 text-[13px] font-semibold text-red-700 hover:bg-red-50">
              Done — felt unwell
            </button>
            <button onClick={() => checkIn(false, false)} className="rounded-[12px] border border-stone-200 bg-white px-3 py-2 text-[13px] font-semibold text-stone-600 hover:bg-stone-50">
              Skipped today
            </button>
          </div>
        )}
        {checked && (
          <p className="mt-3 flex items-center justify-between gap-2 rounded-[12px] bg-white/80 px-3 py-2 text-[13px] font-semibold text-stone-700">
            <span>
              {checked.unwell
                ? "Logged: felt unwell — rest today and tomorrow."
                : checked.done
                  ? "✓ Done for today — nice work."
                  : "Skipped today — no problem, just do the next one."}
            </span>
            <button onClick={undo} className="text-[12px] font-semibold text-stone-500 underline">
              Undo
            </button>
          </p>
        )}
      </section>

      {/* SCHEDULE */}
      {plan.stage !== "NO_PREP_NEEDED" && (
        <section className={DC_CARD}>
          <div className="flex items-baseline justify-between gap-2">
            <span className={DC_MONO_HEAD}>Your prep, day by day</span>
            <span className="text-[12px] text-[#a8a29e]">
              {view.sessionsDone} of {view.sessionsPlanned} sessions done
            </span>
          </div>
          <div className="mt-3 flex gap-1.5 overflow-x-auto pb-1">
            {/* Past days only when something was logged (not the days before signing up). */}
            {view.schedule
              .filter((d) => d.daysToArrival <= view.daysToArrival || d.checkIn)
              .map((d) => (
                <DayChip key={d.dateKey} d={d} />
              ))}
          </div>
          <p className="mt-2 text-[11.5px] leading-[1.45] text-[#a8a29e]">
            Alternate days at first, daily in the last week, then a rest day before you travel. Missed
            one? Just do the next.
          </p>
        </section>
      )}

      {/* ON ARRIVAL */}
      <section className={DC_CARD}>
        <span className={DC_MONO_HEAD}>When you land</span>
        <p className="mt-1.5 text-[13.5px] leading-[1.55] text-[#44403c]">
          From {view.arrivalLabel} the app switches to your daily plan in {dest} —{" "}
          <strong>{(PERSONA_LABEL[view.persona] ?? "").toLowerCase()}</strong> — reading the live heat
          each day. It starts gently whatever you did before: the real heat is a bigger load than a bath.
        </p>
      </section>

      <section className={DC_CARD}>
        <span className={DC_MONO_HEAD}>Why it looks like this</span>
        <p className="mt-1.5 text-[13px] leading-relaxed text-[#57534e]">{plan.rationale}</p>
      </section>

      <WarningSigns />
      <Disclaimer />
    </main>
  );
}

function Stat({ label, value, last }: { label: string; value: string; last?: boolean }) {
  return (
    <div className={`px-1 py-2 ${last ? "" : "border-r border-white/20"}`}>
      <div className="truncate font-mono text-[8.5px] uppercase tracking-[.08em] text-white/75">{label}</div>
      <div className="mt-0.5 text-[16px] font-bold">{value}</div>
    </div>
  );
}

function DayChip({ d }: { d: PreTripScheduleDay }) {
  const icon =
    d.kind === "ARRIVE" ? (
      <MapPin className="h-3.5 w-3.5 text-orange-600" />
    ) : d.kind === "TRAVEL_PREP" ? (
      <Home className="h-3.5 w-3.5 text-sky-600" />
    ) : d.kind === "SESSION" ? (
      d.checkIn?.done ? (
        <Check className="h-3.5 w-3.5 text-emerald-600" />
      ) : (
        <Flame className="h-3.5 w-3.5 text-orange-500" />
      )
    ) : d.kind === "REST" ? (
      <Moon className="h-3.5 w-3.5 text-stone-300" />
    ) : (
      <Sun className="h-3.5 w-3.5 text-stone-300" />
    );
  const word =
    d.kind === "ARRIVE" ? "arrive" : d.kind === "TRAVEL_PREP" ? "travel" : d.kind === "SESSION" ? (d.checkIn?.unwell ? "unwell" : d.checkIn?.done ? "done" : d.checkIn ? "skipped" : "session") : "rest";
  return (
    <div
      className="flex min-w-[54px] flex-col items-center gap-1 rounded-[11px] border px-1 py-1.5"
      style={
        d.isToday
          ? { borderColor: "#f97316", background: "#fff7ed", boxShadow: "inset 0 0 0 1px #f97316" }
          : { borderColor: "#f0e7db", background: "#fffdfa" }
      }
    >
      <span className="font-mono text-[9.5px] uppercase text-stone-400">{d.label}</span>
      {icon}
      <span className="text-[10px] font-semibold text-stone-500">{d.isToday ? "today" : word}</span>
    </div>
  );
}

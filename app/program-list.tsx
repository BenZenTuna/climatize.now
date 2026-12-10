"use client";

import { useState } from "react";
import { fmtTemp, fmtTempRange, heatTextColor } from "@/lib/units";
import { ChevronDown, Droplet } from "@/app/icons";
import { DC_CARD, DC_MONO_HEAD } from "@/app/dc-styles";
import type { ProgramView, ProgramDay } from "@/lib/client-program";
import type { Intensity, Units } from "@/lib/physiology/types";

const OUTLOOK: Record<string, { label: string; cls: string; dot: string }> = {
  GOOD: { label: "Good window", cls: "bg-emerald-100 text-emerald-700", dot: "bg-emerald-500" },
  TOUGH: { label: "Go gentle", cls: "bg-amber-100 text-amber-800", dot: "bg-amber-500" },
  SHELTER: { label: "Shelter day", cls: "bg-red-100 text-red-700", dot: "bg-red-500" },
};


const FELT = ["", "😣", "🙁", "😐", "🙂", "😄"];

function intensityWord(i: Intensity): string {
  return i === "REST" ? "passive" : i === "MODERATE" ? "light–moderate" : "light";
}

function Legend() {
  return (
    <div className="mt-3 flex flex-wrap gap-3 text-[11px] text-[#78716c]">
      {Object.values(OUTLOOK).map((o) => (
        <span key={o.label} className="flex items-center gap-1">
          <span className={`h-2 w-2 rounded-full ${o.dot}`} />
          {o.label}
        </span>
      ))}
    </div>
  );
}

/** "Your program": the rest of the days (today is shown in full above; the ring covers adaptation). */
export function ProgramSection({ view, units }: { view: ProgramView; units: Units }) {
  // After the program: the coming keep-it week first, the finished program folded away.
  if (view.currentDay >= view.totalDays) {
    const keep = view.days.filter((d) => d.kind === "KEEP" && d.state !== "TODAY");
    const done = view.days.filter((d) => d.kind === "PROGRAM");
    return (
      <section className={DC_CARD}>
        <span className={DC_MONO_HEAD}>Coming up — keep it going</span>
        <p className="mt-1.5 text-[12px] leading-[1.45] text-[#a8a29e]">
          A session every 2–3 days holds your heat tolerance. Projected from the forecast — tap any day
          for its plan.
        </p>
        <ol className="mt-3 space-y-2">
          {keep.map((d) => (
            <DayRow key={d.programDay} d={d} units={units} />
          ))}
        </ol>
        <details className="mt-3 rounded-2xl border border-slate-100 bg-white/60 px-3 py-2">
          <summary className="cursor-pointer text-sm font-semibold text-slate-700">
            Your {view.totalDays}-day program ✓
          </summary>
          <ol className="mt-2 space-y-2 pb-1">
            {done.map((d) => (
              <DayRow key={d.programDay} d={d} units={units} />
            ))}
          </ol>
        </details>
        <Legend />
      </section>
    );
  }

  const days = view.days.filter((d) => d.state !== "TODAY");
  if (days.length === 0) return null;

  return (
    <section className={DC_CARD}>
      <span className={DC_MONO_HEAD}>Your program</span>
      <p className="mt-1.5 text-[12px] leading-[1.45] text-[#a8a29e]">
        Projected — future days change with your progress, the live weather, and how you feel. Tap any
        day for its full plan.
      </p>

      <ol className="mt-3 space-y-2">
        {days.map((d) => (
          <DayRow key={d.programDay} d={d} units={units} />
        ))}
      </ol>

      <Legend />
    </section>
  );
}

function DayRow({ d, units }: { d: ProgramDay; units: Units }) {
  const [open, setOpen] = useState(false);
  const o = OUTLOOK[d.outlook];
  const border = d.state === "PAST" ? "border-slate-100 bg-white/60" : "border-slate-100 bg-white";

  const summary =
    d.state === "PAST"
      ? d.completed
        ? `Did ${d.minutes} min`
        : "Skipped"
      : d.minutes > 0
        ? `${d.minutes} min · ${intensityWord(d.intensity)}`
        : d.keepRest
          ? "Rest day"
          : d.safetyLevel === "HARD_STOP"
          ? "Rest / shelter"
          : "No heat needed — too cool";

  return (
    <li className={`rounded-2xl border shadow-sm ${border}`}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full items-start justify-between gap-2 p-3 text-left"
      >
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="whitespace-nowrap font-semibold text-slate-900">{d.dateLabel}</span>
            {d.state === "FUTURE" && (
              <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-slate-400">
                projected
              </span>
            )}
            {d.beyondForecast && <span className="text-xs text-slate-400">· typical</span>}
          </div>
          <div className="mt-0.5 text-sm text-slate-600">
            {summary}
            {d.goodWindows.length > 0 && d.minutes > 0 && (
              <span className="text-slate-400">
                {" · "}
                {d.goodWindows
                  .map((w) => `${w.period} (${w.timeRange} · ${fmtTempRange(w.feelsLowC, w.feelsHighC, units)})${w.isEstimate ? " est." : ""}`)
                  .join(" & ")}
              </span>
            )}
          </div>
          <div className="mt-1.5">
            <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${o.cls}`}>
              <span className={`h-1.5 w-1.5 rounded-full ${o.dot}`} />
              {o.label}
            </span>
          </div>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1.5 pl-1">
          {d.feelsLikeC != null && (
            <span className="flex flex-col items-end leading-none" title="the day's maximum feels-like temperature">
              <span className="text-[9px] font-medium uppercase tracking-wide text-slate-400">max feels</span>
              <span className={`mt-0.5 text-xs font-semibold ${heatTextColor(d.feelsLikeC)}`}>
                {fmtTemp(d.feelsLikeC, units)}
              </span>
            </span>
          )}
          {d.state === "PAST" && d.feltOverall ? (
            <span className="text-lg leading-none" title="how you felt">
              {FELT[d.feltOverall]}
            </span>
          ) : null}
          <ChevronDown className={`h-4 w-4 text-slate-400 transition-transform ${open ? "rotate-180" : ""}`} />
        </div>
      </button>

      {open && (
        <div className="border-t border-slate-100 px-3 pb-3 pt-3">
          {d.detail ? (
            <div className="flex flex-col gap-3">
              {d.state === "FUTURE" && (
                <p className="text-xs text-slate-400">
                  Preliminary — this day will change with your progress and the live weather.
                </p>
              )}
              <ol className="space-y-1.5">
                {d.detail.steps.map((s, i) => (
                  <li key={i} className="flex gap-2 text-sm text-slate-700">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-orange-100 text-xs font-bold text-orange-700">
                      {i + 1}
                    </span>
                    <span>{s}</span>
                  </li>
                ))}
              </ol>
              <div className="flex items-start gap-2 rounded-xl bg-sky-50 px-3 py-2 text-sm text-sky-900">
                <Droplet className="mt-0.5 h-4 w-4 shrink-0 text-sky-500" />
                <span>
                  <strong>Hydration:</strong> {d.detail.hydration}
                </span>
              </div>
              {d.detail.cautions.length > 0 && (
                <ul className="list-disc space-y-1 pl-5 text-sm text-amber-800">
                  {d.detail.cautions.map((c, i) => (
                    <li key={i}>{c}</li>
                  ))}
                </ul>
              )}
              <p className="text-sm text-slate-500">{d.detail.rationale}</p>
            </div>
          ) : (
            <p className="text-sm text-slate-600">
              Target was {d.minutes} min · {intensityWord(d.intensity)}.{" "}
              {d.completed === false ? "You skipped this day." : d.completed ? "You completed it." : ""}
              {d.feltOverall ? ` Felt ${FELT[d.feltOverall]}.` : ""}
            </p>
          )}
        </div>
      )}
    </li>
  );
}

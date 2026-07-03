"use client";

// The Today experience for the HEATWAVE_READY persona. It's a distinct screen because
// the heatwave flow isn't a rolling acclimatization program — it's phase-driven:
//   PREPARE  → a countdown + the artificial-heat priming protocol (sauna / hot bath)
//   ONGOING  → coping guidance for living through the wave safely (+ reused recovery)
//   NONE     → all-clear, with the local baseline and the week's outlook
// It reuses the shared safety palette, the overnight card, and the recognition lists,
// and leaves the other personas' Today layout untouched.

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { TodayView } from "@/lib/client-program";
import type { AppState } from "@/lib/store";
import type { Units } from "@/lib/physiology/types";
import { fmtTemp, PERSONA_LABEL } from "@/lib/units";
import { DC_CARD, DC_CARD_WARM, DC_MONO_HEAD, DC_MONO_SMALL } from "@/app/dc-styles";
import {
  Activity,
  Alert,
  ArrowRight,
  Clock,
  Droplet,
  Flame,
  Home,
  MapPin,
  RotateCcw,
  Settings,
  ShieldCheck,
  Sun,
  Wind,
} from "@/app/icons";
import { OvernightCard, PlanPill, RecognitionList, windLabel } from "@/app/today/shared";

const PHASE = {
  PREPARE: { accent: "#ea580c", bg: "#fff7ed", border: "#fed7aa", chipBg: "#ffedd5", chipInk: "#9a3412" },
  ONGOING: { accent: "#dc2626", bg: "#fef2f2", border: "#fecaca", chipBg: "#fee2e2", chipInk: "#991b1b" },
  NONE: { accent: "#0891b2", bg: "#ecfeff", border: "#a5f3fc", chipBg: "#cffafe", chipInk: "#155e75" },
} as const;

export function HeatwaveToday({
  v,
  state,
  units,
  setUnits,
  loggedToday,
  onStartOver,
}: {
  v: TodayView;
  state: AppState;
  units: Units;
  setUnits: (u: Units) => void;
  loggedToday: boolean;
  onStartOver: () => void;
}) {
  const router = useRouter();
  const [showSettings, setShowSettings] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const closeSettings = () => {
    setShowSettings(false);
    setConfirmReset(false);
  };

  const hw = v.heatwave!;
  const phase = hw.detection.phase;
  const c = PHASE[phase];

  return (
    <main className="mx-auto flex w-full max-w-[640px] flex-col gap-3.5 px-[15px] pb-12 pt-[22px]">
      {/* HEADER */}
      <header className="flex items-center justify-between">
        <div className="flex items-center gap-[11px]">
          <div
            className="flex h-10 w-10 items-center justify-center rounded-[13px]"
            style={{ background: "linear-gradient(140deg,#fcd34d 0%,#f97316 55%,#ea580c 100%)", boxShadow: "0 7px 18px -6px rgba(234,88,12,.6)" }}
          >
            <Flame className="h-5 w-5 text-white" />
          </div>
          <div className="leading-none">
            <div className="text-[18px] font-bold tracking-[-.025em]">
              climatize<span className="text-[#f97316]">.now</span>
            </div>
            <div className={`${DC_MONO_SMALL} mt-1 tracking-[.16em]`}>Heatwave mode</div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex rounded-full border border-[#f0e7db] bg-white p-0.5 shadow-[0_1px_2px_rgba(28,25,23,.05)]">
            {(["C", "F"] as const).map((u) => (
              <button
                key={u}
                onClick={() => setUnits(u)}
                className="cursor-pointer rounded-full px-3 py-[5px] font-mono text-[12px] font-bold transition-all"
                style={units === u ? { background: "#f97316", color: "#fff" } : { background: "transparent", color: "#78716c" }}
              >
                °{u}
              </button>
            ))}
          </div>
          <div className="relative">
            <button
              onClick={() => setShowSettings((s) => !s)}
              className="flex h-8 w-8 items-center justify-center rounded-full border border-[#f0e7db] bg-white shadow-[0_1px_2px_rgba(28,25,23,.05)] transition-colors hover:bg-orange-50"
              aria-label="Settings"
            >
              <Settings className="h-[15px] w-[15px] text-stone-500" />
            </button>
            {showSettings && (
              <>
                <div className="fixed inset-0 z-10" onClick={closeSettings} />
                <div className="absolute right-0 top-10 z-20 w-[248px] overflow-hidden rounded-[14px] border border-[#f4ead9] bg-white text-left shadow-lg">
                  {!confirmReset ? (
                    <>
                      <button
                        onClick={() => { closeSettings(); router.push("/change-cities"); }}
                        className="flex w-full items-start gap-2.5 px-3.5 py-3 text-left hover:bg-orange-50"
                      >
                        <MapPin className="mt-0.5 h-[17px] w-[17px] shrink-0 text-orange-500" />
                        <span>
                          <span className="block text-[13.5px] font-semibold text-stone-800">Change cities</span>
                          <span className="mt-0.5 block text-[11.5px] leading-[1.4] text-stone-500">Keep your setup — just update where you are</span>
                        </span>
                      </button>
                      <div className="h-px bg-[#f4ead9]" />
                      <button
                        onClick={() => setConfirmReset(true)}
                        className="flex w-full items-start gap-2.5 px-3.5 py-3 text-left hover:bg-red-50"
                      >
                        <RotateCcw className="mt-0.5 h-[17px] w-[17px] shrink-0 text-red-500" />
                        <span>
                          <span className="block text-[13.5px] font-semibold text-stone-800">Start from the beginning</span>
                          <span className="mt-0.5 block text-[11.5px] leading-[1.4] text-stone-500">Erase everything and rebuild your plan</span>
                        </span>
                      </button>
                    </>
                  ) : (
                    <div className="p-3.5">
                      <div className="text-[13.5px] font-bold text-stone-900">Erase everything?</div>
                      <p className="mt-1 text-[12px] leading-[1.5] text-stone-500">
                        This wipes your setup and health answers, then starts fresh. This can&apos;t be undone.
                      </p>
                      <div className="mt-3 flex gap-2">
                        <button onClick={onStartOver} className="flex-1 rounded-lg bg-red-600 px-3 py-2 text-[12.5px] font-bold text-white hover:bg-red-700">
                          Yes, start over
                        </button>
                        <button onClick={() => setConfirmReset(false)} className="rounded-lg border border-stone-200 px-3 py-2 text-[12.5px] font-semibold text-stone-600 hover:bg-stone-50">
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      </header>

      {/* HERO — location + live conditions */}
      <section className="overflow-hidden rounded-[22px] border border-[#f4ead9] bg-white shadow-[0_1px_2px_rgba(28,25,23,.05),0_20px_42px_-26px_rgba(234,88,12,.34)]">
        <div className="px-[18px] pb-[15px] pt-4 text-white" style={{ background: "linear-gradient(135deg,#fb923c 0%,#f97316 52%,#ea580c 100%)" }}>
          <div className="font-mono text-[10px] uppercase tracking-[.17em] text-white/80">{PERSONA_LABEL[state.persona]}</div>
          <div className="mt-[7px] flex items-center gap-[7px] text-[23px] font-bold tracking-[-.02em]">
            <MapPin className="h-[19px] w-[19px] shrink-0 text-white/90" />
            {v.currentLabel}
          </div>
        </div>
        <div className="grid grid-cols-4">
          <HeroStat label="Now" value={fmtTemp(v.current.tempC, units)} />
          <HeroStat label="Feels" value={fmtTemp(v.current.apparentTempC, units)} valueColor="#c2410c" />
          <HeroStat label="Humidity" value={`${Math.round(v.current.humidityPct)}%`} />
          <HeroStat label="Wind" value={windLabel(v.windKmh, units)} last />
        </div>
      </section>

      {/* PHASE BANNER */}
      <section className="rounded-[20px] p-4" style={{ background: c.bg, border: `1px solid ${c.border}` }}>
        <div className="flex items-center gap-2">
          <span style={{ color: c.accent }} className="flex">
            {phase === "NONE" ? <ShieldCheck className="h-5 w-5 shrink-0" /> : <Flame className="h-5 w-5 shrink-0" />}
          </span>
          <span className="text-[16px] font-bold text-stone-900">
            {phase === "PREPARE" && (hw.detection.daysUntil <= 1 ? "Heatwave arrives tomorrow" : `Heatwave in about ${hw.detection.daysUntil} days`)}
            {phase === "ONGOING" && "Heatwave is here now"}
            {phase === "NONE" && "No heat spike on the horizon"}
          </span>
        </div>
        <p className="mt-[7px] text-[13.5px] leading-[1.5] text-[#57534e]">
          {phase === "PREPARE" && `The forecast shows feels-like reaching ~${fmtTemp(hw.detection.peakC, units)} — about ${Math.round(hw.detection.anomalyC)}°C above what your body is used to. There's a short window to prime your body first.`}
          {phase === "ONGOING" && `It's running well above your usual — feels up to ~${fmtTemp(hw.detection.peakC, units)}. Your body can't fully adapt mid-wave, so the plan is to get through it safely.`}
          {phase === "NONE" && `Nothing in the next ${hw.forecast.length} days rises far enough above your local normal (~${fmtTemp(hw.baselineC, units)}) to count as a heat spike. We'll switch to prep mode the moment one appears.`}
        </p>
      </section>

      {/* PHASE-SPECIFIC PLAN */}
      {phase === "PREPARE" && hw.prepare && <PrepareCard prepare={hw.prepare} units={units} />}
      {phase === "ONGOING" && hw.cope && <CopeCard cope={hw.cope} />}
      {phase === "NONE" && <AllClearCard />}

      {/* WEEK OUTLOOK */}
      <section className={DC_CARD}>
        <span className={DC_MONO_HEAD}>The week ahead</span>
        <div className="mt-3 flex gap-1.5 overflow-x-auto pb-1">
          {hw.forecast.map((f, i) => (
            <div
              key={i}
              className="flex min-w-[62px] flex-1 flex-col items-center gap-1 rounded-[12px] border px-1 py-2"
              style={f.isHot ? { background: "#fef2f2", borderColor: "#fecaca" } : { background: "#fafaf9", borderColor: "#f0e7db" }}
            >
              <span className="font-mono text-[10px] uppercase tracking-wide text-stone-400">{f.label}</span>
              <span className="text-[15px] font-bold" style={{ color: heatColorHex(f.peakFeelsLikeC) }}>{fmtTemp(f.peakFeelsLikeC, units)}</span>
              {f.isHot ? <Flame className="h-3.5 w-3.5 text-red-500" /> : <span className="h-3.5" />}
            </div>
          ))}
        </div>
        <p className="mt-2 text-[11.5px] text-stone-400">Days marked with a flame are heat spikes for your body (well above your local normal).</p>
      </section>

      {/* ONGOING: reuse the recovery + overnight guidance */}
      {phase === "ONGOING" && (
        <>
          <section className={DC_CARD}>
            <div className="flex items-center justify-between gap-2">
              <span className={DC_MONO_HEAD}>Cooling through the day</span>
              <span className="text-[13px] font-bold" style={{ color: "#c2410c" }}>peaks ~{fmtTemp(v.restOfDayPeakFeelsLikeC, units)}</span>
            </div>
            <p className="mt-1.5 text-[13px] font-medium text-[#44403c]">{v.restOfDay.title}</p>
            <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
              <div className="rounded-[14px] border border-sky-100 bg-sky-50/60 p-3">
                <div className="flex items-center gap-1.5 text-[13px] font-semibold text-sky-800">
                  <Home className="h-4 w-4" /> If you have AC / cooling
                </div>
                <p className="mt-1 text-[13px] leading-relaxed text-[#57534e]">{v.restOfDay.withAC}</p>
              </div>
              <div className="rounded-[14px] border border-amber-100 bg-amber-50/60 p-3">
                <div className="flex items-center gap-1.5 text-[13px] font-semibold text-amber-800">
                  <Wind className="h-4 w-4" /> If you don&apos;t
                </div>
                <p className="mt-1 text-[13px] leading-relaxed text-[#57534e]">{v.restOfDay.withoutAC}</p>
              </div>
            </div>
          </section>
          {v.overnight && <OvernightCard overnight={v.overnight} lowFeelsLikeC={v.overnightLowFeelsLikeC} units={units} />}
        </>
      )}

      {/* WHY */}
      <section className={DC_CARD}>
        <span className={DC_MONO_HEAD}>Why it looks like this</span>
        <p className="mt-1.5 text-[13px] leading-relaxed text-[#57534e]">
          {phase === "PREPARE" && hw.prepare?.rationale}
          {phase === "ONGOING" && hw.cope?.rationale}
          {phase === "NONE" && "Your body is set by the heat you've lived through over the last few weeks. When a spell arrives that's well above that, this mode gives you a few days to prime your sweating and blood-volume responses first — then switches to keeping you safe through the heat."}
        </p>
      </section>

      {/* WARNING SIGNS */}
      <section className={DC_CARD}>
        <span className={`${DC_MONO_HEAD} flex items-center gap-1.5`}>
          <Alert className="h-3.5 w-3.5" /> Know the warning signs
        </span>
        <div className="mt-3 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <RecognitionList title="Heat exhaustion" items={v.plan.recognition.heatExhaustion} head="#b45309" />
          <RecognitionList title="Heat stroke" items={v.plan.recognition.heatStroke} head="#b91c1c" />
        </div>
        <div className="mt-3.5 rounded-[14px] border border-[#fecaca] bg-[#fef2f2] px-3 py-[11px]">
          <div className="flex items-center gap-1.5 text-[13px] font-bold text-[#b91c1c]">
            <Alert className="h-[15px] w-[15px]" /> Stop and get help now if:
          </div>
          <ul className="mt-1.5 list-disc pl-4 text-[12.5px] leading-[1.55] text-[#b91c1c]">
            {v.plan.recognition.stopNow.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ul>
        </div>
      </section>

      {process.env.NODE_ENV === "development" && (
        <div className="rounded-xl border border-dashed border-stone-300 p-3 text-center text-xs text-stone-400">
          🧪 Heatwave phase: <strong>{phase}</strong>
          {phase === "PREPARE" && ` · ${hw.detection.daysUntil}d until · peak ${Math.round(hw.detection.peakC)}°C`}
          {phase === "ONGOING" && ` · ~${hw.detection.hotDaysInRun}d left · peak ${Math.round(hw.detection.peakC)}°C`}
          {" · baseline "}{Math.round(hw.baselineC)}°C
        </div>
      )}

      {/* LOG CTA */}
      <div className="sticky bottom-3 mt-1 flex flex-col gap-2">
        {loggedToday && (
          <p className="rounded-xl bg-emerald-50 px-3 py-1.5 text-center text-xs font-medium text-emerald-700 shadow-sm">
            ✓ Logged today — we&apos;ll ease things if you felt rough
          </p>
        )}
        <Link
          href="/log"
          className="flex items-center justify-center gap-2 rounded-[16px] p-[15px] text-[15px] font-bold text-white shadow-[0_12px_26px_-10px_rgba(234,88,12,.6)]"
          style={{ background: "linear-gradient(135deg,#f97316,#ea580c)" }}
        >
          {loggedToday ? "Update today's check-in" : "Log how today went"}
          <ArrowRight className="h-[17px] w-[17px]" />
        </Link>
      </div>

      <p className="mt-1 text-center text-[11px] leading-[1.5] text-[#a8a29e]">{v.plan.disclaimer}</p>
    </main>
  );
}

function PrepareCard({ prepare, units }: { prepare: NonNullable<TodayView["heatwave"]>["prepare"]; units: Units }) {
  if (!prepare) return null;
  return (
    <section className={DC_CARD_WARM}>
      <span className={`${DC_MONO_HEAD} flex items-center gap-1.5 whitespace-nowrap text-[#ea580c]`}>
        <Flame className="h-3.5 w-3.5" /> Prime your body
      </span>
      <h2 className="mt-[9px] text-[19px] font-bold leading-[1.25] tracking-[-.01em] text-stone-900">{prepare.headline}</h2>

      {!prepare.withheld && (
        <div className="mt-3 flex flex-wrap gap-2">
          <PlanPill icon={<Droplet className="h-3.5 w-3.5" />}>{prepare.bathMinutes} min · {fmtTemp(prepare.bathTempC, units)} bath</PlanPill>
          <PlanPill icon={<Activity className="h-3.5 w-3.5" />}>or {prepare.saunaMinutes} min sauna</PlanPill>
          <PlanPill icon={<Clock className="h-3.5 w-3.5" />}>daily</PlanPill>
        </div>
      )}

      <ol className="mt-[15px] flex list-none flex-col gap-[11px] p-0">
        {prepare.steps.map((s, i) => (
          <li key={i} className="flex items-start gap-[11px]">
            <span className="flex h-[23px] w-[23px] shrink-0 items-center justify-center rounded-full bg-[#ffedd5] text-[12px] font-bold text-[#c2410c]">{i + 1}</span>
            <span className="text-[14px] leading-[1.45] text-[#44403c]">{s}</span>
          </li>
        ))}
      </ol>

      {prepare.cautions.length > 0 && (
        <ul className="mt-3.5 space-y-1 text-[13px] text-[#57534e]">
          {prepare.cautions.map((cau, i) => (
            <li key={i} className="flex gap-2">
              <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-current opacity-40" />
              <span>{cau}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function CopeCard({ cope }: { cope: NonNullable<NonNullable<TodayView["heatwave"]>["cope"]> }) {
  return (
    <section className={DC_CARD_WARM}>
      <span className={`${DC_MONO_HEAD} flex items-center gap-1.5 whitespace-nowrap text-[#dc2626]`}>
        <ShieldCheck className="h-3.5 w-3.5" /> Get through it safely
      </span>
      <h2 className="mt-[9px] text-[19px] font-bold leading-[1.25] tracking-[-.01em] text-stone-900">{cope.headline}</h2>
      <ol className="mt-[15px] flex list-none flex-col gap-[11px] p-0">
        {cope.steps.map((s, i) => (
          <li key={i} className="flex items-start gap-[11px]">
            <span className="flex h-[23px] w-[23px] shrink-0 items-center justify-center rounded-full bg-[#fee2e2] text-[12px] font-bold text-[#b91c1c]">{i + 1}</span>
            <span className="text-[14px] leading-[1.45] text-[#44403c]">{s}</span>
          </li>
        ))}
      </ol>
      {cope.cautions.length > 0 && (
        <ul className="mt-3.5 space-y-1 text-[13px] text-[#57534e]">
          {cope.cautions.map((cau, i) => (
            <li key={i} className="flex gap-2">
              <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-current opacity-40" />
              <span>{cau}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function AllClearCard() {
  return (
    <section className={DC_CARD}>
      <span className={DC_MONO_HEAD}>Staying ready</span>
      <p className="mt-1.5 text-[13px] leading-relaxed text-[#57534e]">
        No heat spike is forecast right now — nothing to do today. Keeping a little heat in your
        routine (a warm bath or sauna once or twice a week, or some easy exercise that gets you
        sweating) keeps you partly primed, so the next spike is easier. We&apos;re watching the
        forecast and will switch to a prep countdown as soon as one shows up.
      </p>
    </section>
  );
}

function HeroStat({ label, value, valueColor, last }: { label: string; value: string; valueColor?: string; last?: boolean }) {
  return (
    <div className={`px-1.5 py-3 text-center ${last ? "" : "border-r border-[#f4ead9]"}`}>
      <div className="font-mono text-[9px] uppercase tracking-[.1em] text-[#a8a29e]">{label}</div>
      <div className="mt-[3px] text-[19px] font-bold" style={{ color: valueColor ?? "#1c1917" }}>{value}</div>
    </div>
  );
}

/** Hex form of the heat-color ramp (the shared helper returns Tailwind classes). */
function heatColorHex(celsius: number): string {
  if (celsius >= 39) return "#dc2626";
  if (celsius >= 32) return "#ea580c";
  if (celsius >= 27) return "#d97706";
  return "#059669";
}

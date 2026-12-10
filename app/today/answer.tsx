"use client";

// The phone layout leads with the answer: one card that says whether it's safe, what to
// do, how long, and when. Everything else (steps, weather detail, progress) sits behind
// three tabs below it, and the warning signs stay visible under the tabs whatever is open.

import { DC_MONO_HEAD } from "@/app/dc-styles";
import { Activity, Alert, Clock, Moon, ShieldCheck, Sun } from "@/app/icons";
import { SAFE, INTENSITY_LABEL, ADJUST, PlanPill } from "@/app/today/shared";
import { fmtTemp, fmtTempRange } from "@/lib/units";
import type { TodayView } from "@/lib/client-program";
import type { Units } from "@/lib/physiology/types";

export function TodayAnswer({ v, units }: { v: TodayView; units: Units }) {
  const { plan } = v;
  const safety = SAFE[plan.safetyLevel];
  const SafetyIcon = plan.safetyLevel === "NORMAL" ? ShieldCheck : Alert;
  const restDay = !!v.keepIt && !v.keepIt.sessionDue && plan.safetyLevel !== "HARD_STOP";
  const hasSession = plan.exposureMinutesTarget > 0;
  const label = restDay
    ? "Rest day — keep-it mode"
    : !v.timingMatters && plan.safetyLevel === "NORMAL"
      ? "Comfortable today"
      : safety.label;

  return (
    <section
      className="rounded-[20px] p-4 shadow-[0_1px_2px_rgba(28,25,23,.05),0_16px_36px_-24px_rgba(234,88,12,.35)]"
      style={{ background: safety.bg, border: `1px solid ${safety.border}` }}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-2">
          <span style={{ color: safety.accent }} className="flex">
            <SafetyIcon className="h-5 w-5 shrink-0" />
          </span>
          <span className="text-[14.5px] font-bold" style={{ color: safety.chipInk }}>
            {label}
          </span>
        </span>
        {plan.adjustmentFromYesterday && !v.keepIt && (
          <span
            className="whitespace-nowrap rounded-full px-[9px] py-[3px] text-[11px] font-bold"
            style={{ background: ADJUST[plan.adjustmentFromYesterday].bg, color: ADJUST[plan.adjustmentFromYesterday].ink }}
          >
            {ADJUST[plan.adjustmentFromYesterday].text}
          </span>
        )}
      </div>

      <div className={`${DC_MONO_HEAD} mt-3 text-[#ea580c]`}>Today&apos;s plan</div>
      <h1 className="mt-1 text-[21px] font-bold leading-[1.22] tracking-[-.015em] text-stone-900">{plan.headline}</h1>
      {plan.adjustmentFromYesterday && !v.keepIt && v.yesterdayTargetMinutes != null && (
        <p className="mt-1 text-[12.5px] text-[#78716c]">
          Yesterday {v.yesterdayTargetMinutes} min → <strong className="text-[#44403c]">{plan.exposureMinutesTarget} min</strong> today.
        </p>
      )}

      {hasSession && (
        <div className="mt-3 flex flex-wrap gap-2">
          <PlanPill icon={<Clock className="h-3.5 w-3.5" />}>{plan.exposureMinutesTarget} min</PlanPill>
          <PlanPill icon={<Activity className="h-3.5 w-3.5" />}>{INTENSITY_LABEL[plan.intensity] ?? plan.intensity}</PlanPill>
        </div>
      )}

      {hasSession && v.timingMatters && v.goodWindows.length > 0 && (
        <div className="mt-3 rounded-[14px] border border-white/90 bg-white/75 px-3 py-2.5">
          <div className="font-mono text-[9.5px] uppercase tracking-[.13em] text-[#78716c]">When — the cooler windows</div>
          <div className="mt-2 flex flex-col gap-2">
            {v.goodWindows.map((w) => (
              <div key={w.period} className="flex items-center gap-2.5">
                <span className="flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-full" style={{ background: safety.chipBg, color: safety.chipInk }}>
                  {w.period === "evening" ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
                </span>
                <div className="min-w-0 text-[14px] font-bold text-stone-900">
                  {w.period === "morning" ? "Morning" : "Evening"} · <span className="font-mono text-[13px]">{w.timeRange}</span>
                  <span className="ml-1.5 text-[12.5px] font-semibold text-[#c2410c]">
                    feels {fmtTempRange(w.feelsLowC, w.feelsHighC, units)}
                    {w.isEstimate && <span className="font-normal text-stone-400"> · est.</span>}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {hasSession && !v.timingMatters && (
        <p className="mt-3 rounded-[14px] border border-white/90 bg-white/75 px-3 py-2.5 text-[13.5px] font-semibold text-stone-800">
          Comfortable all day — go whenever suits you.
        </p>
      )}

      {(v.nowSafetyLevel === "CAUTION" || v.nowSafetyLevel === "HARD_STOP") && hasSession && (
        <p className="mt-2.5 flex items-start gap-2 text-[12.5px] leading-[1.5] text-[#57534e]">
          <Sun className="mt-0.5 h-[15px] w-[15px] shrink-0 text-amber-500" />
          <span>
            It&apos;s {v.nowSafetyLevel === "HARD_STOP" ? "dangerously hot" : "very hot"} right now ({fmtTemp(v.current.apparentTempC, units)}) — that&apos;s why
            your session is timed for a cooler window, not this moment.
          </span>
        </p>
      )}

      {plan.cautions.length > 0 && (
        <ul className="mt-2.5 space-y-1 text-[12.5px] leading-[1.5] text-[#57534e]">
          {plan.cautions.map((c, i) => (
            <li key={i} className="flex gap-2">
              <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-current opacity-40" />
              <span>{c}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export type TodayTab = "plan" | "weather" | "progress";

export function TabBar({
  tab,
  setTab,
  showProgress,
}: {
  tab: TodayTab;
  setTab: (t: TodayTab) => void;
  showProgress: boolean;
}) {
  const tabs: { id: TodayTab; label: string }[] = [
    { id: "plan", label: "Plan" },
    { id: "weather", label: "Weather" },
    ...(showProgress ? [{ id: "progress" as const, label: "Progress" }] : []),
  ];
  return (
    <div role="tablist" aria-label="Today" className="flex rounded-[14px] border border-[#f0e7db] bg-white p-1 shadow-[0_1px_2px_rgba(28,25,23,.05)]">
      {tabs.map((t) => (
        <button
          key={t.id}
          role="tab"
          aria-selected={tab === t.id}
          onClick={() => setTab(t.id)}
          className="flex-1 rounded-[10px] py-2 text-[13.5px] font-bold transition-colors"
          style={tab === t.id ? { background: "#fff7ed", color: "#c2410c", boxShadow: "inset 0 0 0 1px #fed7aa" } : { color: "#78716c" }}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}

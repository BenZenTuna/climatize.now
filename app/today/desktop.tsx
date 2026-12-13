"use client";

// Desktop Today (lg+). One page in clear sections, read top to bottom:
//   the answer (verdict, today's plan, the hourly heat) → your session → conditions &
//   recovery → progress → the program → the warning signs.
// The sidebar lists the sections and follows the scroll, so the page always says where
// you are. Everything shown comes from the same TodayView / ProgramView the phone layout
// uses (one fetch, one engine run); nothing here changes the plan or the safety overlay.

import Link from "next/link";
import { HeatClock } from "@/app/heat-clock";
import { ForecastStrip } from "@/app/forecast-strip";
import { Ring } from "@/app/adaptation-ring";
import { Sidebar, type MeterDay, type NavSection } from "@/app/today/sidebar";
import { AdaptationChart, MarkerTrends, ProgramChart } from "@/app/today/desktop-charts";
import {
  AirTile,
  CARD,
  EYEBROW,
  GetReadyPanel,
  HumidityTile,
  NowStats,
  OriginLine,
  RestOfDayCard,
  SeasonalTile,
  SectionHeader,
  StatStrip,
  StepList,
  TonightCard,
  UvTile,
  VerdictBand,
  WarningSignsPanel,
} from "@/app/today/desktop-ui";
import { ADJUST, INTENSITY_LABEL, NIGHT, windLabel } from "@/app/today/shared";
import { Alert, ArrowRight, Calendar, Clock, Droplet, Flame, MapPin, Moon, Sun, Thermometer, TrendUp } from "@/app/icons";
import { fmtTemp, fmtTempRange, PERSONA_LABEL } from "@/lib/units";
import type { TodayView, ProgramView } from "@/lib/client-program";
import type { AppState } from "@/lib/store";
import type { Units } from "@/lib/physiology/types";

const hourLabel = (h: number) => (h === 0 ? "midnight" : h === 12 ? "noon" : `${h % 12}${h < 12 ? "am" : "pm"}`);

export function DesktopToday({
  v,
  p,
  state,
  units,
  setUnits,
  loggedToday,
  onStartOver,
  dayLabel,
  status,
}: {
  v: TodayView;
  p: ProgramView;
  state: AppState;
  units: Units;
  setUnits: (u: Units) => void;
  loggedToday: boolean;
  onStartOver: () => void;
  /** "Day 6 of 14 · your program", or the keep-it label once it's done. */
  dayLabel: string;
  /** Status cards (offline, finished, log yesterday…) shown above the answer. */
  status?: React.ReactNode;
}) {
  const { plan } = v;
  const keeping = !!v.keepIt;
  const hasSession = plan.exposureMinutesTarget > 0;
  const restDay = !!v.keepIt && !v.keepIt.sessionDue && plan.safetyLevel !== "HARD_STOP";

  // Which window is "your session" (the planned exposure window).
  const sessionPeriod = plan.timeWindow.match(/morning|early/i) ? "morning" : "evening";
  const sessionWin = v.goodWindows.find((w) => w.period === sessionPeriod) ?? v.goodWindows[0] ?? null;
  const otherWins = v.goodWindows.filter((w) => w !== sessionWin);

  // The day's peak, read off the same curve the chart draws.
  const feels = v.heatCurve.feelsC;
  const peakIdx = feels.reduce((m, x, i) => (x > feels[m] ? i : m), 0);

  const dateLabel = new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });

  const sections: NavSection[] = [
    { id: "today", label: "Today", icon: "sun" },
    { id: "session", label: hasSession ? "Your session" : "What to do", icon: "flame" },
    { id: "conditions", label: "Conditions", icon: "cloud" },
    { id: "progress", label: "Progress", icon: "trend" },
    { id: "program", label: "Program", icon: "calendar" },
    { id: "safety", label: "Warning signs", icon: "alert" },
  ];

  const meterDays: MeterDay[] = p.days
    .filter((d) => d.kind === "PROGRAM")
    .map((d) =>
      d.state === "TODAY" ? "today" : d.state === "FUTURE" ? "future" : d.completed ? "done" : d.completed === false ? "skipped" : "none",
    );
  const meter = {
    title: keeping ? "Program complete ✓" : `Day ${v.programDay + 1} of ${p.totalDays}`,
    pct: p.adaptationPct,
    days: meterDays,
    foot: keeping
      ? "Keep it with a session every 2–3 days"
      : p.fullAdaptLabel === "reached"
        ? "adapted · fully adapted ✓"
        : `adapted · full ${p.fullAdaptLabel}`,
  };

  const trend = `${p.trend7Pct >= 0 ? "+" : ""}${p.trend7Pct}%`;
  const trendClass = p.trend7Pct > 0 ? "text-emerald-600" : p.trend7Pct < 0 ? "text-amber-600" : "text-stone-400";

  return (
    <div className="flex min-h-[100dvh] bg-[#fdf8f2]">
      <Sidebar sections={sections} onStartOver={onStartOver} loggedToday={loggedToday} meter={meter} />

      <div
        className="min-w-0 flex-1"
        style={{ background: "radial-gradient(1200px 460px at 60% -240px,#ffe3c4 0%,rgba(255,226,194,0) 58%),#fdf8f2" }}
      >
        <div className="mx-auto max-w-[1240px] px-6 pb-14 pt-7 xl:px-9 2xl:max-w-[1380px]">
          {/* ── HEADER: where you are, and the air right now ── */}
          <header>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="font-mono text-[11px] font-bold uppercase tracking-[.16em] text-[#b45309]">{dayLabel}</div>
              <div className="flex items-center gap-3">
                <span className="text-[13px] text-[#a8a29e]">{dateLabel}</span>
                <div className="flex rounded-full border border-[#f0e7db] bg-white p-0.5 shadow-[0_1px_2px_rgba(28,25,23,.05)]" role="group" aria-label="Units">
                  {(["C", "F"] as const).map((u) => (
                    <button
                      key={u}
                      onClick={() => setUnits(u)}
                      aria-pressed={units === u}
                      className="cursor-pointer rounded-full px-[13px] py-1 font-mono text-[12px] font-bold transition-all"
                      style={units === u ? { background: "#f97316", color: "#fff" } : { background: "transparent", color: "#78716c" }}
                    >
                      °{u}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <div className="mt-1.5 flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
              <div className="min-w-0">
                <h1 className="flex items-center gap-2.5 text-[32px] font-bold leading-tight tracking-[-.03em] text-stone-900">
                  <MapPin className="h-7 w-7 shrink-0 text-[#f97316]" />
                  <span className="truncate">{v.currentLabel}</span>
                </h1>
                <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13.5px] text-[#78716c]">
                  <span>{PERSONA_LABEL[state.persona] ?? state.persona}</span>
                  {v.originInfo && (
                    <>
                      <span className="h-3.5 w-px bg-[#e7dccd]" />
                      <OriginLine origin={v.originInfo} hereTempC={v.current.tempC} units={units} />
                    </>
                  )}
                </div>
              </div>
              <NowStats
                items={[
                  { label: "Now", value: fmtTemp(v.current.tempC, units) },
                  { label: "Feels like", value: fmtTemp(v.current.apparentTempC, units), accent: true },
                  { label: "Humidity", value: `${Math.round(v.current.humidityPct)}%` },
                  { label: "Wind", value: windLabel(v.windKmh, units) },
                ]}
              />
            </div>
          </header>

          {status && <div className="mt-5 grid gap-3 xl:grid-cols-2 [&:empty]:hidden">{status}</div>}

          {/* ── 1. THE ANSWER ── */}
          <section id="today" className={`${CARD} mt-6 scroll-mt-6 overflow-hidden`}>
            <VerdictBand v={v} />
            <div className="grid xl:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
              {/* What to do */}
              <div className="flex flex-col p-6 xl:pr-7">
                <div className="flex items-center justify-between gap-3">
                  <span className={`${EYEBROW} flex items-center gap-1.5 text-[#ea580c]`}>
                    <Flame className="h-3.5 w-3.5" /> Today&apos;s plan
                  </span>
                  {plan.adjustmentFromYesterday && !keeping && (
                    <span
                      className="whitespace-nowrap rounded-full px-[10px] py-[3px] text-[11.5px] font-bold"
                      style={{ background: ADJUST[plan.adjustmentFromYesterday].bg, color: ADJUST[plan.adjustmentFromYesterday].ink }}
                    >
                      {ADJUST[plan.adjustmentFromYesterday].text}
                    </span>
                  )}
                </div>
                <h2 className="mt-2.5 text-[25px] font-bold leading-[1.2] tracking-[-.02em] text-stone-900">{plan.headline}</h2>

                {hasSession && (
                  <div className="mt-5">
                    <StatStrip
                      items={[
                        {
                          icon: <Clock className="h-3.5 w-3.5" />,
                          label: "Session",
                          value: `${plan.exposureMinutesTarget} min`,
                          sub:
                            plan.adjustmentFromYesterday && !keeping && v.yesterdayTargetMinutes != null
                              ? `${INTENSITY_LABEL[plan.intensity] ?? plan.intensity} · was ${v.yesterdayTargetMinutes} min`
                              : `${INTENSITY_LABEL[plan.intensity] ?? plan.intensity} intensity`,
                        },
                        v.timingMatters && sessionWin
                          ? {
                              icon: sessionWin.period === "morning" ? <Sun className="h-3.5 w-3.5" /> : <Clock className="h-3.5 w-3.5" />,
                              label: "Best time",
                              value: sessionWin.timeRange,
                              sub: `feels ${fmtTempRange(sessionWin.feelsLowC, sessionWin.feelsHighC, units)}${sessionWin.isEstimate ? " · est." : ""}`,
                            }
                          : {
                              icon: <Sun className="h-3.5 w-3.5" />,
                              label: "Best time",
                              value: v.timingMatters ? plan.timeWindow : "Any time",
                              sub: v.timingMatters ? undefined : "comfortable all day",
                            },
                        {
                          icon: <Thermometer className="h-3.5 w-3.5" />,
                          label: "Peak heat",
                          value: fmtTemp(feels[peakIdx], units),
                          sub: `around ${hourLabel(peakIdx)}`,
                        },
                      ]}
                    />
                    {v.timingMatters && otherWins.length > 0 && (
                      <p className="mt-2.5 flex items-center gap-2 text-[13px] text-[#57534e]">
                        <span className="h-2.5 w-4 shrink-0 rounded-[3px] border-t-2 border-[#059669] bg-[#05966922]" />
                        Also cool enough:{" "}
                        {otherWins.map((w, i) => (
                          <span key={w.period}>
                            {i > 0 && " · "}
                            <b className="font-semibold text-stone-800">
                              {w.period === "morning" ? "morning" : "evening"} {w.timeRange}
                            </b>{" "}
                            (feels {fmtTempRange(w.feelsLowC, w.feelsHighC, units)})
                          </span>
                        ))}
                      </p>
                    )}
                  </div>
                )}

                {!hasSession && (
                  <div className="mt-5">
                    <StatStrip
                      items={[
                        {
                          icon: <Clock className="h-3.5 w-3.5" />,
                          label: "Heat session",
                          value: "None today",
                          sub:
                            plan.safetyLevel === "HARD_STOP"
                              ? "shelter and cool only"
                              : restDay || plan.adjustmentFromYesterday === "ABORTED"
                                ? "a rest day"
                                : undefined,
                        },
                        {
                          icon: <Thermometer className="h-3.5 w-3.5" />,
                          label: "Peak heat",
                          value: fmtTemp(feels[peakIdx], units),
                          sub: `around ${hourLabel(peakIdx)}`,
                        },
                        v.overnight && v.overnightLowFeelsLikeC != null
                          ? {
                              icon: <Moon className="h-3.5 w-3.5" />,
                              label: "Tonight",
                              value: fmtTemp(v.overnightLowFeelsLikeC, units),
                              sub: NIGHT[v.overnight.level].label.toLowerCase(),
                            }
                          : {
                              icon: <Sun className="h-3.5 w-3.5" />,
                              label: "Feels like now",
                              value: fmtTemp(v.current.apparentTempC, units),
                            },
                      ]}
                    />
                  </div>
                )}

                {(v.nowSafetyLevel === "CAUTION" || v.nowSafetyLevel === "HARD_STOP") && hasSession && (
                  <p className="mt-4 flex items-start gap-2 text-[13px] leading-[1.5] text-[#57534e]">
                    <Sun className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
                    <span>
                      It&apos;s {v.nowSafetyLevel === "HARD_STOP" ? "dangerously hot" : "very hot"} right now (feels like{" "}
                      <strong>{fmtTemp(v.current.apparentTempC, units)}</strong>) — that&apos;s why your session is timed for the {sessionPeriod} window, not
                      this moment.
                    </span>
                  </p>
                )}

                {plan.cautions.length > 0 && (
                  <ul className="mt-3 space-y-1.5 rounded-[14px] border border-[#fde68a] bg-[#fffbeb] px-3.5 py-2.5 text-[13px] leading-[1.5] text-[#78350f]">
                    {plan.cautions.map((c, i) => (
                      <li key={i} className="flex gap-2">
                        <Alert className="mt-[3px] h-3.5 w-3.5 shrink-0 text-[#d97706]" />
                        <span>{c}</span>
                      </li>
                    ))}
                  </ul>
                )}

                <div className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-2 pt-5">
                  <Link
                    href="/log"
                    className="flex items-center gap-2 rounded-[13px] px-5 py-3 text-[14px] font-bold text-white no-underline transition-transform hover:-translate-y-px"
                    style={{ background: "linear-gradient(135deg,#f97316,#ea580c)", boxShadow: "0 10px 22px -10px rgba(234,88,12,.6)" }}
                  >
                    {loggedToday ? "Update today's check-in" : "Log how today went"}
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <span className="text-[12.5px] text-[#a8a29e]">
                    {loggedToday
                      ? "✓ Logged today — come back tomorrow for your next plan."
                      : hasSession
                        ? "After your session — it sets tomorrow's plan."
                        : "A quick check-in keeps tomorrow's plan right."}
                  </span>
                </div>
              </div>

              {/* The hourly heat — why the plan is timed the way it is */}
              <div className="border-t border-[#f3eadf] p-6 xl:border-l xl:border-t-0 xl:pl-7">
                <HeatClock curve={v.heatCurve} units={units} bare />
              </div>
            </div>
          </section>

          {/* ── 2. YOUR SESSION / WHAT TO DO ── */}
          <section id="session" className="mt-12 scroll-mt-6">
            <SectionHeader
              icon={<Flame className="h-5 w-5" />}
              title={hasSession ? "Your session" : "What to do today"}
              sub={
                hasSession
                  ? `How to do today's ${plan.exposureMinutesTarget} minutes — and what to wear and drink.`
                  : "No heat session today — here's how to spend it."
              }
              right={
                hasSession ? (
                  <span className="rounded-full border border-[#fde6cf] bg-[#fff7ed] px-3 py-1 text-[12.5px] font-semibold text-[#9a3412]">
                    {plan.timeWindow}
                  </span>
                ) : undefined
              }
            />
            <div className="grid items-start gap-4 lg:grid-cols-12">
              <div className={`${CARD} p-6 lg:col-span-7`}>
                <div className={EYEBROW}>How to do it</div>
                <div className="mt-4">
                  <StepList steps={plan.steps} />
                </div>
                {!hasSession && (
                  <div className="mt-5 flex items-start gap-2.5 rounded-[14px] border border-[#dbeafe] bg-[#eff6ff] px-3.5 py-2.5">
                    <Droplet className="mt-0.5 h-4 w-4 shrink-0 text-[#3b82f6]" />
                    <span className="text-[13px] leading-[1.5] text-[#1e40af]">
                      <strong>Hydration:</strong> {plan.hydration}
                    </span>
                  </div>
                )}
                <div className="mt-5 rounded-[16px] bg-[#faf6f1] px-4 py-3.5">
                  <div className="font-mono text-[10px] font-bold uppercase tracking-[.13em] text-[#a8a29e]">Why today looks like this</div>
                  <p className="mt-1.5 text-[13px] leading-[1.6] text-[#57534e]">{plan.rationale}</p>
                </div>
              </div>
              <div className="lg:col-span-5">
                {hasSession ? (
                  <GetReadyPanel clothing={v.clothing} hydration={v.hydration} />
                ) : (
                  v.overnight && <TonightCard overnight={v.overnight} lowC={v.overnightLowFeelsLikeC} units={units} />
                )}
              </div>
            </div>
          </section>

          {/* ── 3. CONDITIONS & RECOVERY ── */}
          <section id="conditions" className="mt-12 scroll-mt-6">
              <SectionHeader
                icon={<Thermometer className="h-5 w-5" />}
                title="Conditions & recovery"
                sub="What the air is doing today — and how to look after yourself until tomorrow."
              />
              <div className="grid gap-4 lg:grid-cols-2">
                <HumidityTile fact={v.humidity} />
                {v.seasonal && <SeasonalTile ctx={v.seasonal} units={units} />}
                {v.airQuality && <AirTile air={v.airQuality} />}
                {v.uv && <UvTile uv={v.uv} />}
              </div>
              <div className="mt-4 grid items-start gap-4 lg:grid-cols-12">
                <div className={hasSession && v.overnight ? "lg:col-span-7" : "lg:col-span-12"}>
                  <RestOfDayCard rest={v.restOfDay} peakC={v.restOfDayPeakFeelsLikeC} units={units} />
                </div>
                {hasSession && v.overnight && (
                  <div className="lg:col-span-5">
                    <TonightCard overnight={v.overnight} lowC={v.overnightLowFeelsLikeC} units={units} />
                  </div>
                )}
              </div>
          </section>

          {/* ── 4. PROGRESS ── */}
          <section id="progress" className="mt-12 scroll-mt-6">
            <SectionHeader
              icon={<TrendUp className="h-5 w-5" />}
              title="Your progress"
              sub="How far your body has adapted, and where it's heading."
              right={
                <span className="rounded-full border border-[#f1e6d8] bg-white px-3 py-1 font-mono text-[11.5px] font-bold text-[#78716c]">
                  {keeping ? "Program complete ✓" : `Day ${v.programDay + 1} of ${p.totalDays}`}
                </span>
              }
            />
            <div className="grid items-stretch gap-4 xl:grid-cols-12">
              <div className={`${CARD} flex flex-col p-6 xl:col-span-4`}>
                <div className={EYEBROW}>Adaptation</div>
                <div className="mt-3 grid flex-1 items-center gap-x-8 gap-y-4 lg:grid-cols-[auto_1fr] xl:grid-cols-1 xl:items-start">
                  <div className="flex justify-center">
                    <Ring pct={p.adaptationPct} size={164} />
                  </div>
                  <div>
                    <div className="grid grid-cols-2 gap-2.5">
                      {[
                        { label: "Sessions done", value: `${p.daysLogged} / ${p.totalDays}`, cls: "" },
                        { label: "Heat dose", value: `${p.heatDoseMinutes} min`, cls: "" },
                        { label: "Full adapt", value: p.fullAdaptLabel, cls: "" },
                        { label: "7-day trend", value: trend, cls: trendClass },
                      ].map(({ label, value, cls }) => (
                        <div key={label} className="rounded-xl border border-[#f1e6d8] bg-[#fffcf8] px-3 py-2.5">
                          <div className="font-mono text-[9.5px] uppercase tracking-[.1em] text-[#a8a29e]">{label}</div>
                          <div className={`mt-0.5 whitespace-nowrap text-[18px] font-bold ${cls || "text-stone-900"}`}>{value}</div>
                        </div>
                      ))}
                    </div>
                    <p className="mt-3 rounded-xl border border-[#fde6cf] bg-[#fff7ed] px-3 py-2.5 text-[12.5px] leading-[1.45] text-[#9a3412]">
                      {keeping
                        ? "A session every 2–3 days keeps this — a longer gap nudges it back down."
                        : "Retention holds while you keep showing up — a missed day nudges this back down."}
                    </p>
                  </div>
                </div>
              </div>
              <div className={`${CARD} flex flex-col p-6 xl:col-span-8`}>
                <div className="flex flex-wrap items-baseline justify-between gap-3">
                  <div className={EYEBROW}>Adaptation over your program</div>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11.5px] text-[#78716c]">
                    <span className="flex items-center gap-1.5">
                      <span className="w-4 border-t-[2.5px] border-[#ea580c]" /> So far
                    </span>
                    {!keeping && (
                      <span className="flex items-center gap-1.5">
                        <span className="w-4 border-t-2 border-dashed border-[#fb923c]" /> Projected
                      </span>
                    )}
                    <span className="flex items-center gap-1.5">
                      <span className="w-4 border-t-[1.5px] border-dashed border-[#059669]" /> Fully adapted
                    </span>
                  </div>
                </div>
                <div className="mt-4 flex-1">
                  {p.adaptationSeries && p.adaptationSeries.length > 0 ? (
                    <AdaptationChart series={p.adaptationSeries} startISO={state.startISO} currentDay={p.currentDay} />
                  ) : (
                    <p className="text-[13px] text-[#a8a29e]">The chart appears once the live weather loads.</p>
                  )}
                </div>
                <p className="mt-2 text-[12px] leading-[1.5] text-[#a8a29e]">
                  Each check-in moves the line: a good day lifts it, a hard day holds it, and symptoms or a missed day let it slip. The dashed part
                  assumes you keep going.
                </p>
              </div>
            </div>
            <div className={`${CARD} mt-4 p-6`}>
              <div className="flex flex-wrap items-baseline justify-between gap-3">
                <div className={EYEBROW}>How your body is responding</div>
                <span className="text-[12px] text-[#a8a29e]">From your daily check-ins · 1 = low, 5 = high</span>
              </div>
              <div className="mt-4">
                <MarkerTrends logs={state.logs} />
              </div>
            </div>
          </section>

          {/* ── 5. PROGRAM & FORECAST ── */}
          <section id="program" className="mt-12 scroll-mt-6">
            <SectionHeader
              icon={<Calendar className="h-5 w-5" />}
              title={keeping ? "Your program ✓ — and the week ahead" : `Your ${p.totalDays}-day program`}
              sub={
                keeping
                  ? "Keep it with a session every 2–3 days. Pick a day to see its plan — the coming days are projected."
                  : "One bar per day. Pick a day to see its plan — future days are projected and shift with your progress and the live weather."
              }
            />
            <ProgramChart
              days={p.days}
              startISO={state.startISO}
              units={units}
              header={
                <div className="flex flex-wrap items-baseline justify-between gap-3">
                  <div className={EYEBROW}>Minutes of heat, day by day</div>
                  <span className="text-[12px] text-[#a8a29e]">
                    {p.daysLogged} session{p.daysLogged === 1 ? "" : "s"} done · {p.heatDoseMinutes} min in the heat so far
                  </span>
                </div>
              }
              aside={<ForecastStrip days={p.forecastStrip} units={units} variant="rows" />}
            />
          </section>

          {/* ── 6. WARNING SIGNS ── */}
          <section id="safety" className="mt-12 scroll-mt-6">
            <SectionHeader
              danger
              icon={<Alert className="h-5 w-5" />}
              title="Know the warning signs"
              sub="Heat illness can come on quickly. Stop and cool down at the first sign."
            />
            <WarningSignsPanel recognition={plan.recognition} />
          </section>

          <p className="mx-auto mt-8 max-w-[760px] text-center text-[12px] leading-[1.55] text-[#a8a29e]">{plan.disclaimer}</p>
        </div>
      </div>
    </div>
  );
}

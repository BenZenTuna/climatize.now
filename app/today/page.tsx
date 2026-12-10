"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAppState, type AppState } from "@/lib/store";
import {
  buildTodayView,
  buildProgramView,
  currentProgramDay,
  programPhase,
  type TodayView,
  type ProgramView,
} from "@/lib/client-program";
import { loadSnapshot, saveSnapshot, isUsableToday, savedAtLabel, type PlanSnapshot } from "@/lib/offline";
import { ProgramSection } from "@/app/program-list";
import { ProgressTrends } from "@/app/progress-trends";
import { HeatClock } from "@/app/heat-clock";
import { AdaptationRing } from "@/app/adaptation-ring";
import { ForecastStrip } from "@/app/forecast-strip";
import { DC_CARD, DC_MONO_HEAD } from "@/app/dc-styles";
import { ArrowRight, Droplet, Home, MapPin, Wind } from "@/app/icons";
import { fmtTemp, PERSONA_LABEL } from "@/lib/units";
import type { Units } from "@/lib/physiology/types";
import { DesktopToday } from "@/app/today/desktop";
import { HeatwaveToday } from "@/app/today/heatwave";
import { PreTripToday } from "@/app/today/pretrip";
import { WelcomeBack } from "@/app/today/welcome-back";
import { OfflineScreen } from "@/app/today/offline";
import { AppHeader, Centered, Disclaimer, WarningSigns } from "@/app/today/chrome";
import { TodayAnswer, TabBar, type TodayTab } from "@/app/today/answer";
import {
  LogYesterdayCard,
  OfflineBanner,
  PreTripCreditNote,
  ProgramCompleteCard,
  needsYesterdayCheckIn,
} from "@/app/today/status";
import { windLabel, OvernightCard, OriginStrip, HumidityCard, AirUvCard, SeasonalCard, SessionPrepCard } from "@/app/today/shared";

export default function TodayPage() {
  const router = useRouter();
  const { state, ready, update, reset } = useAppState();

  useEffect(() => {
    if (ready && !state) router.replace("/");
  }, [ready, state, router]);

  if (!ready) return <Centered>Loading…</Centered>;
  if (!state) return <Centered>Redirecting…</Centered>;

  const onStartOver = () => {
    reset();
    router.push("/onboarding");
  };

  // Which screen today calls for — decided from the saved state alone, no network needed.
  const phase = programPhase(state);
  if (phase === "PRE_TRIP") return <PreTripToday state={state} update={update} onStartOver={onStartOver} />;
  if (phase === "WELCOME_BACK") return <WelcomeBack state={state} update={update} onStartOver={onStartOver} />;
  return <PlanToday state={state} update={update} onStartOver={onStartOver} />;
}

function PlanToday({
  state,
  update,
  onStartOver,
}: {
  state: AppState;
  update: (s: AppState) => void;
  onStartOver: () => void;
}) {
  const [view, setView] = useState<TodayView | null>(null);
  const [program, setProgram] = useState<ProgramView | null>(null);
  const [failed, setFailed] = useState<{ snapshot: PlanSnapshot | null } | null>(null);
  const [offlineAt, setOfflineAt] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [tab, setTab] = useState<TodayTab>("plan");

  const D = currentProgramDay(state);
  const wantProgram = state.persona !== "HEATWAVE_READY";
  // Rebuild when the day, the place, or yesterday's check-in changes (it drives today's plan).
  const fetchKey = `${D}:${state.current.lat}:${state.current.lon}:${state.persona}:${JSON.stringify(state.logs[D - 1] ?? null)}`;

  useEffect(() => {
    let cancelled = false;
    setFailed(null);
    setOfflineAt(null);
    Promise.all([buildTodayView(state), wantProgram ? buildProgramView(state) : Promise.resolve(null)])
      .then(([t, p]) => {
        if (cancelled) return;
        setView(t);
        setProgram(p);
        saveSnapshot(state, t, p);
      })
      .catch(() => {
        if (cancelled) return;
        // No weather. Today's saved copy for this place may stand in (clearly marked);
        // anything older may not — see lib/offline.ts.
        const snap = loadSnapshot();
        if (snap && isUsableToday(snap, state) && (!wantProgram || snap.program)) {
          setView(snap.view);
          setProgram(snap.program);
          setOfflineAt(savedAtLabel(snap));
        } else {
          setView(null);
          setProgram(null);
          setFailed({ snapshot: snap });
        }
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fetchKey, attempt]);

  // Back online → try again.
  useEffect(() => {
    if (!failed && !offlineAt) return;
    const retry = () => setAttempt((a) => a + 1);
    window.addEventListener("online", retry);
    return () => window.removeEventListener("online", retry);
  }, [failed, offlineAt]);

  // Remember what today's plan was (history drives the day-to-day adjustment and the
  // "did you do yesterday's session?" question).
  useEffect(() => {
    if (!view || state.persona === "HEATWAVE_READY") return;
    const h = {
      targetMinutes: view.plan.exposureMinutesTarget,
      intensity: view.plan.intensity,
      safetyLevel: view.plan.safetyLevel,
      feelsLikeC: view.peakFeelsLikeC,
    };
    const ex = state.history[D];
    if (ex && ex.targetMinutes === h.targetMinutes && ex.intensity === h.intensity && ex.safetyLevel === h.safetyLevel) {
      return;
    }
    update({ ...state, history: { ...state.history, [D]: h } });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view]);

  const units = state.units;
  const setUnits = (u: Units) => update({ ...state, units: u });

  if (failed) {
    return (
      <OfflineScreen
        state={state}
        snapshot={failed.snapshot}
        onRetry={() => setAttempt((a) => a + 1)}
        onStartOver={onStartOver}
        setUnits={setUnits}
      />
    );
  }
  if (!view || (wantProgram && !program)) return <Centered>Reading the live weather…</Centered>;

  const v = view;
  const loggedToday = !!state.logs[v.programDay];

  // Heatwave persona → its own phase-driven screen (prepare / cope / all-clear).
  if (v.heatwave) {
    return (
      <HeatwaveToday v={v} state={state} units={units} setUnits={setUnits} loggedToday={loggedToday} onStartOver={onStartOver} />
    );
  }

  const p = program!;
  const { plan } = v;
  const keeping = !!v.keepIt;
  const dayLabel = keeping ? "Program done · keeping it up" : `Day ${v.programDay + 1} of ${p.totalDays} · your program`;

  const status = (
    <>
      {offlineAt && <OfflineBanner savedAt={offlineAt} />}
      {keeping && !state.completionAck && (
        <ProgramCompleteCard
          state={state}
          update={update}
          adaptationPct={p.adaptationPct}
          daysDone={p.daysLogged}
          heatDoseMinutes={p.heatDoseMinutes}
        />
      )}
      {needsYesterdayCheckIn(state) && <LogYesterdayCard state={state} update={update} />}
      <PreTripCreditNote state={state} />
    </>
  );

  return (
    <>
      {/* Phone / tablet (< lg): the answer first, the rest behind tabs. */}
      <main className="mx-auto flex w-full max-w-[432px] flex-col gap-3 px-[15px] pb-12 pt-[18px] lg:hidden">
        <AppHeader subtitle="Heat adaptation" units={units} setUnits={setUnits} onStartOver={onStartOver} />

        <section className="overflow-hidden rounded-[20px] text-white shadow-[0_18px_38px_-26px_rgba(234,88,12,.55)]" style={{ background: "linear-gradient(135deg,#fb923c 0%,#f97316 52%,#ea580c 100%)" }}>
          <div className="px-4 pb-2.5 pt-3">
            <div className="font-mono text-[10px] uppercase tracking-[.16em] text-white/80">{dayLabel}</div>
            <div className="mt-1 flex items-center gap-1.5 text-[20px] font-bold leading-tight tracking-[-.02em]">
              <MapPin className="h-[17px] w-[17px] shrink-0 text-white/90" />
              <span className="truncate">{v.currentLabel}</span>
            </div>
            <div className="mt-0.5 text-[12.5px] text-white/85">{PERSONA_LABEL[state.persona] ?? state.persona}</div>
          </div>
          <div className="grid grid-cols-4 text-center" style={{ background: "rgba(255,255,255,.14)" }}>
            <HeroStat label="Now" value={fmtTemp(v.current.tempC, units)} />
            <HeroStat label="Feels" value={fmtTemp(v.current.apparentTempC, units)} />
            <HeroStat label="Humidity" value={`${Math.round(v.current.humidityPct)}%`} />
            <HeroStat label="Wind" value={windLabel(v.windKmh, units)} last />
          </div>
        </section>

        {status}

        <TodayAnswer v={v} units={units} />

        <TabBar tab={tab} setTab={setTab} showProgress />

        {tab === "plan" && (
          <>
            <section className={DC_CARD}>
              <span className={DC_MONO_HEAD}>{plan.exposureMinutesTarget > 0 ? "How to do it" : "Today"}</span>
              <ol className="mt-3 flex list-none flex-col gap-[11px] p-0">
                {plan.steps.map((s, i) => (
                  <li key={i} className="flex items-start gap-[11px]">
                    <span className="flex h-[23px] w-[23px] shrink-0 items-center justify-center rounded-full bg-[#ffedd5] text-[12px] font-bold text-[#c2410c]">
                      {i + 1}
                    </span>
                    <span className="text-[14px] leading-[1.45] text-[#44403c]">{s}</span>
                  </li>
                ))}
              </ol>
              <div className="mt-3.5 flex items-start gap-[9px] rounded-[14px] border border-[#dbeafe] bg-[#eff6ff] px-3 py-2.5">
                <Droplet className="mt-0.5 h-4 w-4 shrink-0 text-[#3b82f6]" />
                <span className="text-[13px] leading-[1.5] text-[#1e40af]">
                  <strong>Hydration:</strong> {plan.hydration}
                </span>
              </div>
            </section>

            {plan.exposureMinutesTarget > 0 && <SessionPrepCard clothing={v.clothing} hydration={v.hydration} />}

            <section className={DC_CARD}>
              <div className="flex items-center justify-between gap-2">
                <span className={DC_MONO_HEAD}>The rest of your day</span>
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
              <p className="mt-3 text-[12px] italic text-[#a8a29e]">{v.restOfDay.recoveryNote}</p>
            </section>

            {v.overnight && <OvernightCard overnight={v.overnight} lowFeelsLikeC={v.overnightLowFeelsLikeC} units={units} />}

            <section className={DC_CARD}>
              <span className={DC_MONO_HEAD}>Why today looks like this</span>
              <p className="mt-1.5 text-[13px] leading-relaxed text-[#57534e]">{plan.rationale}</p>
            </section>
          </>
        )}

        {tab === "weather" && (
          <>
            <HeatClock curve={v.heatCurve} units={units} />
            <ForecastStrip days={p.forecastStrip} units={units} />
            <HumidityCard fact={v.humidity} />
            {v.seasonal && <SeasonalCard ctx={v.seasonal} units={units} />}
            <AirUvCard air={v.airQuality} uv={v.uv} />
            {v.originInfo && <OriginStrip origin={v.originInfo} hereTempC={v.current.tempC} units={units} />}
          </>
        )}

        {tab === "progress" && (
          <>
            <AdaptationRing
              pct={p.adaptationPct}
              daysLogged={p.daysLogged}
              totalDays={p.totalDays}
              currentDay={p.currentDay}
              heatDoseMinutes={p.heatDoseMinutes}
              fullAdaptLabel={p.fullAdaptLabel}
              trend7Pct={p.trend7Pct}
              done={keeping}
            />
            <ProgressTrends state={state} />
            <ProgramSection view={p} units={units} />
          </>
        )}

        <WarningSigns recognition={plan.recognition} />

        {process.env.NODE_ENV === "development" && (
          <div className="rounded-xl border border-dashed border-stone-300 p-3 text-center">
            <span className="text-xs text-stone-400">🧪 Testing only —</span>
            <button
              onClick={() => update({ ...state, dayOffset: (state.dayOffset ?? 0) + 1 })}
              className="ml-1 rounded-lg bg-stone-100 px-3 py-1 text-sm font-medium text-stone-700 hover:bg-stone-200"
            >
              Simulate next day →
            </button>
          </div>
        )}

        <div className="sticky bottom-3 mt-1 flex flex-col gap-2">
          {loggedToday && (
            <p className="rounded-xl bg-emerald-50 px-3 py-1.5 text-center text-xs font-medium text-emerald-700 shadow-sm">
              ✓ Logged today — come back tomorrow for your next plan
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

        <Disclaimer text={plan.disclaimer} />
      </main>

      {/* Desktop (lg+): sidebar + 12-column bento, which already leads with the plan. */}
      <div className="hidden lg:block">
        <DesktopToday
          v={v}
          p={p}
          state={state}
          units={units}
          setUnits={setUnits}
          loggedToday={loggedToday}
          onStartOver={onStartOver}
          dayLabel={dayLabel}
          status={status}
        />
      </div>
    </>
  );
}

function HeroStat({ label, value, last }: { label: string; value: string; last?: boolean }) {
  return (
    <div className={`px-1 py-2 ${last ? "" : "border-r border-white/20"}`}>
      <div className="font-mono text-[8.5px] uppercase tracking-[.1em] text-white/75">{label}</div>
      <div className="mt-0.5 text-[16px] font-bold">{value}</div>
    </div>
  );
}

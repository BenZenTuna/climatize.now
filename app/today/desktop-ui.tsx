// Building blocks for the desktop Today dashboard (app/today/desktop.tsx). Display only:
// every word of advice comes from the engine's view (TodayView / ProgramView) unchanged.

import { Activity, Alert, Check, Droplet, Haze, Home, Moon, ShieldCheck, Shirt, Sun, Wind } from "@/app/icons";
import {
  AIR_STYLE,
  HUMIDITY_STYLE,
  NIGHT,
  RecognitionList,
  SAFE,
  SEASONAL_STYLE,
  UV_STYLE,
} from "@/app/today/shared";
import { fmtTemp } from "@/lib/units";
import type { TodayView } from "@/lib/client-program";
import type { Units } from "@/lib/physiology/types";
import type { AirQualityFact, UvFact } from "@/lib/physiology/air";
import type { HumidityFact } from "@/lib/physiology/humidity";
import type { SeasonalContext } from "@/lib/physiology/seasonal";
import type { ClothingGuidance, HydrationPlan } from "@/lib/physiology/session-prep";
import type { OvernightGuidance } from "@/lib/physiology/overnight";
import type { RestOfDayGuidance } from "@/lib/physiology/recovery";
import type { OriginInfo } from "@/lib/client-program";

/** The desktop card: one surface, one border, one shadow, used by every panel. */
export const CARD =
  "rounded-[22px] border border-[#f1e6d8] bg-white shadow-[0_1px_2px_rgba(28,25,23,.04),0_16px_36px_-28px_rgba(234,88,12,.4)]";

export const EYEBROW = "font-mono text-[10.5px] font-bold uppercase tracking-[.14em] text-[#b45309]";

// ─── Section heading ──────────────────────────────────────────────────────────

export function SectionHeader({
  icon,
  title,
  sub,
  right,
  danger,
}: {
  icon: React.ReactNode;
  title: string;
  sub?: string;
  right?: React.ReactNode;
  danger?: boolean;
}) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
      <div className="flex items-center gap-3">
        <span
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[13px]"
          style={danger ? { background: "#fee2e2", color: "#b91c1c" } : { background: "#ffedd5", color: "#c2410c" }}
        >
          {icon}
        </span>
        <div>
          <h2 className="text-[20px] font-bold leading-tight tracking-[-.02em] text-stone-900">{title}</h2>
          {sub && <p className="mt-0.5 text-[13.5px] leading-snug text-[#78716c]">{sub}</p>}
        </div>
      </div>
      {right}
    </div>
  );
}

// ─── Header pieces ────────────────────────────────────────────────────────────

export function NowStats({ items }: { items: { label: string; value: string; accent?: boolean }[] }) {
  return (
    <div className="flex rounded-2xl border border-[#f1e6d8] bg-white/85 shadow-[0_1px_2px_rgba(28,25,23,.04)]">
      {items.map((it, i) => (
        <div key={it.label} className={`px-4 py-2 ${i ? "border-l border-[#f3eadf]" : ""}`}>
          <div className="font-mono text-[9.5px] uppercase tracking-[.12em] text-[#a8a29e]">{it.label}</div>
          <div className={`mt-0.5 whitespace-nowrap text-[17px] font-bold ${it.accent ? "text-[#c2410c]" : "text-stone-900"}`}>{it.value}</div>
        </div>
      ))}
    </div>
  );
}

/** "Coming from London · now 8°C · 20° cooler than here" — one quiet line under the place. */
export function OriginLine({ origin, hereTempC, units }: { origin: OriginInfo; hereTempC: number; units: Units }) {
  const hasLive = origin.nowTempC != null;
  const delta = hasLive ? Math.round(hereTempC) - Math.round(origin.nowTempC as number) : 0;
  return (
    <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
      <Home className="h-4 w-4 text-orange-500" />
      <span>
        Coming from <b className="font-semibold text-stone-800">{origin.label}</b>
      </span>
      {hasLive ? (
        <>
          <span className="text-stone-300">·</span>
          <span>
            now <b className="font-semibold text-stone-800">{fmtTemp(origin.nowTempC as number, units)}</b>
          </span>
          {delta !== 0 && (
            <span
              className="rounded-full px-2 py-0.5 text-[11.5px] font-semibold"
              style={delta > 0 ? { background: "#e0f2fe", color: "#075985" } : { background: "#ffedd5", color: "#9a3412" }}
            >
              {Math.abs(delta)}° {delta > 0 ? "cooler" : "warmer"} than here
            </span>
          )}
        </>
      ) : (
        <span>
          · usually around <b className="font-semibold text-stone-800">{fmtTemp(origin.baselineC, units)}</b>
        </span>
      )}
    </span>
  );
}

// ─── The verdict band at the top of the answer panel ─────────────────────────

export function VerdictBand({ v }: { v: TodayView }) {
  const { plan } = v;
  const s = SAFE[plan.safetyLevel];
  const restDay = !!v.keepIt && !v.keepIt.sessionDue && plan.safetyLevel !== "HARD_STOP";
  let title = s.label;
  let sub = s.sub;
  if (restDay) {
    title = "Rest day — keep-it mode";
    sub = "A session every 2–3 days keeps your adaptation — a longer gap nudges it back down.";
  } else if (plan.safetyLevel === "NORMAL" && !v.timingMatters) {
    title = "Comfortable out today";
    sub = "It's cooler than a heat-training day needs — nothing to plan around, head out whenever.";
  }
  const Icon = plan.safetyLevel === "NORMAL" ? ShieldCheck : Alert;
  return (
    <div className="flex items-center gap-3.5 px-6 py-4" style={{ background: s.bg, borderBottom: `1px solid ${s.border}` }}>
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/80" style={{ color: s.accent }}>
        <Icon className="h-5 w-5" />
      </span>
      <div className="min-w-0">
        <div className="font-mono text-[10px] font-bold uppercase tracking-[.14em]" style={{ color: s.accent }}>
          Today&apos;s heat safety
        </div>
        <div className="text-[17px] font-bold leading-snug" style={{ color: plan.safetyLevel === "HARD_STOP" ? "#b91c1c" : "#1c1917" }}>
          {title}
          <span className="ml-2 text-[14px] font-normal text-[#57534e]">{sub}</span>
        </div>
      </div>
    </div>
  );
}

// ─── Key numbers ──────────────────────────────────────────────────────────────

export function StatStrip({ items }: { items: { icon: React.ReactNode; label: string; value: string; sub?: string }[] }) {
  return (
    <div className="grid overflow-hidden rounded-2xl border border-[#f1e6d8] bg-[#fffcf8]" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>
      {items.map((it, i) => (
        <div key={it.label} className={`px-4 py-3 ${i ? "border-l border-[#f3eadf]" : ""}`}>
          <div className="flex items-center gap-1.5 text-[11.5px] font-semibold text-[#a8a29e]">
            <span className="text-[#f97316]">{it.icon}</span>
            {it.label}
          </div>
          <div className="mt-1 text-[22px] font-bold leading-tight tracking-[-.02em] text-stone-900">{it.value}</div>
          {it.sub && <div className="mt-0.5 text-[12px] text-[#78716c]">{it.sub}</div>}
        </div>
      ))}
    </div>
  );
}

// ─── Gauges ───────────────────────────────────────────────────────────────────

type Seg = { to: number; color: string };

/** Where a value sits along equal-width category segments (0–1). */
function segmentPos(segments: Seg[], value: number, min: number): number {
  let prev = min;
  for (let i = 0; i < segments.length; i++) {
    const to = segments[i].to;
    if (value <= to) return (i + Math.max(0, (value - prev) / (to - prev))) / segments.length;
    prev = to;
  }
  return 1;
}

function GaugeTrack({
  pos,
  background,
  segments,
  left,
  mid,
  right,
}: {
  pos: number;
  background?: string;
  segments?: Seg[];
  left: string;
  mid?: string;
  right: string;
}) {
  const p = Math.max(0.02, Math.min(0.98, pos));
  return (
    <div className="mt-2.5">
      <div className="relative h-2.5">
        {segments ? (
          <div className="flex h-full gap-[2px] overflow-hidden rounded-full">
            {segments.map((s, i) => (
              <div key={i} className="h-full flex-1" style={{ background: s.color, opacity: 0.85 }} />
            ))}
          </div>
        ) : (
          <div className="h-full rounded-full" style={{ background }} />
        )}
        {mid && <div className="absolute left-1/2 top-[-3px] h-[16px] w-px bg-[#a8a29e]" />}
        <div
          className="absolute top-1/2 h-[18px] w-[18px] -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-stone-900 bg-white shadow-[0_2px_6px_rgba(28,25,23,.25)]"
          style={{ left: `${p * 100}%` }}
        />
      </div>
      <div className="mt-1.5 flex justify-between font-mono text-[10px] text-[#a8a29e]">
        <span>{left}</span>
        {mid && <span>{mid}</span>}
        <span>{right}</span>
      </div>
    </div>
  );
}

function ConditionTile({
  icon,
  title,
  value,
  unit,
  chip,
  gauge,
  headline,
  detail,
  foot,
}: {
  icon: React.ReactNode;
  title: string;
  value: string;
  unit?: string;
  chip: { label: string; bg: string; ink: string };
  gauge: React.ReactNode;
  headline: string;
  detail?: string;
  foot?: string;
}) {
  return (
    <div className={`${CARD} p-5`}>
      <div className="flex items-center justify-between gap-3">
        <span className="inline-flex items-center gap-1.5 text-[13.5px] font-bold text-[#44403c]">
          {icon} {title}
        </span>
        <span className="whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11.5px] font-bold" style={{ background: chip.bg, color: chip.ink }}>
          {chip.label}
        </span>
      </div>
      <div className="mt-3 grid gap-x-6 gap-y-3 xl:grid-cols-[minmax(170px,200px)_1fr]">
      <div>
        <div className="text-[30px] font-bold leading-none tracking-[-.03em] text-stone-900">
          {value}
          {unit && <span className="ml-1 text-[13px] font-semibold tracking-normal text-[#a8a29e]">{unit}</span>}
        </div>
        {gauge}
      </div>
      <div className="min-w-0 xl:border-l xl:border-[#f3eadf] xl:pl-6">
        <p className="text-[14px] font-semibold leading-snug text-[#292524]">{headline}</p>
        {detail && <p className="mt-1.5 text-[13px] leading-[1.55] text-[#57534e]">{detail}</p>}
        {foot && <p className="mt-2 text-[12px] text-[#a8a29e]">{foot}</p>}
      </div>
      </div>
    </div>
  );
}

export function HumidityTile({ fact }: { fact: HumidityFact }) {
  const s = HUMIDITY_STYLE[fact.level];
  return (
    <ConditionTile
      icon={<Droplet className="h-4 w-4 text-[#0ea5e9]" />}
      title="Humidity"
      value={`${fact.rhPct}%`}
      chip={{ label: fact.label, bg: s.chipBg, ink: s.chipInk }}
      gauge={<GaugeTrack pos={fact.rhPct / 100} background="linear-gradient(90deg,#e0f2fe,#7dd3fc 45%,#0284c7 80%,#075985)" left="0%" right="100%" />}
      headline={fact.title}
      detail={fact.detail}
    />
  );
}

export function SeasonalTile({ ctx, units }: { ctx: SeasonalContext; units: Units }) {
  const s = SEASONAL_STYLE[ctx.band];
  const d = units === "F" ? Math.round((ctx.anomalyC * 9) / 5) : ctx.anomalyC;
  return (
    <ConditionTile
      icon={<Activity className="h-4 w-4 text-[#0ea5e9]" />}
      title="vs. seasonal normal"
      value={`${d > 0 ? "+" : ""}${d}°`}
      unit={d === 0 ? "as usual" : d > 0 ? "warmer" : "cooler"}
      chip={{ label: ctx.label, bg: s.chipBg, ink: s.chipInk }}
      gauge={
        <GaugeTrack
          pos={(Math.max(-10, Math.min(10, ctx.anomalyC)) + 10) / 20}
          background="linear-gradient(90deg,#0284c7,#bae6fd 35%,#e7e5e4 50%,#fed7aa 65%,#dc2626)"
          left="cooler"
          mid="normal"
          right="hotter"
        />
      }
      headline={ctx.title}
      detail={ctx.detail}
      foot={`Today peaks ~${fmtTemp(ctx.todayPeakC, units)} · usual for now ~${fmtTemp(ctx.normalPeakC, units)}`}
    />
  );
}

// US EPA AQI categories, and the WHO UV index bands.
const AQI_SEGMENTS: Seg[] = [
  { to: 50, color: "#22c55e" },
  { to: 100, color: "#eab308" },
  { to: 150, color: "#f97316" },
  { to: 200, color: "#ef4444" },
  { to: 300, color: "#8b5cf6" },
  { to: 500, color: "#9f1239" },
];
const UV_SEGMENTS: Seg[] = [
  { to: 2, color: "#22c55e" },
  { to: 5, color: "#eab308" },
  { to: 7, color: "#f97316" },
  { to: 10, color: "#ef4444" },
  { to: 14, color: "#8b5cf6" },
];

export function AirTile({ air }: { air: AirQualityFact }) {
  const s = AIR_STYLE[air.level];
  return (
    <ConditionTile
      icon={<Haze className="h-4 w-4 text-[#0ea5e9]" />}
      title="Air quality"
      value={`${air.usAqi}`}
      unit="US AQI"
      chip={{ label: air.label, bg: s.chipBg, ink: s.chipInk }}
      gauge={<GaugeTrack pos={segmentPos(AQI_SEGMENTS, air.usAqi, 0)} segments={AQI_SEGMENTS} left="Good" right="Hazardous" />}
      headline={air.title}
    />
  );
}

export function UvTile({ uv }: { uv: UvFact }) {
  const s = UV_STYLE[uv.level];
  return (
    <ConditionTile
      icon={<Sun className="h-4 w-4 text-[#f59e0b]" />}
      title="UV index"
      value={`${uv.uvMax}`}
      unit="today's peak"
      chip={{ label: uv.label, bg: s.chipBg, ink: s.chipInk }}
      gauge={<GaugeTrack pos={segmentPos(UV_SEGMENTS, uv.uvMax, 0)} segments={UV_SEGMENTS} left="Low" right="Extreme" />}
      headline={uv.title}
    />
  );
}

// ─── Steps, preparation, the rest of the day ─────────────────────────────────

export function StepList({ steps }: { steps: string[] }) {
  return (
    <ol className="relative list-none p-0">
      {steps.map((s, i) => (
        <li key={i} className="relative flex gap-3.5 pb-4 last:pb-0">
          {i < steps.length - 1 && <span className="absolute left-[13px] top-7 bottom-0 w-px bg-[#fbd7b5]" aria-hidden />}
          <span className="relative z-[1] flex h-[27px] w-[27px] shrink-0 items-center justify-center rounded-full border-2 border-white bg-[#ffedd5] text-[12.5px] font-bold text-[#c2410c] shadow-[0_0_0_1px_#fed7aa]">
            {i + 1}
          </span>
          <span className="pt-[3px] text-[14.5px] leading-[1.5] text-[#292524]">{s}</span>
        </li>
      ))}
    </ol>
  );
}

export function GetReadyPanel({ clothing, hydration }: { clothing: ClothingGuidance; hydration: HydrationPlan }) {
  const steps: [string, string][] = [
    ["Before", hydration.pre],
    ["During", hydration.during],
    ["After", hydration.post],
  ];
  return (
    <div className={`${CARD} p-6`}>
      <div className={EYEBROW}>Get ready</div>

      <div className="mt-3 flex items-center gap-2 text-[14px] font-bold text-[#292524]">
        <Shirt className="h-4 w-4 text-[#0ea5e9]" /> What to wear
      </div>
      <ul className="mt-2 space-y-1.5">
        {clothing.items.map((it, i) => (
          <li key={i} className="flex gap-2.5 text-[13px] leading-[1.5] text-[#44403c]">
            <span className="mt-[3px] flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#e0f2fe] text-[#0369a1]">
              <Check className="h-2.5 w-2.5" />
            </span>
            {it}
          </li>
        ))}
      </ul>

      <div className="my-4 h-px bg-[#f3eadf]" />

      <div className="flex items-center gap-2 text-[14px] font-bold text-[#292524]">
        <Droplet className="h-4 w-4 text-[#0ea5e9]" /> What to drink
      </div>
      <ol className="mt-2.5 list-none p-0">
        {steps.map(([when, text], i) => (
          <li key={when} className="relative flex gap-3 pb-3 last:pb-0">
            {i < steps.length - 1 && <span className="absolute left-[9px] top-5 bottom-0 w-px bg-[#bae6fd]" aria-hidden />}
            <span className="relative z-[1] mt-[2px] h-[19px] w-[19px] shrink-0 rounded-full border-[3px] border-white bg-[#38bdf8] shadow-[0_0_0_1px_#bae6fd]" />
            <span className="text-[13px] leading-[1.5] text-[#44403c]">
              <b className="text-[#0c4a6e]">{when} · </b>
              {text}
            </span>
          </li>
        ))}
      </ol>
      <div
        className="mt-3.5 rounded-[14px] px-3.5 py-2.5 text-[12.5px] leading-[1.5] text-[#57534e]"
        style={{ background: hydration.electrolytes ? "#fff7ed" : "#f5f5f4" }}
      >
        <span className="font-bold" style={{ color: hydration.electrolytes ? "#9a3412" : "#44403c" }}>
          {hydration.electrolytes ? "Add electrolytes · " : "Plain water · "}
        </span>
        {hydration.electrolyteNote}
      </div>
    </div>
  );
}

export function RestOfDayCard({ rest, peakC, units }: { rest: RestOfDayGuidance; peakC: number; units: Units }) {
  return (
    <div className={`${CARD} p-6`}>
      <div className="flex items-baseline justify-between gap-3">
        <div className={EYEBROW}>The rest of your day</div>
        <span className="whitespace-nowrap text-[13px] font-bold text-[#c2410c]">peaks ~{fmtTemp(peakC, units)}</span>
      </div>
      <p className="mt-2 text-[15px] font-semibold leading-snug text-[#292524]">{rest.title}</p>
      <div className="mt-3.5 grid gap-3 xl:grid-cols-2">
        <div className="rounded-[16px] border border-[#e0f2fe] bg-[#f0f9ff] p-3.5">
          <div className="flex items-center gap-1.5 text-[13px] font-bold text-[#075985]">
            <Home className="h-4 w-4" /> With AC / cooling
          </div>
          <p className="mt-1.5 text-[13px] leading-[1.55] text-[#44403c]">{rest.withAC}</p>
        </div>
        <div className="rounded-[16px] border border-[#fef3c7] bg-[#fffbeb] p-3.5">
          <div className="flex items-center gap-1.5 text-[13px] font-bold text-[#92400e]">
            <Wind className="h-4 w-4" /> Without AC
          </div>
          <p className="mt-1.5 text-[13px] leading-[1.55] text-[#44403c]">{rest.withoutAC}</p>
        </div>
      </div>
      <p className="mt-3 text-[12.5px] italic leading-[1.5] text-[#a8a29e]">{rest.recoveryNote}</p>
    </div>
  );
}

export function TonightCard({ overnight, lowC, units }: { overnight: OvernightGuidance; lowC: number | null; units: Units }) {
  const c = NIGHT[overnight.level];
  return (
    <div className={`${CARD} p-6`}>
      <div className="flex items-baseline justify-between gap-3">
        <div className={`${EYEBROW} inline-flex items-center gap-1.5`}>
          <Moon className="h-3.5 w-3.5 text-[#6366f1]" /> Tonight&apos;s recovery
        </div>
        {lowC != null && (
          <span className="whitespace-nowrap text-[13px] font-bold" style={{ color: c.accent }}>
            dips to ~{fmtTemp(lowC, units)}
          </span>
        )}
      </div>
      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
        <span className="rounded-full px-2 py-0.5 text-[11px] font-bold" style={{ background: c.chipBg, color: c.chipInk }}>
          {c.label}
        </span>
        {overnight.humidDriven && (
          <span className="inline-flex items-center gap-1 rounded-full bg-[#e0f2fe] px-2 py-0.5 text-[11px] font-semibold text-[#075985]">
            <Droplet className="h-3 w-3" /> Humidity
          </span>
        )}
      </div>
      <p className="mt-2.5 text-[15px] font-semibold leading-snug text-[#292524]">{overnight.title}</p>
      <p className="mt-1.5 text-[13px] leading-[1.55] text-[#57534e]">{overnight.advice}</p>
      <p className="mt-3 text-[12.5px] italic leading-[1.5] text-[#a8a29e]">{overnight.note}</p>
    </div>
  );
}

// ─── Warning signs (always on the page) ──────────────────────────────────────

export function WarningSignsPanel({ recognition }: { recognition: TodayView["plan"]["recognition"] }) {
  return (
    <div className={`${CARD} grid items-start gap-6 p-6 lg:grid-cols-3`}>
      <RecognitionList title="Heat exhaustion" items={recognition.heatExhaustion} head="#b45309" />
      <RecognitionList title="Heat stroke" items={recognition.heatStroke} head="#b91c1c" />
      <div className="rounded-[16px] border border-[#fecaca] bg-[#fef2f2] p-4">
        <div className="flex items-center gap-1.5 text-[14px] font-bold text-[#b91c1c]">
          <Alert className="h-4 w-4" /> Stop and get help now if:
        </div>
        <ul className="mt-2 list-disc pl-4 text-[13px] leading-[1.55] text-[#b91c1c]">
          {recognition.stopNow.map((s, i) => (
            <li key={i}>{s}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}

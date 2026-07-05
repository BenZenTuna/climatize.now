// Shared tokens + small presentational helpers for the Today page, used by BOTH the
// mobile layout (app/today/page.tsx) and the desktop layout (app/today/desktop.tsx),
// so the safety palette and plan chrome stay identical across breakpoints.

import type { SafetyLevel, Units } from "@/lib/physiology/types";
import type { OvernightGuidance, OvernightLevel } from "@/lib/physiology/overnight";
import type { HumidityFact, HumidityLevel } from "@/lib/physiology/humidity";
import type { AirQualityFact, AirQualityLevel, UvFact, UvLevel } from "@/lib/physiology/air";
import type { SeasonalContext, SeasonalBand } from "@/lib/physiology/seasonal";
import type { ClothingGuidance, HydrationPlan } from "@/lib/physiology/session-prep";
import type { OriginInfo } from "@/lib/client-program";
import { DC_CARD, DC_MONO_HEAD } from "@/app/dc-styles";
import { Moon, Droplet, Home, Haze, Sun, Activity, Shirt } from "@/app/icons";
import { fmtTemp } from "@/lib/units";

/** Safety verdict palette (Today Dashboard design) + the app's reviewed copy. */
export const SAFE: Record<
  SafetyLevel,
  { bg: string; border: string; accent: string; chipBg: string; chipInk: string; label: string; sub: string }
> = {
  NORMAL: {
    bg: "#ecfdf5", border: "#bbf7d0", accent: "#059669", chipBg: "#d1fae5", chipInk: "#047857",
    label: "Good to go — gently",
    sub: "The window you'll exercise in is in the safe range. Keep it light and stop if you feel unwell.",
  },
  CAUTION: {
    bg: "#fffbeb", border: "#fde68a", accent: "#b45309", chipBg: "#fef3c7", chipInk: "#92400e",
    label: "Caution — keep it easy",
    sub: "Conditions are on the warm side, so today's plan is capped and timed for the cool hours.",
  },
  HARD_STOP: {
    bg: "#fef2f2", border: "#fecaca", accent: "#b91c1c", chipBg: "#fee2e2", chipInk: "#991b1b",
    label: "Stop — too dangerous for heat today",
    sub: "Even the coolest hours read above the danger line. Shelter and cool only — no exposure today.",
  },
};

export const INTENSITY_LABEL: Record<string, string> = { REST: "passive", LIGHT: "light", MODERATE: "light–moderate" };

export const ADJUST: Record<string, { text: string; bg: string; ink: string }> = {
  ADVANCED: { text: "Advanced ↑", bg: "#d1fae5", ink: "#047857" },
  HELD: { text: "Held →", bg: "#f5f5f4", ink: "#57534e" },
  REDUCED: { text: "Reduced ↓", bg: "#fef3c7", ink: "#92400e" },
  ABORTED: { text: "Rest day ⏸", bg: "#fee2e2", ink: "#991b1b" },
};

export function windLabel(kmh: number, units: Units): string {
  return units === "F" ? `${Math.round(kmh * 0.621)} mph` : `${Math.round(kmh)} km/h`;
}

export function PlanPill({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#fde6cf] bg-[#fff7ed] px-[11px] py-1.5 text-[13px] font-semibold text-[#9a3412]">
      <span className="text-[#f97316]">{icon}</span>
      {children}
    </span>
  );
}

/** Overnight-recovery palette, keyed to how well the night cools (humidity included). */
export const NIGHT: Record<OvernightLevel, { accent: string; chipBg: string; chipInk: string; label: string }> = {
  COOL: { accent: "#0891b2", chipBg: "#cffafe", chipInk: "#155e75", label: "Cools off" },
  WARM: { accent: "#d97706", chipBg: "#fef3c7", chipInk: "#92400e", label: "Warm night" },
  MUGGY: { accent: "#ea580c", chipBg: "#ffedd5", chipInk: "#9a3412", label: "Warm & humid" },
  DANGEROUS: { accent: "#dc2626", chipBg: "#fee2e2", chipInk: "#991b1b", label: "Barely cools" },
};

/**
 * "Tonight's recovery" card — the coming night's cool-down outlook. Humidity is
 * surfaced with its own badge when it's the reason the night stays warm, since a
 * muggy night is the one that quietly wrecks recovery. Shared by both layouts.
 */
export function OvernightCard({
  overnight,
  lowFeelsLikeC,
  units,
}: {
  overnight: OvernightGuidance;
  lowFeelsLikeC: number | null;
  units: Units;
}) {
  const c = NIGHT[overnight.level];
  return (
    <section className={DC_CARD}>
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5">
          <Moon className="h-3.5 w-3.5 text-[#6366f1]" />
          <span className={DC_MONO_HEAD}>Tonight&apos;s recovery</span>
        </span>
        {lowFeelsLikeC != null && (
          <span className="text-[13px] font-bold" style={{ color: c.accent }}>
            dips to ~{fmtTemp(lowFeelsLikeC, units)}
          </span>
        )}
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        <span
          className="rounded-full px-2 py-0.5 text-[11px] font-bold"
          style={{ background: c.chipBg, color: c.chipInk }}
        >
          {c.label}
        </span>
        {overnight.humidDriven && (
          <span className="inline-flex items-center gap-1 rounded-full bg-[#e0f2fe] px-2 py-0.5 text-[11px] font-semibold text-[#075985]">
            <Droplet className="h-3 w-3" /> Humidity
          </span>
        )}
      </div>
      <p className="mt-2 text-[13px] font-medium text-[#44403c]">{overnight.title}</p>
      <p className="mt-1 text-[13px] leading-relaxed text-[#57534e]">{overnight.advice}</p>
      <p className="mt-2.5 text-[12px] italic text-[#a8a29e]">{overnight.note}</p>
    </section>
  );
}

/** Humidity-fact palette, keyed to how humidity is affecting the body right now. */
export const HUMIDITY_STYLE: Record<HumidityLevel, { accent: string; chipBg: string; chipInk: string }> = {
  DRY: { accent: "#d97706", chipBg: "#fef3c7", chipInk: "#92400e" },
  COMFORTABLE: { accent: "#059669", chipBg: "#d1fae5", chipInk: "#047857" },
  HUMID: { accent: "#ea580c", chipBg: "#ffedd5", chipInk: "#9a3412" },
  OPPRESSIVE: { accent: "#dc2626", chipBg: "#fee2e2", chipInk: "#991b1b" },
};

/**
 * "Humidity" card — humidity as its OWN fact, not just a hero number. Explains what the
 * current humidity means for the body's ability to cool itself (the thing that actually
 * makes heat dangerous), colour-coded from dry → oppressive. Shared by both layouts.
 */
export function HumidityCard({ fact, className = "" }: { fact: HumidityFact; className?: string }) {
  const s = HUMIDITY_STYLE[fact.level];
  return (
    <section className={`${DC_CARD} ${className}`}>
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5">
          <Droplet className="h-3.5 w-3.5 text-[#0ea5e9]" />
          <span className={DC_MONO_HEAD}>Humidity</span>
        </span>
        <span className="text-[15px] font-bold" style={{ color: s.accent }}>
          {fact.rhPct}%
        </span>
      </div>
      <div className="mt-2">
        <span
          className="rounded-full px-2 py-0.5 text-[11px] font-bold"
          style={{ background: s.chipBg, color: s.chipInk }}
        >
          {fact.label}
        </span>
      </div>
      <p className="mt-2 text-[13px] font-medium text-[#44403c]">{fact.title}</p>
      <p className="mt-1 text-[13px] leading-relaxed text-[#57534e]">{fact.detail}</p>
    </section>
  );
}

/** Air-quality palette, keyed to the US EPA AQI categories (green → maroon). */
export const AIR_STYLE: Record<AirQualityLevel, { accent: string; chipBg: string; chipInk: string }> = {
  GOOD: { accent: "#059669", chipBg: "#d1fae5", chipInk: "#047857" },
  MODERATE: { accent: "#ca8a04", chipBg: "#fef9c3", chipInk: "#854d0e" },
  SENSITIVE: { accent: "#d97706", chipBg: "#fef3c7", chipInk: "#92400e" },
  UNHEALTHY: { accent: "#ea580c", chipBg: "#ffedd5", chipInk: "#9a3412" },
  VERY_UNHEALTHY: { accent: "#dc2626", chipBg: "#fee2e2", chipInk: "#991b1b" },
  HAZARDOUS: { accent: "#9f1239", chipBg: "#fce7f3", chipInk: "#831843" },
};

/** UV palette, keyed to the WHO Global Solar UV Index categories (green → violet). */
export const UV_STYLE: Record<UvLevel, { accent: string; chipBg: string; chipInk: string }> = {
  LOW: { accent: "#059669", chipBg: "#d1fae5", chipInk: "#047857" },
  MODERATE: { accent: "#ca8a04", chipBg: "#fef9c3", chipInk: "#854d0e" },
  HIGH: { accent: "#ea580c", chipBg: "#ffedd5", chipInk: "#9a3412" },
  VERY_HIGH: { accent: "#dc2626", chipBg: "#fee2e2", chipInk: "#991b1b" },
  EXTREME: { accent: "#7c3aed", chipBg: "#ede9fe", chipInk: "#5b21b6" },
};

/**
 * "Outdoor air" card — air quality (US AQI) and UV (WHO index) as their own plain-language
 * facts, since a heat session is outdoor exertion (breathing harder, in the sun). Purely
 * ADVISORY: neither gates the heat plan. Each half renders only if its data was available.
 * Shared by both layouts.
 */
export function AirUvCard({
  air,
  uv,
  className = "",
}: {
  air: AirQualityFact | null;
  uv: UvFact | null;
  className?: string;
}) {
  if (!air && !uv) return null;
  return (
    <section className={`${DC_CARD} ${className}`}>
      <span className={DC_MONO_HEAD}>Outdoor air</span>
      <div className="mt-2.5 flex flex-col gap-2.5">
        {air && (
          <AirUvRow
            icon={<Haze className="h-3.5 w-3.5 text-[#0ea5e9]" />}
            heading="Air quality"
            label={air.label}
            value={`AQI ${air.usAqi}`}
            title={air.title}
            detail={air.detail}
            style={AIR_STYLE[air.level]}
          />
        )}
        {uv && (
          <AirUvRow
            icon={<Sun className="h-3.5 w-3.5 text-[#f59e0b]" />}
            heading="UV index"
            label={uv.label}
            value={`peaks ${uv.uvMax}`}
            title={uv.title}
            detail={uv.detail}
            style={UV_STYLE[uv.level]}
          />
        )}
      </div>
    </section>
  );
}

function AirUvRow({
  icon,
  heading,
  label,
  value,
  title,
  detail,
  style,
}: {
  icon: React.ReactNode;
  heading: string;
  label: string;
  value: string;
  title: string;
  detail: string;
  style: { accent: string; chipBg: string; chipInk: string };
}) {
  return (
    <div className="rounded-[14px] px-3 py-2.5" style={{ border: `1px solid ${style.chipBg}`, background: `${style.chipBg}55` }}>
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[13px] font-bold text-[#44403c]">
          {icon} {heading}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="rounded-full px-2 py-0.5 text-[11px] font-bold" style={{ background: style.chipBg, color: style.chipInk }}>
            {label}
          </span>
          <span className="text-[12px] font-bold tabular-nums" style={{ color: style.accent }}>{value}</span>
        </span>
      </div>
      <p className="mt-1 text-[13px] font-medium text-[#44403c]">{title}</p>
      <p className="mt-0.5 text-[12.5px] leading-[1.5] text-[#57534e]">{detail}</p>
    </div>
  );
}

/** Seasonal-context palette, keyed to how far today sits from the seasonal normal. */
export const SEASONAL_STYLE: Record<SeasonalBand, { accent: string; chipBg: string; chipInk: string }> = {
  COOLER: { accent: "#0284c7", chipBg: "#e0f2fe", chipInk: "#075985" },
  NEAR_NORMAL: { accent: "#059669", chipBg: "#d1fae5", chipInk: "#047857" },
  WARMER: { accent: "#ea580c", chipBg: "#ffedd5", chipInk: "#9a3412" },
  MUCH_WARMER: { accent: "#dc2626", chipBg: "#fee2e2", chipInk: "#991b1b" },
};

/**
 * "Seasonal context" card — how today's peak compares to what's NORMAL for this place and
 * time of year (from recent years' archive data). Unusual heat is the dangerous kind, so
 * this is the "why it matters" framing. Renders only when the normal was available.
 */
export function SeasonalCard({ ctx, units, className = "" }: { ctx: SeasonalContext; units: Units; className?: string }) {
  const s = SEASONAL_STYLE[ctx.band];
  const arrow = ctx.anomalyC > 0 ? "↑" : ctx.anomalyC < 0 ? "↓" : "→";
  return (
    <section className={`${DC_CARD} ${className}`}>
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5">
          <Activity className="h-3.5 w-3.5 text-[#0ea5e9]" />
          <span className={DC_MONO_HEAD}>vs. seasonal normal</span>
        </span>
        <span className="text-[13px] font-bold" style={{ color: s.accent }}>
          {arrow} {fmtTemp(ctx.todayPeakC, units)}
        </span>
      </div>
      <div className="mt-2">
        <span className="rounded-full px-2 py-0.5 text-[11px] font-bold" style={{ background: s.chipBg, color: s.chipInk }}>
          {ctx.label}
        </span>
      </div>
      <p className="mt-2 text-[13px] font-medium text-[#44403c]">{ctx.title}</p>
      <p className="mt-1 text-[13px] leading-relaxed text-[#57534e]">{ctx.detail}</p>
      <p className="mt-2 text-[12px] text-[#a8a29e]">
        Today peaks ~{fmtTemp(ctx.todayPeakC, units)} · usual for now ~{fmtTemp(ctx.normalPeakC, units)}
      </p>
    </section>
  );
}

/**
 * "Get ready" card — turns the plan into concrete prep: what to wear for the conditions and
 * a pre/during/after hydration schedule with an electrolyte call. Shown only when there's an
 * actual session to prep for (minutes > 0). Shared by both layouts.
 */
export function SessionPrepCard({
  clothing,
  hydration,
  className = "",
}: {
  clothing: ClothingGuidance;
  hydration: HydrationPlan;
  className?: string;
}) {
  return (
    <section className={`${DC_CARD} ${className}`}>
      <span className={DC_MONO_HEAD}>Get ready</span>

      <div className="mt-2.5">
        <div className="flex items-center gap-1.5 text-[13px] font-bold text-[#44403c]">
          <Shirt className="h-3.5 w-3.5 text-[#0ea5e9]" /> What to wear
        </div>
        <ul className="mt-1.5 list-disc pl-4 text-[12.5px] leading-[1.55] text-[#57534e]">
          {clothing.items.map((it, i) => (
            <li key={i}>{it}</li>
          ))}
        </ul>
      </div>

      <div className="mt-3 border-t border-[#f4ead9] pt-3">
        <div className="flex items-center gap-1.5 text-[13px] font-bold text-[#44403c]">
          <Droplet className="h-3.5 w-3.5 text-[#0ea5e9]" /> Hydration
        </div>
        <div className="mt-1.5 flex flex-col gap-1.5 text-[12.5px] leading-[1.5] text-[#57534e]">
          <div><span className="font-semibold text-[#44403c]">Before · </span>{hydration.pre}</div>
          <div><span className="font-semibold text-[#44403c]">During · </span>{hydration.during}</div>
          <div><span className="font-semibold text-[#44403c]">After · </span>{hydration.post}</div>
        </div>
        <div
          className="mt-2 rounded-[12px] px-2.5 py-2 text-[12.5px] leading-[1.5] text-[#57534e]"
          style={{ background: hydration.electrolytes ? "#fff7ed" : "#f5f5f4" }}
        >
          <span className="font-semibold" style={{ color: hydration.electrolytes ? "#9a3412" : "#57534e" }}>
            {hydration.electrolytes ? "Add electrolytes · " : "Plain water · "}
          </span>
          {hydration.electrolyteNote}
        </div>
      </div>
    </section>
  );
}

export function RecognitionList({ title, items, head }: { title: string; items: string[]; head: string }) {
  return (
    <div>
      <div className="text-[13px] font-bold" style={{ color: head }}>{title}</div>
      <ul className="mt-1.5 list-disc pl-4 text-[12.5px] leading-[1.55] text-[#57534e]">
        {items.map((it, i) => (
          <li key={i}>{it}</li>
        ))}
      </ul>
    </div>
  );
}

/**
 * "Coming from" strip — the home/origin city and its LIVE current temperature, with a
 * cooler/warmer-than-here comparison, so the adaptation gap reads at a glance. Falls
 * back to the typical baseline for a band-only origin. Shared by both layouts.
 */
export function OriginStrip({
  origin,
  hereTempC,
  units,
  className = "",
}: {
  origin: OriginInfo;
  hereTempC: number;
  units: Units;
  className?: string;
}) {
  const hasLive = origin.nowTempC != null;
  const delta = hasLive ? Math.round(hereTempC) - Math.round(origin.nowTempC as number) : 0;
  const cooler = delta > 0;
  const showFeels =
    origin.nowFeelsLikeC != null &&
    Math.round(origin.nowFeelsLikeC) !== Math.round(origin.nowTempC as number);
  return (
    <div
      className={`flex flex-wrap items-center gap-x-2.5 gap-y-1 rounded-[14px] border border-[#f4ead9] bg-white/70 px-3.5 py-2.5 text-[13.5px] ${className}`}
    >
      <span className="inline-flex items-center gap-1.5 text-[#78716c]">
        <Home className="h-4 w-4 text-orange-500" /> Coming from
      </span>
      <span className="font-bold text-stone-800">{origin.label}</span>
      <span className="text-stone-300">·</span>
      {hasLive ? (
        <>
          <span className="text-[#57534e]">
            now <b className="text-stone-900">{fmtTemp(origin.nowTempC as number, units)}</b>
            {showFeels && (
              <span className="text-stone-400"> (feels {fmtTemp(origin.nowFeelsLikeC as number, units)})</span>
            )}
          </span>
          {delta !== 0 && (
            <span
              className="rounded-full px-2 py-0.5 text-[11.5px] font-semibold"
              style={cooler ? { background: "#e0f2fe", color: "#075985" } : { background: "#ffedd5", color: "#9a3412" }}
            >
              {Math.abs(delta)}° {cooler ? "cooler" : "warmer"} than here now
            </span>
          )}
        </>
      ) : (
        <span className="text-[#57534e]">
          usually around <b className="text-stone-900">{fmtTemp(origin.baselineC, units)}</b> — what your body is used to
        </span>
      )}
    </div>
  );
}

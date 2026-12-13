"use client";

// Charts for the desktop Today dashboard. All of them read the same ProgramView the rest
// of the page uses; none of them feeds the plan or the safety overlay. Every chart has a
// hover/focus readout, and every value is also reachable without it (direct labels, the
// day-detail panel, or the aria-labels on the day buttons).

import { useId, useState } from "react";
import { fmtTemp } from "@/lib/units";
import { INTENSITY_LABEL } from "@/app/today/shared";
import { Droplet } from "@/app/icons";
import type { AdaptationPoint, ProgramDay } from "@/lib/client-program";
import type { StoredLog } from "@/lib/store";
import type { Units } from "@/lib/physiology/types";
import { CARD } from "@/app/today/desktop-ui";

const MONO = '"Space Mono", monospace';
const INK = "#1c1917";
const INK_2 = "#57534e";
const INK_3 = "#a8a29e";
const GRID = "#f0ebe4";

/** The calendar date of a program day (day 0 = the start date). */
export function programDate(startISO: string, programDay: number): Date {
  const s = new Date(startISO);
  return new Date(s.getFullYear(), s.getMonth(), s.getDate() + programDay);
}
const fmtMonthDay = (d: Date) => d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
const fmtLong = (d: Date) => d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
const fmtWeekday = (d: Date) => d.toLocaleDateString("en-US", { weekday: "short" });

// ─────────────────────────────────────────────────────────────────────────────
// Adaptation curve: real progress up to today, then the projection to the end.
// ─────────────────────────────────────────────────────────────────────────────

export function AdaptationChart({
  series,
  startISO,
  currentDay,
}: {
  series: AdaptationPoint[];
  startISO: string;
  currentDay: number;
}) {
  const gid = `ad-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const [active, setActive] = useState<number | null>(null);
  if (series.length === 0) return null;

  const W = 640, H = 292, pL = 42, pR = 18, pT = 30, pB = 30;
  const n = series.length;
  const d0 = series[0].programDay;
  const span = Math.max(1, series[n - 1].programDay - d0);
  const x = (d: number) => pL + ((d - d0) / span) * (W - pL - pR);
  const y = (p: number) => pT + (1 - p / 100) * (H - pT - pB);
  const base = y(0);

  const actual = series.filter((p) => !p.projected);
  const projected = series.filter((p) => p.projected);
  const today = actual[actual.length - 1] ?? series[0];
  const todayIdx = series.indexOf(today);
  const end = series[n - 1];

  const pathOf = (pts: AdaptationPoint[]) =>
    pts.map((p, i) => `${i ? "L" : "M"}${x(p.programDay).toFixed(1)},${y(p.pct).toFixed(1)}`).join(" ");
  const actualLine = pathOf(actual);
  const actualArea =
    actual.length > 1
      ? `${actualLine} L${x(today.programDay).toFixed(1)},${base} L${x(actual[0].programDay).toFixed(1)},${base} Z`
      : "";
  const projLine = projected.length ? pathOf([today, ...projected]) : "";

  // Date ticks: about 7 across, never crowding the "Today" tick.
  const every = Math.max(1, Math.ceil(n / 7));
  const tickIdx = series
    .map((_, i) => i)
    .filter((i) => i === todayIdx || (i % every === 0 && Math.abs(i - todayIdx) >= every * 0.6));

  const idxFromClientX = (el: Element, clientX: number) => {
    const r = el.getBoundingClientRect();
    const sx = ((clientX - r.left) / r.width) * W;
    const d = d0 + ((sx - pL) / (W - pL - pR)) * span;
    let best = 0;
    series.forEach((p, i) => {
      if (Math.abs(p.programDay - d) < Math.abs(series[best].programDay - d)) best = i;
    });
    return best;
  };

  const a = active != null ? series[active] : null;
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    const from = active ?? todayIdx;
    setActive(Math.max(0, Math.min(n - 1, from + (e.key === "ArrowRight" ? 1 : -1))));
  };

  return (
    <div
      className="relative rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-orange-300"
      tabIndex={0}
      role="group"
      aria-label={`Adaptation chart: ${today.pct}% adapted today${end.projected ? `, projected ${end.pct}% by ${fmtMonthDay(programDate(startISO, end.programDay))}` : ""}. Use the arrow keys to read each day.`}
      onKeyDown={onKey}
      onFocus={() => setActive((v) => v ?? todayIdx)}
      onBlur={() => setActive(null)}
    >
      <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" aria-hidden>
        <defs>
          <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#f97316" stopOpacity={0.28} />
            <stop offset="100%" stopColor="#f97316" stopOpacity={0} />
          </linearGradient>
        </defs>

        {[0, 25, 50, 75].map((v) => (
          <g key={v}>
            <line x1={pL} x2={W - pR} y1={y(v)} y2={y(v)} stroke={GRID} strokeWidth={1} />
            <text x={pL - 8} y={y(v) + 4} textAnchor="end" fontFamily={MONO} fontSize={11} fill={INK_3}>{`${v}%`}</text>
          </g>
        ))}
        {/* The goal line */}
        <line x1={pL} x2={W - pR} y1={y(100)} y2={y(100)} stroke="#059669" strokeWidth={1.25} strokeDasharray="4 4" opacity={0.7} />
        <text x={pL - 8} y={y(100) + 4} textAnchor="end" fontFamily={MONO} fontSize={11} fill={INK_3}>100%</text>
        <text x={pL + 4} y={y(100) - 7} fontFamily={MONO} fontSize={11} fontWeight={700} fill="#047857">Fully adapted</text>

        {/* Today's column */}
        <line x1={x(today.programDay)} x2={x(today.programDay)} y1={pT - 6} y2={base} stroke={INK} strokeWidth={1} opacity={0.18} />

        {actualArea && <path d={actualArea} fill={`url(#${gid})`} />}
        {projLine && (
          <path d={projLine} fill="none" stroke="#fb923c" strokeWidth={2} strokeDasharray="5 5" strokeLinecap="round" />
        )}
        {actual.length > 1 && (
          <path d={actualLine} fill="none" stroke="#ea580c" strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
        )}

        {/* Direct labels: today, and where the projection ends */}
        <circle cx={x(today.programDay)} cy={y(today.pct)} r={6} fill="#ea580c" stroke="#fff" strokeWidth={2.5} />
        <text
          x={Math.min(x(today.programDay), W - pR - 90)}
          y={Math.max(14, y(today.pct) - 13)}
          textAnchor={x(today.programDay) < pL + 40 ? "start" : "middle"}
          fontFamily={MONO}
          fontSize={12}
          fontWeight={700}
          fill={INK}
        >
          {`Today ${today.pct}%`}
        </text>
        {end.projected && (
          <>
            <circle cx={x(end.programDay)} cy={y(end.pct)} r={4} fill="#fff" stroke="#fb923c" strokeWidth={2} />
            {end.pct < 92 && (
              <text x={x(end.programDay)} y={y(end.pct) - 11} textAnchor="end" fontFamily={MONO} fontSize={11.5} fontWeight={700} fill={INK_2}>
                {`~${end.pct}% at the end`}
              </text>
            )}
          </>
        )}

        {/* Hover / keyboard readout marker */}
        {a && (
          <>
            <line x1={x(a.programDay)} x2={x(a.programDay)} y1={pT - 6} y2={base} stroke={INK} strokeWidth={1} opacity={0.35} />
            <circle cx={x(a.programDay)} cy={y(a.pct)} r={5.5} fill="#fff" stroke={a.projected ? "#fb923c" : "#ea580c"} strokeWidth={2.5} />
          </>
        )}

        {tickIdx.map((i) => {
          const p = series[i];
          const isToday = i === todayIdx;
          return (
            <text
              key={i}
              x={x(p.programDay)}
              y={H - 8}
              textAnchor={i === 0 ? "start" : i === n - 1 ? "end" : "middle"}
              fontFamily={MONO}
              fontSize={11}
              fontWeight={isToday ? 700 : 400}
              fill={isToday ? "#c2410c" : INK_3}
            >
              {isToday ? "Today" : fmtMonthDay(programDate(startISO, p.programDay))}
            </text>
          );
        })}

        <rect
          x={pL}
          y={pT - 6}
          width={W - pL - pR}
          height={base - pT + 6}
          fill="transparent"
          style={{ cursor: "crosshair" }}
          onPointerMove={(e) => setActive(idxFromClientX(e.currentTarget.ownerSVGElement ?? e.currentTarget, e.clientX))}
          onPointerLeave={() => setActive(null)}
        />
      </svg>

      {a && (
        <div
          className="pointer-events-none absolute top-0 z-10 -translate-x-1/2 whitespace-nowrap rounded-[10px] border border-[#eee3d4] bg-white px-2.5 py-1.5 text-[12px] shadow-[0_8px_20px_-10px_rgba(28,25,23,.35)]"
          style={{ left: `${Math.max(12, Math.min(88, (x(a.programDay) / W) * 100))}%` }}
        >
          <div className="font-semibold text-stone-900">
            {fmtLong(programDate(startISO, a.programDay))}
            {a.programDay === currentDay && <span className="text-[#c2410c]"> · today</span>}
          </div>
          <div className="text-[#57534e]">
            <b className="text-stone-900">{a.pct}%</b> adapted{a.projected ? " · projected" : ""}
          </div>
        </div>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// The program, one bar per day: minutes of heat, coloured by what happened.
// ─────────────────────────────────────────────────────────────────────────────

const OUTLOOK: Record<string, { dot: string; word: string }> = {
  GOOD: { dot: "#059669", word: "Good window" },
  TOUGH: { dot: "#d97706", word: "Go gentle" },
  SHELTER: { dot: "#dc2626", word: "Shelter day" },
};

function dayStatus(d: ProgramDay): { word: string; ink: string; bg: string } {
  if (d.state === "TODAY") return { word: "Today", ink: "#c2410c", bg: "#ffedd5" };
  if (d.state === "FUTURE") return { word: "Projected", ink: "#57534e", bg: "#f5f5f4" };
  if (d.completed) return { word: "Done", ink: "#047857", bg: "#d1fae5" };
  if (d.completed === false) return { word: "Skipped", ink: "#57534e", bg: "#e7e5e4" };
  return { word: "No check-in", ink: "#78716c", bg: "#f5f5f4" };
}

function daySummary(d: ProgramDay): string {
  if (d.minutes > 0) return `${d.minutes} min · ${INTENSITY_LABEL[d.intensity] ?? d.intensity}`;
  if (d.state === "PAST") return "No session recorded";
  if (d.keepRest) return "Rest day";
  if (d.safetyLevel === "HARD_STOP") return "Rest / shelter";
  return "No heat needed — too cool";
}

function barPath(x: number, w: number, top: number, base: number): string {
  const r = Math.min(4, w / 2, Math.max(0, base - top));
  return `M${x},${base} V${top + r} Q${x},${top} ${x + r},${top} H${x + w - r} Q${x + w},${top} ${x + w},${top + r} V${base} Z`;
}

export function ProgramChart({
  days,
  startISO,
  units,
  header,
  aside,
}: {
  days: ProgramDay[];
  startISO: string;
  units: Units;
  /** The chart card's heading row. */
  header?: React.ReactNode;
  /** A panel beside the chart (the 7-day forecast). */
  aside?: React.ReactNode;
}) {
  const todayIdx = days.findIndex((d) => d.state === "TODAY");
  const firstFuture = days.findIndex((d) => d.state === "FUTURE");
  // Open on tomorrow's preview (today's plan is already at the top of the page).
  const [selected, setSelected] = useState<number>(firstFuture >= 0 ? firstFuture : Math.max(0, todayIdx));
  const [hover, setHover] = useState<number | null>(null);
  if (days.length === 0) return null;

  const W = 640, H = 252, pL = 36, pR = 6, pT = 26, pB = 62;
  const n = days.length;
  const slot = (W - pL - pR) / n;
  const bw = Math.min(30, slot * 0.6);
  const cx = (i: number) => pL + slot * i + slot / 2;
  const base = H - pB;
  const maxMin = Math.max(30, ...days.map((d) => d.minutes));
  const step = maxMin <= 60 ? 15 : 30;
  const yMax = Math.ceil((maxMin * 1.08) / step) * step;
  const y = (m: number) => pT + (1 - m / yMax) * (base - pT);
  const gridVals: number[] = [];
  for (let v = 0; v <= yMax; v += step) gridVals.push(v);
  const keepStart = days.findIndex((d) => d.kind === "KEEP");

  const sel = days[selected] ?? days[0];
  const tip = hover != null ? days[hover] : null;

  return (
    <div>
      <div className="grid items-stretch gap-4 xl:grid-cols-12">
      <div className={`${CARD} p-6 ${aside ? "xl:col-span-8" : "xl:col-span-12"}`}>
      {header}
      <div className="relative mt-3">
        <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full">
          {gridVals.map((v) => (
            <g key={v}>
              <line x1={pL} x2={W - pR} y1={y(v)} y2={y(v)} stroke={v === 0 ? "#e7e0d6" : GRID} strokeWidth={1} />
              <text x={pL - 7} y={y(v) + 4} textAnchor="end" fontFamily={MONO} fontSize={11} fill={INK_3}>
                {v}
              </text>
            </g>
          ))}
          <text x={pL - 7} y={pT - 12} textAnchor="end" fontFamily={MONO} fontSize={10} fill={INK_3}>min</text>

          {days.map((d, i) => {
            const isSel = i === selected;
            const isHover = i === hover;
            const date = programDate(startISO, d.programDay);
            const left = cx(i) - bw / 2;
            const top = d.minutes > 0 ? Math.min(base - 3, y(d.minutes)) : base;
            const isToday = d.state === "TODAY";
            const isFuture = d.state === "FUTURE";
            const fill = isToday
              ? "#ea580c"
              : isFuture
                ? "#ffedd5"
                : d.completed
                  ? "#fb923c"
                  : "#e2ddd6";
            const st = dayStatus(d);
            const label = `${fmtLong(date)}${d.kind === "PROGRAM" ? `, day ${d.programDay + 1}` : ", keep-it"}: ${daySummary(d)}${
              d.feelsLikeC != null ? `, max feels ${fmtTemp(d.feelsLikeC, units)}` : ""
            }, ${st.word.toLowerCase()}${d.state !== "PAST" ? `, ${OUTLOOK[d.outlook].word.toLowerCase()}` : ""}`;
            return (
              <g
                key={d.programDay}
                role="button"
                tabIndex={0}
                aria-label={label}
                aria-pressed={isSel}
                className="cursor-pointer outline-none"
                onClick={() => setSelected(i)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setSelected(i);
                  }
                }}
                onMouseEnter={() => setHover(i)}
                onMouseLeave={() => setHover(null)}
                onFocus={() => setHover(i)}
                onBlur={() => setHover(null)}
              >
                <rect
                  x={pL + slot * i + 1}
                  y={pT - 18}
                  width={slot - 2}
                  height={H - pT + 14}
                  rx={9}
                  fill={isSel ? "#f3eee8" : isHover ? "#f9f6f2" : "transparent"}
                />
                {d.minutes > 0 ? (
                  <path
                    d={barPath(left, bw, top, base)}
                    fill={fill}
                    stroke={isFuture ? "#fb923c" : "none"}
                    strokeWidth={isFuture ? 1.5 : 0}
                    strokeDasharray={isFuture ? "3 3" : undefined}
                  />
                ) : (
                  <circle
                    cx={cx(i)}
                    cy={base - 7}
                    r={4.5}
                    fill={d.safetyLevel === "HARD_STOP" && d.state !== "PAST" ? "#fee2e2" : "#f5f5f4"}
                    stroke={d.safetyLevel === "HARD_STOP" && d.state !== "PAST" ? "#dc2626" : "#a8a29e"}
                    strokeWidth={1.5}
                  />
                )}
                {(isToday || isSel) && d.minutes > 0 && (
                  <text x={cx(i)} y={top - 7} textAnchor="middle" fontFamily={MONO} fontSize={11.5} fontWeight={700} fill={INK}>
                    {d.minutes}
                  </text>
                )}
                <text
                  x={cx(i)}
                  y={base + 17}
                  textAnchor="middle"
                  fontFamily={MONO}
                  fontSize={11}
                  fontWeight={isToday || isSel ? 700 : 400}
                  fill={isToday ? "#c2410c" : isSel ? INK : "#78716c"}
                >
                  {isToday && slot >= 44 ? "Today" : fmtWeekday(date)}
                </text>
                <text x={cx(i)} y={base + 32} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={INK_3}>
                  {date.getDate()}
                </text>
                {d.state === "PAST" ? (
                  d.completed ? (
                    <path
                      d={`M${cx(i) - 4},${base + 45} l3,3 l5,-6`}
                      fill="none"
                      stroke="#059669"
                      strokeWidth={2}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  ) : d.completed === false ? (
                    <line x1={cx(i) - 4} x2={cx(i) + 4} y1={base + 44} y2={base + 44} stroke="#a8a29e" strokeWidth={2} strokeLinecap="round" />
                  ) : null
                ) : (
                  <circle cx={cx(i)} cy={base + 44} r={4} fill={OUTLOOK[d.outlook].dot} />
                )}
              </g>
            );
          })}
          {/* drawn last, so a selected column never covers it */}
          {keepStart > 0 && (
            <g>
              <line x1={pL + slot * keepStart} x2={pL + slot * keepStart} y1={pT - 14} y2={H - 8} stroke="#d6d3d1" strokeWidth={1} strokeDasharray="3 4" />
              <text x={pL + slot * keepStart + 6} y={pT - 12} fontFamily={MONO} fontSize={10.5} fontWeight={700} fill="#047857">
                keep-it →
              </text>
            </g>
          )}

        </svg>

        {tip && (
          <div
            className="pointer-events-none absolute top-0 z-10 -translate-x-1/2 whitespace-nowrap rounded-[10px] border border-[#eee3d4] bg-white px-2.5 py-1.5 text-[12px] shadow-[0_8px_20px_-10px_rgba(28,25,23,.35)]"
            style={{ left: `${Math.max(10, Math.min(90, (cx(hover!) / W) * 100))}%` }}
          >
            <div className="font-semibold text-stone-900">
              {fmtLong(programDate(startISO, tip.programDay))}
              <span className="font-normal text-[#a8a29e]">{tip.kind === "PROGRAM" ? ` · Day ${tip.programDay + 1}` : " · keep-it"}</span>
            </div>
            <div className="text-[#57534e]">
              {daySummary(tip)}
              {tip.feelsLikeC != null && <> · max feels {fmtTemp(tip.feelsLikeC, units)}</>}
            </div>
            <div className="text-[#78716c]">
              {dayStatus(tip).word}
              {tip.state !== "PAST" && <> · {OUTLOOK[tip.outlook].word}</>}
              {tip.feltOverall ? <> · felt {tip.feltOverall}/5</> : null}
            </div>
          </div>
        )}
      </div>

      {/* Legend */}
      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11.5px] text-[#78716c]">
        <LegendSwatch fill="#fb923c" label="Done" />
        <LegendSwatch fill="#ea580c" label="Today" />
        <LegendSwatch fill="#ffedd5" stroke="#fb923c" dashed label="Projected" />
        <LegendSwatch fill="#e2ddd6" label="Skipped / no check-in" />
        <span className="h-3 w-px bg-[#eadfce]" />
        {Object.values(OUTLOOK).map((o) => (
          <span key={o.word} className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full" style={{ background: o.dot }} />
            {o.word}
          </span>
        ))}
      </div>
      </div>
      {aside && <div className="xl:col-span-4 [&>section]:h-full">{aside}</div>}
      </div>

      <DayDetail d={sel} startISO={startISO} units={units} />
    </div>
  );
}

function LegendSwatch({ fill, stroke, dashed, label }: { fill: string; stroke?: string; dashed?: boolean; label: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span
        className="h-3 w-2.5 rounded-t-[3px]"
        style={{ background: fill, border: stroke ? `1.5px ${dashed ? "dashed" : "solid"} ${stroke}` : undefined }}
      />
      {label}
    </span>
  );
}

const FELT = ["", "😣", "😕", "😐", "🙂", "😄"];

function DayDetail({ d, startISO, units }: { d: ProgramDay; startISO: string; units: Units }) {
  const st = dayStatus(d);
  const date = programDate(startISO, d.programDay);
  return (
    <div className={`${CARD} mt-4 p-6`} aria-live="polite">
      <div className="mb-2 font-mono text-[10px] font-bold uppercase tracking-[.14em] text-[#a8a29e]">
        {d.state === "PAST" ? "That day" : d.state === "TODAY" ? "Today" : "Preview of a coming day"} · pick another bar above
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[15px] font-bold text-stone-900">{fmtLong(date)}</span>
          <span className="text-[13px] text-[#a8a29e]">{d.kind === "PROGRAM" ? `Day ${d.programDay + 1}` : "Keep-it"}</span>
          <span className="rounded-full px-2 py-0.5 text-[11px] font-bold" style={{ background: st.bg, color: st.ink }}>
            {st.word}
          </span>
          {d.beyondForecast && <span className="text-[12px] text-[#a8a29e]">· typical weather (beyond the forecast)</span>}
        </div>
        <div className="flex items-center gap-3 text-[12.5px] text-[#57534e]">
          {d.state !== "PAST" && (
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full" style={{ background: OUTLOOK[d.outlook].dot }} />
              {OUTLOOK[d.outlook].word}
            </span>
          )}
          {d.feelsLikeC != null && (
            <span>
              max feels <b className="text-stone-900">{fmtTemp(d.feelsLikeC, units)}</b>
            </span>
          )}
        </div>
      </div>

      <div className="mt-1.5 text-[14px] font-semibold text-[#44403c]">
        {daySummary(d)}
        {d.goodWindows.length > 0 && d.minutes > 0 && (
          <span className="font-normal text-[#78716c]">
            {" · "}
            {d.goodWindows.map((w) => `${w.period} ${w.timeRange}${w.isEstimate ? " (est.)" : ""}`).join(" or ")}
          </span>
        )}
      </div>

      {d.state === "TODAY" ? (
        <p className="mt-2 text-[13px] text-[#78716c]">
          This is today — the full plan is at the top of the page.{" "}
          <a href="#today" className="font-semibold text-[#c2410c] underline-offset-2 hover:underline">
            Back to today&apos;s plan ↑
          </a>
        </p>
      ) : d.detail ? (
        <>
          {d.state === "FUTURE" && (
            <p className="mt-1 text-[12px] text-[#a8a29e]">Preliminary — this day will change with your progress and the live weather.</p>
          )}
          <ol className="mt-3 grid list-none gap-x-6 gap-y-2 p-0 xl:grid-cols-2">
            {d.detail.steps.map((s, i) => (
              <li key={i} className="flex gap-2.5 text-[13px] leading-[1.5] text-[#44403c]">
                <span className="mt-px flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#ffedd5] text-[11px] font-bold text-[#c2410c]">
                  {i + 1}
                </span>
                <span>{s}</span>
              </li>
            ))}
          </ol>
          <div className="mt-3 flex items-start gap-2 text-[12.5px] leading-[1.5] text-[#1e40af]">
            <Droplet className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#3b82f6]" />
            <span>{d.detail.hydration}</span>
          </div>
          {d.detail.cautions.length > 0 && (
            <ul className="mt-2 space-y-1 text-[12.5px] leading-[1.5] text-[#92400e]">
              {d.detail.cautions.map((c, i) => (
                <li key={i} className="flex gap-2">
                  <span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-current opacity-60" />
                  <span>{c}</span>
                </li>
              ))}
            </ul>
          )}
        </>
      ) : (
        <p className="mt-2 text-[13px] text-[#57534e]">
          {d.minutes > 0 ? `The plan was ${d.minutes} min, ${INTENSITY_LABEL[d.intensity] ?? d.intensity}. ` : ""}
          {d.completed === false ? "You skipped this day." : d.completed ? "You completed it." : "No check-in for this day."}
          {d.feltOverall ? ` You felt ${FELT[d.feltOverall]} (${d.feltOverall}/5).` : ""}
        </p>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Body markers from the check-ins, one small chart each (1–5 scale).
// ─────────────────────────────────────────────────────────────────────────────

const MARKERS = [
  { key: "overallFeeling" as const, label: "Overall feeling", goodUp: true },
  { key: "sweatResponse" as const, label: "Sweat onset", goodUp: true },
  { key: "perceivedExertion" as const, label: "Perceived effort", goodUp: false },
  { key: "sleepQuality" as const, label: "Sleep quality", goodUp: true },
  { key: "thirst" as const, label: "Thirst", goodUp: false },
];

function Spark({ values, color }: { values: number[]; color: string }) {
  const gid = `sp-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const W = 180, H = 56, px = 4, py = 6, n = values.length;
  const x = (i: number) => (n === 1 ? W / 2 : px + (i / (n - 1)) * (W - 2 * px));
  const y = (v: number) => py + (1 - (v - 1) / 4) * (H - 2 * py);
  const pts = values.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`);
  const line = "M" + pts.join(" L");
  const area = `M${x(0).toFixed(1)},${H - py} L${pts.join(" L")} L${x(n - 1).toFixed(1)},${H - py} Z`;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="mt-2 block h-auto w-full" aria-hidden>
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity={0.2} />
          <stop offset="100%" stopColor={color} stopOpacity={0} />
        </linearGradient>
      </defs>
      {[1, 3, 5].map((v) => (
        <line key={v} x1={0} x2={W} y1={y(v)} y2={y(v)} stroke={GRID} strokeWidth={1} />
      ))}
      <path d={area} fill={`url(#${gid})`} />
      <path d={line} fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={x(n - 1)} cy={y(values[n - 1])} r={3.5} fill={color} stroke="#fff" strokeWidth={1.5} />
    </svg>
  );
}

export function MarkerTrends({ logs }: { logs: Record<number, StoredLog> }) {
  const days = Object.keys(logs)
    .map(Number)
    .sort((a, b) => a - b);
  if (days.length < 2) {
    return (
      <div className="flex items-center justify-center rounded-2xl border border-dashed border-[#eadfce] bg-[#fffcf8] p-6 text-[13px] text-[#a8a29e]">
        Your body&apos;s trends appear here after 2 or more check-ins.
      </div>
    );
  }
  const rows = days.map((d) => logs[d]);
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-5">
      {MARKERS.map((m) => {
        const values = rows.map((l) => l[m.key]);
        const delta = values[values.length - 1] - values[0];
        const flat = delta === 0;
        const improving = m.goodUp ? delta > 0 : delta < 0;
        const color = flat ? "#a8a29e" : improving ? "#059669" : "#d97706";
        const word = flat ? "Steady →" : improving ? "Improving ↑" : "Watch ↓";
        return (
          <div key={m.key} className="rounded-2xl border border-[#f1e6d8] bg-[#fffcf8] px-3.5 py-3">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-[13px] font-semibold text-[#44403c]">{m.label}</span>
              <span className="text-[13px] font-bold text-stone-900">
                {values[values.length - 1]}
                <span className="text-[11px] font-medium text-[#a8a29e]">/5</span>
              </span>
            </div>
            <div className="mt-0.5 text-[11.5px] font-bold" style={{ color }}>
              {word}
            </div>
            <Spark values={values} color={color} />
          </div>
        );
      })}
    </div>
  );
}

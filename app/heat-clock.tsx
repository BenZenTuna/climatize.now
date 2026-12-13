"use client";

import { useId, useRef, useState } from "react";
import { DC_CARD, DC_MONO_HEAD } from "@/app/dc-styles";
import { SkyShapes } from "@/app/sky-icon";
import type { HeatCurve } from "@/lib/client-program";
import type { SafetyLevel, Units } from "@/lib/physiology/types";
import type { SkyKind } from "@/lib/weather/open-meteo";

// Per-level colour + short word for the scrubber readout / dot (matches the chart's
// 32°/39° threshold colours and the app's NORMAL/CAUTION/HARD_STOP verdicts).
const LVL: Record<SafetyLevel, { c: string; w: string }> = {
  NORMAL: { c: "#059669", w: "OK" },
  CAUTION: { c: "#d97706", w: "Caution" },
  HARD_STOP: { c: "#dc2626", w: "Danger" },
};

/**
 * The heat curve: today's hour-by-hour feels-like as an area+line chart. A light
 * left axis of temperature gridlines makes any point on the curve readable; the
 * shaded green bands are the cool stretches (incl. cool overnight hours), dashed
 * lines mark the caution (32°) and danger (39°) heat thresholds, and "NOW" is pinned
 * to the current hour. Touch-drag (mobile) or hover (desktop) anywhere on the plot to
 * scrub: a dot snaps to the nearest hour and the readout shows that hour's feels-like
 * and safety verdict.
 */
export function HeatClock({
  curve,
  units,
  statsRow,
  bare = false,
}: {
  curve: HeatCurve;
  units: Units;
  statsRow?: React.ReactNode;
  /** No card chrome of its own (the desktop answer panel holds it). */
  bare?: boolean;
}) {
  const { feelsC: feels, levels, windows, nowHour, sky } = curve;
  const toDisp = (c: number) => Math.round(units === "F" ? (c * 9) / 5 + 32 : c);
  const fromDisp = (d: number) => (units === "F" ? ((d - 32) * 5) / 9 : d);
  const deg = (c: number) => `${toDisp(c)}°`;
  // Unique gradient ids per instance: HeatClock renders in both the mobile and desktop
  // layouts (both always in the DOM), so hardcoded ids collide — the visible chart could
  // bind to the other, display:none, instance's gradient and then paint nothing.
  const gid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const areaId = `hcArea-${gid}`;
  const lineId = `hcLine-${gid}`;

  const svgRef = useRef<SVGSVGElement>(null);
  // The hour the user is scrubbing (null = not interacting → the readout shows NOW).
  const [active, setActive] = useState<number | null>(null);

  // A narrower viewBox than the plot's pixel width means each SVG unit renders as more
  // on-screen pixels, so the labels come out legibly large on a phone (the chart scales
  // to 100% width either way). pB leaves room for the hour labels + a row of sky icons.
  const W = 520, H = 250, pL = 34, pR = 16, pT = 26, pB = 56;
  const n = feels.length, base = H - pB;

  // Vertical scale: fit the data with headroom, but always keep the 32/39 lines in view.
  const dataLo = Math.min(...feels), dataHi = Math.max(...feels);
  const lo = Math.min(20, dataLo - 2);
  const hi = Math.max(41, dataHi + 3);
  const bx = (i: number) => pL + (i / (n - 1)) * (W - pL - pR);
  const by = (v: number) => pT + (1 - (v - lo) / (hi - lo)) * (H - pT - pB);
  const hourLabel = (hh: number) => {
    if (hh === 0) return "12am";
    if (hh === 12) return "12pm";
    return `${hh % 12}${hh < 12 ? "am" : "pm"}`;
  };

  const pts = feels.map((v, i) => `${bx(i).toFixed(1)},${by(v).toFixed(1)}`);
  const line = "M" + pts.join(" L");
  const area = `M${bx(0).toFixed(1)},${base} L${pts.join(" L")} L${bx(n - 1).toFixed(1)},${base} Z`;
  const now = Math.max(0, Math.min(n - 1, nowHour));
  const nx = bx(now), ny = by(feels[now]);

  // The day's peak, called out on the curve (the key "how hot does it get" number).
  const peakIdx = feels.reduce((m, v, i) => (v > feels[m] ? i : m), 0);
  const px = bx(peakIdx), py = by(feels[peakIdx]);

  // Left temperature axis: gridlines at round display-unit values across the range.
  const loD = toDisp(lo), hiD = toDisp(hi);
  // 5°C / 10°F between labelled lines, doubled on a cold day's tall range so they don't crowd.
  const step = units === "F" ? (hiD - loD > 60 ? 20 : 10) : hiD - loD > 30 ? 10 : 5;
  const axisTicks: number[] = [];
  for (let d = Math.ceil(loD / step) * step; d <= hiD; d += step) axisTicks.push(d);

  const refs: [number, string, string][] = [
    [32, "#d97706", "Caution"],
    [39, "#dc2626", "Danger"],
  ];
  // Time axis every 3 hours (12am, 3am, … 9pm), so a point on the curve can be traced
  // down to its hour at a glance.
  const ticks = [0, 3, 6, 9, 12, 15, 18, 21];

  // --- Scrub interaction: map a pointer's clientX to the nearest hour index ---
  const idxFromClientX = (clientX: number): number | null => {
    const svg = svgRef.current;
    if (!svg) return null;
    const rect = svg.getBoundingClientRect();
    if (rect.width === 0) return null;
    const svgX = ((clientX - rect.left) / rect.width) * W; // viewBox scales to 100% width
    const i = Math.round(((svgX - pL) / (W - pL - pR)) * (n - 1));
    return Math.max(0, Math.min(n - 1, i));
  };
  const onMove = (e: React.PointerEvent) => {
    const i = idxFromClientX(e.clientX);
    if (i != null) setActive(i);
  };
  const onDown = (e: React.PointerEvent) => {
    (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
    const i = idxFromClientX(e.clientX);
    if (i != null) setActive(i);
  };
  // Touch: clear on release (revert to NOW). Mouse: keep until the pointer leaves, so a
  // click doesn't blank the readout — hovering drives it.
  const onUp = (e: React.PointerEvent) => {
    if (e.pointerType !== "mouse") setActive(null);
  };
  const onLeave = () => setActive(null);

  const scrub = active != null;
  const di = scrub ? active : now; // the index the readout describes
  const readoutX = Math.max(pL, Math.min(bx(di) - 30, W - pR - 168));
  const readout = scrub
    ? `${hourLabel(active)} · ${deg(feels[active])} · ${LVL[levels[active]].w}`
    : `NOW ${hourLabel(now)} · ${deg(feels[now])}`;
  const readoutColor = scrub ? LVL[levels[active]].c : "#1c1917";
  // A threshold label near the top can sit under the readout (late in the day, the readout
  // is at the right edge too): then that label moves to the left edge.
  const readoutRight = readoutX + readout.length * 9.2;
  const refLabelLeft = (v: number, text: string) => {
    const y = by(v);
    const right = W - pR - 2;
    const left = right - text.length * 8;
    return y < pT + 14 && left < readoutRight && right > readoutX;
  };

  return (
    <section className={bare ? "" : DC_CARD}>
      <div className={`flex justify-between gap-3 ${statsRow ? "flex-wrap items-center" : "items-baseline"}`}>
        <span className={`${DC_MONO_HEAD} whitespace-nowrap`}>Today&apos;s heat · hourly</span>
        {statsRow ?? <span className="whitespace-nowrap font-mono text-[11px] text-[#a8a29e]">feels-like</span>}
      </div>

      <div className="mt-3">
        <svg ref={svgRef} viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", height: "auto", display: "block", touchAction: "pan-y" }}>
          <defs>
            <linearGradient id={areaId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#f97316" stopOpacity={0.42} />
              <stop offset="55%" stopColor="#fb923c" stopOpacity={0.14} />
              <stop offset="100%" stopColor="#fb923c" stopOpacity={0} />
            </linearGradient>
            <linearGradient id={lineId} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#f59e0b" />
              <stop offset="55%" stopColor="#f97316" />
              <stop offset="100%" stopColor="#ea580c" />
            </linearGradient>
          </defs>

          {/* Left temperature axis — read the feels-like at any height */}
          {axisTicks.map((d) => {
            const y = by(fromDisp(d));
            return (
              <g key={`y${d}`}>
                <line x1={pL} x2={W - pR} y1={y} y2={y} stroke="#e7e5e4" strokeWidth={1} />
                <text x={pL - 5} y={y + 4} textAnchor="end" fontFamily='"Space Mono", monospace' fontSize={13} fill="#a8a29e">
                  {`${d}°`}
                </text>
              </g>
            );
          })}

          {ticks.map((hh) => (
            <line key={`g${hh}`} x1={bx(hh)} x2={bx(hh)} y1={pT} y2={base} stroke="#d6d3d1" strokeWidth={1} opacity={0.35} />
          ))}
          {windows.map((w, i) => (
            <rect key={`w${i}`} x={bx(w[0])} y={pT} width={bx(w[1]) - bx(w[0])} height={base - pT} fill="#059669" opacity={0.12} rx={5} />
          ))}
          {refs.map(([v, c, label], i) => {
            const text = `${label} ${deg(v)}`;
            const onLeft = refLabelLeft(v, text);
            return (
              <g key={`r${i}`}>
                <line x1={pL} x2={W - pR} y1={by(v)} y2={by(v)} stroke={c} strokeWidth={1.5} strokeDasharray="2 5" opacity={0.65} />
                <text
                  x={onLeft ? pL + 4 : W - pR - 2}
                  y={by(v) - 5}
                  textAnchor={onLeft ? "start" : "end"}
                  fontFamily='"Space Mono", monospace'
                  fontSize={13}
                  fontWeight={700}
                  fill={c}
                >
                  {text}
                </text>
              </g>
            );
          })}

          <path d={area} fill={`url(#${areaId})`} />
          <path d={line} fill="none" stroke={`url(#${lineId})`} strokeWidth={3.5} strokeLinejoin="round" strokeLinecap="round" />

          {windows.map((w, i) => (
            <line key={`wt${i}`} x1={bx(w[0])} x2={bx(w[1])} y1={pT + 2} y2={pT + 2} stroke="#059669" strokeWidth={3.5} strokeLinecap="round" />
          ))}

          {/* Day's peak callout (hidden while scrubbing to keep the readout clear) */}
          {!scrub && peakIdx !== now && (
            <>
              <circle cx={px} cy={py} r={3.5} fill="#ea580c" />
              <text
                x={Math.max(pL + 2, Math.min(px, W - pR - 44))}
                y={py - 8}
                fontFamily='"Space Mono", monospace'
                fontSize={13}
                fontWeight={700}
                fill="#c2410c"
              >
                {`peak ${deg(feels[peakIdx])}`}
              </text>
            </>
          )}

          {/* NOW marker (always shown) */}
          <line x1={nx} x2={nx} y1={pT} y2={base} stroke="#1c1917" strokeWidth={1.5} strokeDasharray="4 4" opacity={0.45} />
          <circle cx={nx} cy={ny} r={7} fill="#ea580c" stroke="#fff" strokeWidth={3} />

          {/* Scrubber marker: guide line + a ring dot coloured by the hour's verdict */}
          {scrub && (
            <>
              <line x1={bx(active)} x2={bx(active)} y1={pT} y2={base} stroke="#1c1917" strokeWidth={1.5} opacity={0.35} />
              <circle cx={bx(active)} cy={by(feels[active])} r={6.5} fill="#fff" stroke={LVL[levels[active]].c} strokeWidth={3.5} />
            </>
          )}

          {/* Readout — NOW by default, the scrubbed hour while interacting */}
          <text
            x={readoutX}
            y={pT - 8}
            fontFamily='"Space Mono", monospace'
            fontSize={15}
            fontWeight={700}
            fill={readoutColor}
          >
            {readout}
          </text>

          {ticks.map((hh) => (
            <g key={`x${hh}`}>
              <line x1={bx(hh)} x2={bx(hh)} y1={base} y2={base + 4} stroke="#a8a29e" strokeWidth={1} opacity={0.55} />
              <text
                x={bx(hh)}
                y={base + 17}
                textAnchor={hh === 0 ? "start" : "middle"}
                fontFamily='"Space Mono", monospace'
                fontSize={14}
                fill="#78716c"
              >
                {hourLabel(hh)}
              </text>
              <SkyGlyph kind={sky[hh]} cx={bx(hh)} cy={base + 37} />
            </g>
          ))}

          {/* Transparent interaction overlay over the plot: touch-drag or hover to scrub.
              touchAction:none here lets a horizontal drag scrub without scrolling the page,
              while the svg itself keeps pan-y so a vertical swipe still scrolls normally. */}
          <rect
            x={pL}
            y={pT}
            width={W - pL - pR}
            height={base - pT}
            fill="transparent"
            pointerEvents="all"
            style={{ cursor: "crosshair", touchAction: "none" }}
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={onUp}
            onPointerLeave={onLeave}
          />
        </svg>
      </div>

      <div className="mt-3 flex flex-wrap gap-x-3.5 gap-y-1.5 text-[12px] text-[#78716c]">
        <span className="flex items-center gap-1.5">
          <span className="h-[10px] w-[15px] rounded-[3px] border-t-2 border-[#059669] bg-[#05966922]" /> Cool window
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-[15px] border-t-2 border-dashed border-[#d97706]" /> Caution
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-[15px] border-t-2 border-dashed border-[#dc2626]" /> Danger
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-[10px] w-[10px] rounded-full border-2 border-white bg-[#ea580c] shadow-[0_0_0_1px_#ea580c]" /> Now
        </span>
      </div>
      <p className="mt-2.5 text-[12.5px] leading-[1.5] text-[#78716c]">
        Drag across the chart (or hover) to read any hour. The shaded band is your cool window — effort belongs there, not at the midday peak.
      </p>
    </section>
  );
}

/** The forecast sky icon, positioned at (cx, cy) inside the chart's SVG (enlarged for legibility). */
function SkyGlyph({ kind, cx, cy }: { kind: SkyKind; cx: number; cy: number }) {
  return (
    <g transform={`translate(${cx} ${cy}) scale(1.35)`}>
      <SkyShapes kind={kind} />
    </g>
  );
}

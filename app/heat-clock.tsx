"use client";

import { useId } from "react";
import { DC_CARD, DC_MONO_HEAD } from "@/app/dc-styles";
import { SkyShapes } from "@/app/sky-icon";
import type { HeatCurve } from "@/lib/client-program";
import type { Units } from "@/lib/physiology/types";
import type { SkyKind } from "@/lib/weather/open-meteo";

/**
 * The heat curve: today's hour-by-hour feels-like as an area+line chart. A light
 * left axis of temperature gridlines makes any point on the curve readable at a
 * glance; the shaded green bands are the cool stretches (now including cool
 * overnight hours), dashed lines mark the caution (32°) and danger (39°) heat
 * thresholds, the day's peak is called out, and "NOW" is pinned to the current
 * hour — so the timing message (be active when it's cool, not at the peak) is visual.
 */
export function HeatClock({ curve, units, statsRow }: { curve: HeatCurve; units: Units; statsRow?: React.ReactNode }) {
  const { feelsC: feels, windows, nowHour, sky } = curve;
  const toDisp = (c: number) => Math.round(units === "F" ? (c * 9) / 5 + 32 : c);
  const fromDisp = (d: number) => (units === "F" ? ((d - 32) * 5) / 9 : d);
  const deg = (c: number) => `${toDisp(c)}°`;
  // Unique gradient ids per instance: HeatClock renders in both the mobile and desktop
  // layouts (both always in the DOM), so hardcoded ids collide — the visible chart could
  // bind to the other, display:none, instance's gradient and then paint nothing.
  const gid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const areaId = `hcArea-${gid}`;
  const lineId = `hcLine-${gid}`;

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
  const step = units === "F" ? 10 : 5; // 5°C or 10°F between labelled lines
  const loD = toDisp(lo), hiD = toDisp(hi);
  const axisTicks: number[] = [];
  for (let d = Math.ceil(loD / step) * step; d <= hiD; d += step) axisTicks.push(d);

  const refs: [number, string, string][] = [
    [32, "#d97706", "Caution"],
    [39, "#dc2626", "Danger"],
  ];
  // Time axis every 3 hours (12am, 3am, … 9pm), so a point on the curve can be traced
  // down to its hour at a glance.
  const ticks = [0, 3, 6, 9, 12, 15, 18, 21];

  return (
    <section className={DC_CARD}>
      <div className={`flex justify-between gap-3 ${statsRow ? "flex-wrap items-center" : "items-baseline"}`}>
        <span className={`${DC_MONO_HEAD} whitespace-nowrap`}>Today&apos;s heat · hourly</span>
        {statsRow ?? <span className="whitespace-nowrap font-mono text-[11px] text-[#a8a29e]">feels-like</span>}
      </div>

      <div className="mt-3">
        <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", height: "auto", display: "block" }}>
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
          {refs.map(([v, c, label], i) => (
            <g key={`r${i}`}>
              <line x1={pL} x2={W - pR} y1={by(v)} y2={by(v)} stroke={c} strokeWidth={1.5} strokeDasharray="2 5" opacity={0.65} />
              <text x={W - pR - 2} y={by(v) - 5} textAnchor="end" fontFamily='"Space Mono", monospace' fontSize={13} fontWeight={700} fill={c}>
                {`${label} ${deg(v)}`}
              </text>
            </g>
          ))}

          <path d={area} fill={`url(#${areaId})`} />
          <path d={line} fill="none" stroke={`url(#${lineId})`} strokeWidth={3.5} strokeLinejoin="round" strokeLinecap="round" />

          {windows.map((w, i) => (
            <line key={`wt${i}`} x1={bx(w[0])} x2={bx(w[1])} y1={pT + 2} y2={pT + 2} stroke="#059669" strokeWidth={3.5} strokeLinecap="round" />
          ))}

          {/* Day's peak callout */}
          {peakIdx !== now && (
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

          <line x1={nx} x2={nx} y1={pT} y2={base} stroke="#1c1917" strokeWidth={1.5} strokeDasharray="4 4" opacity={0.45} />
          <circle cx={nx} cy={ny} r={7} fill="#ea580c" stroke="#fff" strokeWidth={3} />
          <text
            x={Math.max(pL, Math.min(nx - 30, W - pR - 96))}
            y={pT - 8}
            fontFamily='"Space Mono", monospace'
            fontSize={15}
            fontWeight={700}
            fill="#1c1917"
          >
            {`NOW ${hourLabel(now)} · ${deg(feels[now])}`}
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
        The shaded band is your cool window — effort belongs there, not at the midday peak.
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

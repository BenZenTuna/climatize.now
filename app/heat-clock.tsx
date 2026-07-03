"use client";

import { useId } from "react";
import { DC_CARD, DC_MONO_HEAD } from "@/app/dc-styles";
import type { HeatCurve } from "@/lib/client-program";
import type { Units } from "@/lib/physiology/types";
import type { SkyKind } from "@/lib/weather/open-meteo";

/**
 * The heat curve: today's hour-by-hour feels-like as an area+line chart. The shaded
 * green bands are the recommended cool windows, dashed lines mark the caution (32°)
 * and danger (39°) thresholds, and "NOW" is pinned to the current hour — so the
 * timing message (be active in the cool window, not the midday peak) is visual.
 * Ported from the Today Dashboard design.
 */
export function HeatClock({ curve, units, statsRow }: { curve: HeatCurve; units: Units; statsRow?: React.ReactNode }) {
  const { feelsC: feels, windows, nowHour, sky } = curve;
  const deg = (c: number) => `${Math.round(units === "F" ? (c * 9) / 5 + 32 : c)}°`;
  // Unique gradient ids per instance: HeatClock renders in both the mobile and desktop
  // layouts (both always in the DOM), so hardcoded ids collide — the visible chart could
  // bind to the other, display:none, instance's gradient and then paint nothing.
  const gid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const areaId = `hcArea-${gid}`;
  const lineId = `hcLine-${gid}`;

  // Extra bottom padding (vs. the plot) leaves room for a row of forecast sky icons
  // just under the time labels; the plot geometry (pT→base) is unchanged.
  const W = 680, H = 272, pL = 12, pR = 12, pT = 20, pB = 52;
  const n = feels.length, lo = 20, hi = 43, base = H - pB;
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
  const refs: [number, string][] = [[32, "#d97706"], [39, "#dc2626"]];
  // Time axis every 3 hours (12am, 3am, … 9pm), with gridlines + ticks, so a point on
  // the curve can be traced down to its hour at a glance.
  const ticks = [0, 3, 6, 9, 12, 15, 18, 21];

  return (
    <section className={DC_CARD}>
      <div className={`flex justify-between gap-3 ${statsRow ? "flex-wrap items-center" : "items-baseline"}`}>
        <span className={`${DC_MONO_HEAD} whitespace-nowrap`}>Today&apos;s heat · hourly</span>
        {statsRow ?? <span className="whitespace-nowrap font-mono text-[10px] text-[#a8a29e]">feels-like</span>}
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

          {ticks.map((hh) => (
            <line key={`g${hh}`} x1={bx(hh)} x2={bx(hh)} y1={pT} y2={base} stroke="#d6d3d1" strokeWidth={1} opacity={0.4} />
          ))}
          {windows.map((w, i) => (
            <rect key={`w${i}`} x={bx(w[0])} y={pT} width={bx(w[1]) - bx(w[0])} height={base - pT} fill="#059669" opacity={0.1} rx={5} />
          ))}
          {refs.map(([v, c], i) => (
            <g key={`r${i}`}>
              <line x1={pL} x2={W - pR} y1={by(v)} y2={by(v)} stroke={c} strokeWidth={1} strokeDasharray="2 6" opacity={0.5} />
              <text x={pL + 2} y={by(v) - 5} fontFamily='"Space Mono", monospace' fontSize={12} fill={c} opacity={0.85}>{deg(v)}</text>
            </g>
          ))}

          <path d={area} fill={`url(#${areaId})`} />
          <path d={line} fill="none" stroke={`url(#${lineId})`} strokeWidth={3} strokeLinejoin="round" strokeLinecap="round" />

          {windows.map((w, i) => (
            <line key={`wt${i}`} x1={bx(w[0])} x2={bx(w[1])} y1={pT + 2} y2={pT + 2} stroke="#059669" strokeWidth={3} strokeLinecap="round" />
          ))}

          <line x1={nx} x2={nx} y1={pT} y2={base} stroke="#1c1917" strokeWidth={1.5} strokeDasharray="4 4" opacity={0.45} />
          <circle cx={nx} cy={ny} r={6} fill="#ea580c" stroke="#fff" strokeWidth={3} />
          <text x={Math.min(nx, W - 118)} y={pT - 6} fontFamily='"Space Mono", monospace' fontSize={12} fontWeight={700} fill="#1c1917">
            {`NOW ${hourLabel(now)} · ${deg(feels[now])}`}
          </text>

          {ticks.map((hh) => (
            <g key={`x${hh}`}>
              <line x1={bx(hh)} x2={bx(hh)} y1={base} y2={base + 4} stroke="#a8a29e" strokeWidth={1} opacity={0.55} />
              <text
                x={bx(hh)}
                y={base + 16}
                textAnchor={hh === 0 ? "start" : "middle"}
                fontFamily='"Space Mono", monospace'
                fontSize={12}
                fill="#a8a29e"
              >
                {hourLabel(hh)}
              </text>
              <SkyGlyph kind={sky[hh]} cx={bx(hh)} cy={base + 34} />
            </g>
          ))}
        </svg>
      </div>

      <div className="mt-3 flex flex-wrap gap-x-3.5 gap-y-1.5 text-[11px] text-[#78716c]">
        <span className="flex items-center gap-1.5">
          <span className="h-[9px] w-[14px] rounded-[3px] border-t-2 border-[#059669] bg-[#05966922]" /> Cool window
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-[14px] border-t-2 border-dashed border-[#d97706]" /> Caution
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-[14px] border-t-2 border-dashed border-[#dc2626]" /> Danger
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-[9px] w-[9px] rounded-full border-2 border-white bg-[#ea580c] shadow-[0_0_0_1px_#ea580c]" /> Now
        </span>
      </div>
      <p className="mt-2.5 text-[12px] leading-[1.5] text-[#78716c]">
        The shaded band is your cool window — effort belongs there, not at the midday peak.
      </p>
    </section>
  );
}

const CLOUD_FILL = "#9ca3af";
const SUN_FILL = "#f59e0b";

/** A small forecast sky icon (sun / partly / cloud / rain / snow / storm) at (cx, cy). */
function SkyGlyph({ kind, cx, cy }: { kind: SkyKind; cx: number; cy: number }) {
  const sun = (r: number, w: number) => (
    <>
      <circle r={r} fill={SUN_FILL} />
      {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => {
        const rad = (a * Math.PI) / 180;
        return (
          <line
            key={a}
            x1={Math.cos(rad) * (r + 1.5)}
            y1={Math.sin(rad) * (r + 1.5)}
            x2={Math.cos(rad) * (r + 3.6)}
            y2={Math.sin(rad) * (r + 3.6)}
            stroke={SUN_FILL}
            strokeWidth={w}
            strokeLinecap="round"
          />
        );
      })}
    </>
  );
  const cloud = (
    <g fill={CLOUD_FILL}>
      <circle cx={-3.4} cy={1} r={3.1} />
      <circle cx={1} cy={-1.8} r={4} />
      <circle cx={4.4} cy={1} r={2.9} />
      <rect x={-6.4} y={1.4} width={12.4} height={3.9} rx={1.95} />
    </g>
  );

  return (
    <g transform={`translate(${cx} ${cy})`}>
      {kind === "SUN" && sun(3.4, 1.3)}
      {kind === "PARTLY" && (
        <>
          <g transform="translate(-2.5 -2.6)">{sun(2.2, 1)}</g>
          <g transform="translate(2 2.2)">{cloud}</g>
        </>
      )}
      {kind === "CLOUD" && cloud}
      {kind === "RAIN" && (
        <>
          {cloud}
          {[-3, 0.6, 4].map((x, i) => (
            <line key={i} x1={x} y1={5.6} x2={x - 1.1} y2={8.6} stroke="#3b82f6" strokeWidth={1.4} strokeLinecap="round" />
          ))}
        </>
      )}
      {kind === "SNOW" && (
        <>
          {cloud}
          {[-3, 0.6, 4].map((x, i) => (
            <circle key={i} cx={x} cy={7} r={1} fill="#93c5fd" />
          ))}
        </>
      )}
      {kind === "STORM" && (
        <>
          {cloud}
          <polygon points="0.8,4.5 -1.8,8 0,8 -1,10.6 2.6,6.4 0.6,6.4" fill={SUN_FILL} />
        </>
      )}
    </g>
  );
}

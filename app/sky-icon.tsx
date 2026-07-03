import type { SkyKind } from "@/lib/weather/open-meteo";

// Shared forecast sky glyphs (sun / partly / cloud / rain / snow / storm), drawn once
// and reused by the heat-curve chart (embedded via SkyShapes at a coordinate) and the
// forecast strip (standalone SkyIcon). Shapes are centred on the origin and fit within
// roughly ±9 units, so they sit inside an "-9 -9 18 18" viewBox.

const CLOUD_FILL = "#9ca3af";
const SUN_FILL = "#f59e0b";
const RAIN_FILL = "#3b82f6";
const SNOW_FILL = "#93c5fd";

function sun(r: number, w: number) {
  return (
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
}

const cloud = (
  <g fill={CLOUD_FILL}>
    <circle cx={-3.4} cy={1} r={3.1} />
    <circle cx={1} cy={-1.8} r={4} />
    <circle cx={4.4} cy={1} r={2.9} />
    <rect x={-6.4} y={1.4} width={12.4} height={3.9} rx={1.95} />
  </g>
);

/** Raw sky shapes centred on the origin — embed inside an SVG (e.g. via a translate). */
export function SkyShapes({ kind }: { kind: SkyKind }) {
  switch (kind) {
    case "SUN":
      return sun(3.4, 1.3);
    case "PARTLY":
      return (
        <>
          <g transform="translate(-2.5 -2.6)">{sun(2.2, 1)}</g>
          <g transform="translate(2 2.2)">{cloud}</g>
        </>
      );
    case "CLOUD":
      return cloud;
    case "RAIN":
      return (
        <>
          {cloud}
          {[-3, 0.6, 4].map((x, i) => (
            <line key={i} x1={x} y1={5.4} x2={x - 1.1} y2={7.8} stroke={RAIN_FILL} strokeWidth={1.4} strokeLinecap="round" />
          ))}
        </>
      );
    case "SNOW":
      return (
        <>
          {cloud}
          {[-3, 0.6, 4].map((x, i) => (
            <circle key={i} cx={x} cy={6.8} r={1} fill={SNOW_FILL} />
          ))}
        </>
      );
    case "STORM":
      return (
        <>
          {cloud}
          <polygon points="0.8,4 -1.8,7 0,7 -1,9 2.6,5.5 0.6,5.5" fill={SUN_FILL} />
        </>
      );
    default:
      return null;
  }
}

export const SKY_LABEL: Record<SkyKind, string> = {
  SUN: "Sunny",
  PARTLY: "Partly cloudy",
  CLOUD: "Cloudy",
  RAIN: "Rain",
  SNOW: "Snow",
  STORM: "Storm",
};

/** A standalone sky icon for HTML/flex layouts (size it with `className`). */
export function SkyIcon({ kind, className, title }: { kind: SkyKind; className?: string; title?: string }) {
  return (
    <svg viewBox="-9 -9 18 18" className={className} role="img" aria-label={title ?? SKY_LABEL[kind]}>
      <SkyShapes kind={kind} />
    </svg>
  );
}

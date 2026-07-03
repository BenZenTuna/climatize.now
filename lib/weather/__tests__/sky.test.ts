import { describe, it, expect } from "vitest";
import { skyKindFromWmo, dominantDaySky, type HourPoint } from "../open-meteo";

function hp(hour: number, code: number): HourPoint {
  return {
    time: `2026-07-03T${String(hour).padStart(2, "0")}:00`,
    hour,
    weatherCode: code,
    solarLoad: 0,
    conditions: {} as HourPoint["conditions"],
  };
}
/** Build daylight hours 07..(07+codes.length-1) from a list of WMO codes. */
function daylight(codes: number[]): HourPoint[] {
  return codes.map((c, i) => hp(7 + i, c));
}

describe("skyKindFromWmo", () => {
  it("maps WMO codes to sky categories", () => {
    expect(skyKindFromWmo(0)).toBe("SUN"); // clear
    expect(skyKindFromWmo(1)).toBe("PARTLY"); // mainly clear
    expect(skyKindFromWmo(2)).toBe("PARTLY"); // partly cloudy
    expect(skyKindFromWmo(3)).toBe("CLOUD"); // overcast
    expect(skyKindFromWmo(45)).toBe("CLOUD"); // fog
    expect(skyKindFromWmo(51)).toBe("RAIN"); // drizzle
    expect(skyKindFromWmo(65)).toBe("RAIN"); // heavy rain
    expect(skyKindFromWmo(80)).toBe("RAIN"); // rain showers
    expect(skyKindFromWmo(71)).toBe("SNOW"); // snow
    expect(skyKindFromWmo(86)).toBe("SNOW"); // snow showers
    expect(skyKindFromWmo(95)).toBe("STORM"); // thunderstorm
    expect(skyKindFromWmo(99)).toBe("STORM"); // thunderstorm w/ hail
  });

  it("defaults to SUN for unknown or missing codes", () => {
    expect(skyKindFromWmo(undefined)).toBe("SUN");
    expect(skyKindFromWmo(null)).toBe("SUN");
  });
});

describe("dominantDaySky", () => {
  it("reports the dominant dry sky", () => {
    expect(dominantDaySky(daylight(new Array(14).fill(0)))).toBe("SUN");
    expect(dominantDaySky(daylight(new Array(14).fill(3)))).toBe("CLOUD");
  });

  it("calls a day rainy when rain covers a meaningful share of daylight", () => {
    expect(dominantDaySky(daylight([...Array(6).fill(61), ...Array(8).fill(0)]))).toBe("RAIN");
  });

  it("does NOT let one stray shower flip a sunny day", () => {
    expect(dominantDaySky(daylight([61, ...Array(13).fill(0)]))).toBe("SUN");
  });

  it("prefers storms over rain when they dominate the wet hours", () => {
    expect(dominantDaySky(daylight([...Array(3).fill(95), ...Array(2).fill(61), ...Array(9).fill(0)]))).toBe("STORM");
  });

  it("ignores overnight rain — only daylight hours count", () => {
    const hours = [hp(2, 61), hp(4, 61), hp(10, 0), hp(14, 0), hp(16, 0)];
    expect(dominantDaySky(hours)).toBe("SUN");
  });

  it("defaults to SUN with no data", () => {
    expect(dominantDaySky([])).toBe("SUN");
  });
});

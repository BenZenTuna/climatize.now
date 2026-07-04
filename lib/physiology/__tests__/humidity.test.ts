import { describe, it, expect } from "vitest";
import { humidityFact } from "../humidity";
import { deriveConditions } from "../heat-math";

/** Build a HumidityInput from raw temp + RH via the same derivation the app uses. */
function fact(tempC: number, rhPct: number) {
  const c = deriveConditions({ tempC, humidityPct: rhPct });
  return humidityFact({
    humidityPct: c.humidityPct,
    airTempC: c.tempC,
    wetBulbC: c.wetBulbC,
    heatIndexC: c.heatIndexC,
  });
}

describe("humidityFact", () => {
  it("flags hot + very humid air as oppressive (cooling throttled)", () => {
    const f = fact(34, 85); // hot and sticky → high wet-bulb
    expect(f.level).toBe("OPPRESSIVE");
    expect(f.humidDriven).toBe(true);
    expect(f.detail.toLowerCase()).toMatch(/evaporate|cooling/);
  });

  it("flags warm + humid air as humid (feels hotter than the thermometer)", () => {
    const f = fact(28, 65); // warm, humid, but wet-bulb below the oppressive line
    expect(f.level).toBe("HUMID");
    expect(f.humidDriven).toBe(true);
  });

  it("flags dry air (dehydration risk, efficient cooling)", () => {
    const f = fact(33, 18);
    expect(f.level).toBe("DRY");
    expect(f.humidDriven).toBe(false);
    expect(f.detail.toLowerCase()).toMatch(/dehydrate|fluid|thirst|schedule/);
  });

  it("does NOT call VERY HOT + very dry air 'humid' (wet-bulb climbs in hot-dry air too)", () => {
    const f = fact(44, 20); // Dubai-dry: high wet-bulb but bone dry
    expect(f.level).toBe("DRY");
    expect(f.humidDriven).toBe(false);
  });

  it("calls warm, moderate humidity comfortable", () => {
    const f = fact(29, 45);
    expect(f.level).toBe("COMFORTABLE");
    expect(f.humidDriven).toBe(false);
  });

  it("does NOT call a cold, damp day humid/oppressive — humidity isn't a heat factor then", () => {
    const f = fact(11, 90); // cold + very humid
    expect(["COMFORTABLE", "DRY"]).toContain(f.level);
    expect(f.humidDriven).toBe(false);
  });

  it("reports the relative humidity it's describing", () => {
    const f = fact(30, 62);
    expect(f.rhPct).toBe(62);
  });
});

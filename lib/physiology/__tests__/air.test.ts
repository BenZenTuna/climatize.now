import { describe, it, expect } from "vitest";
import { airQualityFact, uvFact } from "../air";

describe("airQualityFact (US EPA AQI)", () => {
  it("maps each AQI band to its category", () => {
    expect(airQualityFact({ usAqi: 20 }).level).toBe("GOOD");
    expect(airQualityFact({ usAqi: 75 }).level).toBe("MODERATE");
    expect(airQualityFact({ usAqi: 120 }).level).toBe("SENSITIVE");
    expect(airQualityFact({ usAqi: 175 }).level).toBe("UNHEALTHY");
    expect(airQualityFact({ usAqi: 250 }).level).toBe("VERY_UNHEALTHY");
    expect(airQualityFact({ usAqi: 350 }).level).toBe("HAZARDOUS");
  });

  it("advises caution once air is unhealthy for sensitive groups (AQI ≥ 101), not before", () => {
    expect(airQualityFact({ usAqi: 100 }).advisesCaution).toBe(false);
    expect(airQualityFact({ usAqi: 101 }).advisesCaution).toBe(true);
    expect(airQualityFact({ usAqi: 300 }).advisesCaution).toBe(true);
  });

  it("respects the exact category boundaries", () => {
    expect(airQualityFact({ usAqi: 50 }).level).toBe("GOOD");
    expect(airQualityFact({ usAqi: 51 }).level).toBe("MODERATE");
    expect(airQualityFact({ usAqi: 151 }).level).toBe("UNHEALTHY");
  });

  it("rounds the AQI and passes through fine-particle data when present", () => {
    const f = airQualityFact({ usAqi: 88.6, pm25: 23.4 });
    expect(f.usAqi).toBe(89);
    expect(f.pm25).toBe(23);
  });

  it("tolerates missing fine-particle data", () => {
    expect(airQualityFact({ usAqi: 40 }).pm25).toBeNull();
    expect(airQualityFact({ usAqi: 40, pm25: null }).pm25).toBeNull();
  });

  it("high pollution copy points the session indoors", () => {
    expect(airQualityFact({ usAqi: 180 }).detail.toLowerCase()).toMatch(/indoor|shorten|inside/);
  });
});

describe("uvFact (WHO Global Solar UV Index)", () => {
  it("classifies from the day's PEAK UV, not the current value", () => {
    // Evening: UV is 0 right now, but it peaked Very High earlier — plan around the peak.
    const f = uvFact({ uvMax: 9, uvNow: 0 });
    expect(f.level).toBe("VERY_HIGH");
    expect(f.uvNow).toBe(0);
    expect(f.uvMax).toBe(9);
  });

  it("maps each UV band to its category", () => {
    expect(uvFact({ uvMax: 1, uvNow: 1 }).level).toBe("LOW");
    expect(uvFact({ uvMax: 4, uvNow: 4 }).level).toBe("MODERATE");
    expect(uvFact({ uvMax: 6, uvNow: 6 }).level).toBe("HIGH");
    expect(uvFact({ uvMax: 9, uvNow: 9 }).level).toBe("VERY_HIGH");
    expect(uvFact({ uvMax: 12, uvNow: 8 }).level).toBe("EXTREME");
  });

  it("advises sun protection from Moderate (UV ≥ 3) up, not at Low", () => {
    expect(uvFact({ uvMax: 2, uvNow: 2 }).advisesProtection).toBe(false);
    expect(uvFact({ uvMax: 3, uvNow: 3 }).advisesProtection).toBe(true);
  });

  it("rounds and never reports negative UV", () => {
    const f = uvFact({ uvMax: 7.6, uvNow: -0.2 });
    expect(f.uvMax).toBe(8);
    expect(f.uvNow).toBe(0);
  });
});

import { describe, it, expect } from "vitest";
import { derivePersona, situationFromPersona, defaultUnits, daysUntilDateKey, localDateKey } from "../goal";

describe("goal from plain facts", () => {
  it("maps each situation to a plan", () => {
    expect(derivePersona("LIVE")).toBe("HEATWAVE_READY");
    expect(derivePersona("MOVED")).toBe("ACCLIMATIZER");
    expect(derivePersona("TRIP")).toBe("VACATIONER");
    expect(derivePersona("PRETRIP", "SHORT")).toBe("VACATIONER");
    expect(derivePersona("PRETRIP", "LONG")).toBe("ACCLIMATIZER");
  });
  it("round-trips a stored persona back to a situation", () => {
    expect(situationFromPersona("HEATWAVE_READY", false)).toBe("LIVE");
    expect(situationFromPersona("LEARN_TO_SWEAT", false)).toBe("LIVE");
    expect(situationFromPersona("VACATIONER", false)).toBe("TRIP");
    expect(situationFromPersona("ACCLIMATIZER", false)).toBe("MOVED");
    expect(situationFromPersona("ACCLIMATIZER", true)).toBe("PRETRIP");
  });
});

describe("default units", () => {
  it("uses °F for US-style locales and °C elsewhere", () => {
    expect(defaultUnits("en-US")).toBe("F");
    expect(defaultUnits("en-GB")).toBe("C");
    expect(defaultUnits("sv-SE")).toBe("C");
    expect(defaultUnits("en")).toBe("C");
    expect(defaultUnits(undefined)).toBe("C");
  });
});

describe("local calendar days", () => {
  it("counts whole days to a date, ignoring the time of day", () => {
    const from = new Date(2026, 11, 8, 23, 30);
    expect(localDateKey(from)).toBe("2026-12-08");
    expect(daysUntilDateKey(from, "2026-12-08")).toBe(0);
    expect(daysUntilDateKey(from, "2026-12-20")).toBe(12);
    expect(daysUntilDateKey(from, "2026-12-01")).toBe(-7);
    expect(daysUntilDateKey(from, "2027-01-02")).toBe(25);
  });
});

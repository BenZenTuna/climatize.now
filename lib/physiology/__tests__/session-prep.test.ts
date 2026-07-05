import { describe, it, expect } from "vitest";
import { clothingGuidance, hydrationSchedule } from "../session-prep";

describe("clothingGuidance", () => {
  it("recommends light, sun, and humidity gear for a hot, humid, high-UV session", () => {
    const g = clothingGuidance({
      windowFeelsLikeC: 34,
      humidityLevel: "OPPRESSIVE",
      uvLevel: "VERY_HIGH",
      intensity: "MODERATE",
    });
    const all = g.items.join(" ").toLowerCase();
    expect(all).toMatch(/light/);
    expect(all).toMatch(/bandana|towel|neck/); // humidity → evaporation aid
    expect(all).toMatch(/hat|sunscreen|spf/); // strong UV → sun protection
  });

  it("keeps it simple on a mild day", () => {
    const g = clothingGuidance({
      windowFeelsLikeC: 18,
      humidityLevel: "COMFORTABLE",
      uvLevel: "LOW",
      intensity: "LIGHT",
    });
    expect(g.items.join(" ").toLowerCase()).toMatch(/mild|normal/);
    expect(g.note.toLowerCase()).toMatch(/mild|nothing special/);
  });

  it("adds dry-air advice for hot, dry conditions", () => {
    const g = clothingGuidance({
      windowFeelsLikeC: 33,
      humidityLevel: "DRY",
      uvLevel: "HIGH",
      intensity: "LIGHT",
    });
    expect(g.items.join(" ").toLowerCase()).toMatch(/dry air|lip balm|dehydrate/);
  });

  it("tolerates a null UV level (no sun-protection line, no crash)", () => {
    const g = clothingGuidance({
      windowFeelsLikeC: 30,
      humidityLevel: "COMFORTABLE",
      uvLevel: null,
      intensity: "LIGHT",
    });
    expect(g.items.length).toBeGreaterThan(0);
  });
});

describe("hydrationSchedule", () => {
  it("gives a light plan for a short, mild session and no electrolytes", () => {
    const h = hydrationSchedule({
      minutes: 15,
      intensity: "LIGHT",
      windowFeelsLikeC: 22,
      humidityLevel: "COMFORTABLE",
    });
    expect(h.electrolytes).toBe(false);
    expect(h.during.toLowerCase()).toMatch(/short|few|sips/);
    expect(h.electrolyteNote.toLowerCase()).toMatch(/plain water/);
  });

  it("advises electrolytes for a long session", () => {
    const h = hydrationSchedule({
      minutes: 60,
      intensity: "LIGHT",
      windowFeelsLikeC: 24,
      humidityLevel: "COMFORTABLE",
    });
    expect(h.electrolytes).toBe(true);
    expect(h.electrolyteNote.toLowerCase()).toMatch(/electrolyte|salt|sodium/);
  });

  it("advises electrolytes and frequent sips for a hot or hard session", () => {
    const h = hydrationSchedule({
      minutes: 30,
      intensity: "MODERATE",
      windowFeelsLikeC: 35,
      humidityLevel: "HUMID",
    });
    expect(h.electrolytes).toBe(true);
    expect(h.during.toLowerCase()).toMatch(/15|20|often|sip/);
  });

  it("always gives pre and post guidance", () => {
    const h = hydrationSchedule({
      minutes: 25,
      intensity: "LIGHT",
      windowFeelsLikeC: 28,
      humidityLevel: "COMFORTABLE",
    });
    expect(h.pre.length).toBeGreaterThan(0);
    expect(h.post.toLowerCase()).toMatch(/pale|urine|rehydrate|lost/);
  });
});

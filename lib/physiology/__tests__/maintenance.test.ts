import { describe, it, expect } from "vitest";
import { maintenanceStatus, restDayDecays, isLapsed } from "../maintenance";
import { generateDayPlan, type PlanInput } from "../plan-engine";
import { deriveConditions } from "../heat-math";
import { effectiveRampDays, rampTargetMinutes, personaFullDoseMinutes } from "../acclimatization";
import type { ScreeningFlags } from "../types";

const CLEAN: ScreeningFlags = {
  ageBand: "18_64",
  heartCondition: false,
  kidneyCondition: false,
  pregnant: false,
  takingDiuretics: false,
  takingBetaBlockers: false,
  takingAnticholinergics: false,
  otherHeatCondition: false,
};
const warm = deriveConditions({ tempC: 30, humidityPct: 45 });

function input(over: Partial<PlanInput>): PlanInput {
  return {
    persona: "ACCLIMATIZER",
    conditions: warm,
    screening: CLEAN,
    originBaselineHeatIndexC: 18,
    priorAdaptationDays: 12,
    ...over,
  };
}

describe("keep-it rhythm (a session every 2–3 days)", () => {
  it("is due when there was never a session, or 2+ days have passed", () => {
    expect(maintenanceStatus(null)).toEqual({ sessionDue: true, nextSessionInDays: 0 });
    expect(maintenanceStatus(2).sessionDue).toBe(true);
    expect(maintenanceStatus(5).sessionDue).toBe(true);
  });
  it("is a rest day the day after a session, with the next one counted down", () => {
    expect(maintenanceStatus(1)).toEqual({ sessionDue: false, nextSessionInDays: 1 });
    expect(maintenanceStatus(0)).toEqual({ sessionDue: false, nextSessionInDays: 2 });
  });
  it("planned rest days inside the gap don't decay; a longer gap does", () => {
    expect(restDayDecays(1)).toBe(false);
    expect(restDayDecays(2)).toBe(false);
    expect(restDayDecays(3)).toBe(true);
    expect(restDayDecays(null)).toBe(true);
  });
  it("a week away counts as a lapse", () => {
    expect(isLapsed(6)).toBe(false);
    expect(isLapsed(7)).toBe(true);
  });
});

describe("plan engine in keep-it mode", () => {
  it("a day that isn't due is a rest day with zero exposure", () => {
    const p = generateDayPlan(input({ maintenance: { sessionDue: false, nextSessionInDays: 1 } }));
    expect(p.exposureMinutesTarget).toBe(0);
    expect(p.intensity).toBe("REST");
    expect(p.headline).toMatch(/rest day/i);
    expect(p.headline).toMatch(/tomorrow/);
    expect(p.recognition.stopNow.length).toBeGreaterThan(0);
  });
  it("a due session keeps (not builds) tolerance and still has a real dose", () => {
    const p = generateDayPlan(input({ maintenance: { sessionDue: true, nextSessionInDays: 0 } }));
    expect(p.exposureMinutesTarget).toBeGreaterThan(0);
    expect(p.headline).toMatch(/keep the heat tolerance/);
    expect(p.rationale).toMatch(/finished the program/);
  });
  it("the hard stop still wins over a due keep-it session", () => {
    const deadly = deriveConditions({ tempC: 42, humidityPct: 60 });
    const p = generateDayPlan(
      input({ conditions: deadly, maintenance: { sessionDue: true, nextSessionInDays: 0 } }),
    );
    expect(p.safetyLevel).toBe("HARD_STOP");
    expect(p.exposureMinutesTarget).toBe(0);
  });
  it("screening caps still apply to a keep-it session", () => {
    const free = generateDayPlan(input({ maintenance: { sessionDue: true, nextSessionInDays: 0 } }));
    const capped = generateDayPlan(
      input({
        maintenance: { sessionDue: true, nextSessionInDays: 0 },
        screening: { ...CLEAN, heartCondition: true },
      }),
    );
    expect(capped.exposureMinutesTarget).toBeLessThan(free.exposureMinutesTarget);
    expect(capped.exposureMinutesTarget).toBeLessThanOrEqual(20);
  });
});

describe("ramp length is the same for the daily dose and the progress ring", () => {
  it("a small gap uses the persona's ramp; a big gap stretches it by up to 40%", () => {
    expect(effectiveRampDays("ACCLIMATIZER", 0)).toBe(8);
    expect(effectiveRampDays("ACCLIMATIZER", 30)).toBeCloseTo(8 * 1.4, 6);
  });
  it("the daily dose reaches full exactly when the stretched ramp is done", () => {
    const gap = 30;
    const days = effectiveRampDays("ACCLIMATIZER", gap);
    expect(rampTargetMinutes("ACCLIMATIZER", days, gap)).toBe(personaFullDoseMinutes("ACCLIMATIZER"));
    expect(rampTargetMinutes("ACCLIMATIZER", days - 1, gap)).toBeLessThan(
      personaFullDoseMinutes("ACCLIMATIZER"),
    );
  });
});

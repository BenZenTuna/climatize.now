import { describe, it, expect } from "vitest";
import {
  detectHeatwave,
  isHeatwaveDay,
  heatwavePreparePlan,
  heatwaveCopePlan,
  type HeatwaveDay,
  type HeatwaveDetection,
} from "../heatwave";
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

function days(peaks: number[]): HeatwaveDay[] {
  return peaks.map((p, i) => ({ peakHeatIndexC: p, label: i === 0 ? "Today" : `+${i}` }));
}

function detection(over: Partial<HeatwaveDetection>): HeatwaveDetection {
  return {
    phase: "PREPARE",
    daysUntil: 3,
    hotDaysInRun: 3,
    peakC: 34,
    anomalyC: 14,
    startLabel: "+3",
    ...over,
  };
}

describe("heatwave detection", () => {
  it("finds NONE when nothing is hot", () => {
    const d = detectHeatwave(days([20, 21, 22, 23, 22]), 20);
    expect(d.phase).toBe("NONE");
    expect(d.peakC).toBe(0);
  });

  it("PREPARE when a run of hot days is coming, with the right countdown", () => {
    // today+ : cool, cool, HOT, HOT, cool → wave starts in 2 days, lasts 2
    const d = detectHeatwave(days([24, 25, 32, 34, 26]), 20);
    expect(d.phase).toBe("PREPARE");
    expect(d.daysUntil).toBe(2);
    expect(d.hotDaysInRun).toBe(2);
    expect(d.peakC).toBe(34);
    expect(d.startLabel).toBe("+2");
  });

  it("ONGOING when today is already a heatwave day", () => {
    const d = detectHeatwave(days([33, 34, 31, 25]), 20);
    expect(d.phase).toBe("ONGOING");
    expect(d.daysUntil).toBe(0);
    expect(d.hotDaysInRun).toBe(3);
    expect(d.peakC).toBe(34);
  });

  it("does NOT treat a single isolated hot day as a wave", () => {
    const d = detectHeatwave(days([24, 25, 33, 25, 24]), 20);
    expect(d.phase).toBe("NONE");
  });

  it("judges 'hot' relative to the local baseline, not absolutes", () => {
    // Two 38°C days: a wave for a cool-adapted local, normal for a hot-climate local.
    const hot = detectHeatwave(days([38, 38]), 20);
    expect(hot.phase).toBe("ONGOING");
    const normal = detectHeatwave(days([38, 38]), 35);
    expect(normal.phase).toBe("NONE");
    // isHeatwaveDay agrees on both gates (absolute floor + anomaly).
    expect(isHeatwaveDay(38, 20)).toBe(true);
    expect(isHeatwaveDay(38, 35)).toBe(false); // small anomaly
    expect(isHeatwaveDay(29, 10)).toBe(false); // below the absolute floor
  });

  it("ignores a wave beyond the prepare horizon", () => {
    const peaks = new Array(14).fill(22);
    peaks[12] = 33;
    peaks[13] = 34; // a run, but 12 days out (> 10-day horizon)
    const d = detectHeatwave(days(peaks), 20);
    expect(d.phase).toBe("NONE");
  });
});

describe("heatwave prepare protocol (artificial heat)", () => {
  it("ramps the dose UP as the wave gets closer", () => {
    const near = heatwavePreparePlan(detection({ daysUntil: 1 }), CLEAN);
    const far = heatwavePreparePlan(detection({ daysUntil: 5 }), CLEAN);
    expect(near.bathMinutes).toBeGreaterThan(far.bathMinutes);
    expect(near.saunaMinutes).toBeGreaterThan(far.saunaMinutes);
    // The day before the wave reaches the full ~40-min / 40°C dose.
    expect(near.bathMinutes).toBe(40);
    expect(near.bathTempC).toBe(40);
    expect(near.withheld).toBe(false);
    expect(near.headline.toLowerCase()).toContain("tomorrow");
  });

  it("shortens and cools the session for ELEVATED-risk users", () => {
    const elevated: ScreeningFlags = { ...CLEAN, takingDiuretics: true };
    const base = heatwavePreparePlan(detection({ daysUntil: 1 }), CLEAN);
    const plan = heatwavePreparePlan(detection({ daysUntil: 1 }), elevated);
    expect(plan.riskTier).toBe("ELEVATED");
    expect(plan.bathMinutes).toBeLessThan(base.bathMinutes);
    expect(plan.bathTempC).toBe(38); // warm, not hot
    expect(plan.withheld).toBe(false);
    expect(plan.cautions.join(" ")).toMatch(/diuretics/i);
  });

  it("WITHHOLDS the hot protocol for HIGH-risk users and points to a clinician", () => {
    const high: ScreeningFlags = { ...CLEAN, heartCondition: true };
    const plan = heatwavePreparePlan(detection({ daysUntil: 3 }), high);
    expect(plan.riskTier).toBe("HIGH");
    expect(plan.withheld).toBe(true);
    expect(plan.bathMinutes).toBe(0);
    expect(plan.saunaMinutes).toBe(0);
    expect(plan.steps.join(" ").toLowerCase()).toMatch(/clinician/);
  });

  it("notes when there's little runway before the wave", () => {
    const plan = heatwavePreparePlan(detection({ daysUntil: 2 }), CLEAN);
    expect(plan.rationale.toLowerCase()).toMatch(/partial|runway|cooling/);
  });
});

describe("heatwave cope guidance", () => {
  it("centres on coping safely and names the peak heat", () => {
    const plan = heatwaveCopePlan(detection({ phase: "ONGOING", daysUntil: 0, hotDaysInRun: 3, peakC: 36 }), CLEAN);
    expect(plan.headline).toContain("36");
    const joined = plan.steps.join(" ").toLowerCase();
    expect(joined).toMatch(/cool/); // find a cool space
    expect(joined).toMatch(/water|drink|hydrat/); // hydration
    expect(joined).toMatch(/check on|vulnerable|older|neighbour/); // social message
  });

  it("adds an extra caution for screened-risk users", () => {
    const high: ScreeningFlags = { ...CLEAN, heartCondition: true };
    const plan = heatwaveCopePlan(detection({ phase: "ONGOING", daysUntil: 0, hotDaysInRun: 2, peakC: 35 }), high);
    expect(plan.riskTier).toBe("HIGH");
    expect(plan.cautions.join(" ")).toMatch(/heart condition/i);
  });
});

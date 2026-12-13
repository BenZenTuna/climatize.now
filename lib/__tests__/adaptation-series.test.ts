import { describe, expect, it } from "vitest";
import { adaptationAfter, adaptationSeries } from "../client-program";
import type { AppState, StoredLog } from "../store";

const log = (o: Partial<StoredLog> = {}): StoredLog => ({
  completedExposure: true,
  sweatResponse: 3,
  perceivedExertion: 3,
  sleepQuality: 3,
  thirst: 3,
  overallFeeling: 4,
  headache: false,
  dizziness: false,
  nausea: false,
  redFlag: false,
  notes: null,
  ...o,
});

function state(logs: Record<number, StoredLog>): AppState {
  return {
    version: 1,
    persona: "ACCLIMATIZER",
    units: "C",
    origin: { label: "Home", lat: 51.5, lon: -0.1, band: null, baselineHeatIndexC: 12 },
    current: { label: "Hot place", lat: 13.7, lon: 100.5 },
    screening: {
      ageBand: "18_64",
      heartCondition: false,
      kidneyCondition: false,
      pregnant: false,
      takingDiuretics: false,
      takingBetaBlockers: false,
      takingAnticholinergics: false,
      otherHeatCondition: false,
    },
    tripEndISO: null,
    startISO: new Date().toISOString(),
    dayOffset: 0,
    logs,
    history: {},
  };
}

describe("adaptationSeries", () => {
  it("starts at 0%, runs to the end of the program, and projects only after today", () => {
    const s = adaptationSeries(state({}), 14, 0, 10);
    expect(s).toHaveLength(15); // the start of day 1 … the end of day 14
    expect(s[0]).toEqual({ programDay: 0, pct: 0, projected: false });
    expect(s.slice(1).every((p) => p.projected)).toBe(true);
    for (let i = 1; i < s.length; i++) expect(s[i].pct).toBeGreaterThanOrEqual(s[i - 1].pct);
    expect(s[s.length - 1].pct).toBeLessThanOrEqual(100);
  });

  it("today's point matches the replayed adaptation (the ring's number)", () => {
    const st = state({ 0: log(), 1: log(), 2: log({ completedExposure: false }), 3: log() });
    const ramp = 10;
    const s = adaptationSeries(st, 14, 4, ramp);
    const today = s.find((p) => p.programDay === 4)!;
    expect(today.projected).toBe(false);
    expect(today.pct).toBe(Math.round(Math.min(1, adaptationAfter(st, 4) / ramp) * 100));
    expect(s.filter((p) => !p.projected).map((p) => p.programDay)).toEqual([0, 1, 2, 3, 4]);
  });

  it("caps at 100% and keeps a long keep-it run to its recent weeks", () => {
    const logs: Record<number, StoredLog> = {};
    for (let d = 0; d < 60; d++) logs[d] = log();
    const s = adaptationSeries(state(logs), 14, 60, 8);
    expect(s.length).toBe(35);
    expect(s[s.length - 1].programDay).toBe(60);
    expect(s.every((p) => !p.projected && p.pct <= 100)).toBe(true);
  });
});

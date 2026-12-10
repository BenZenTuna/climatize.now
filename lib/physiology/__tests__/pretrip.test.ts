import { describe, it, expect } from "vitest";
import {
  preTripDayKind,
  preTripSessionsPlanned,
  preTripDoseSessions,
  preTripPlan,
  type PreTripInput,
} from "../pretrip";
import { HEATWAVE_PROTOCOL } from "../constants";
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

function input(over: Partial<PreTripInput>): PreTripInput {
  return {
    daysToArrival: 6,
    destinationLabel: "Bangkok, Thailand",
    destinationPeakC: 38,
    homeBaselineC: 9,
    screening: CLEAN,
    doseSessions: 0,
    unwellRecently: false,
    ...over,
  };
}

describe("pre-trip calendar", () => {
  it("too early, alternate days, then daily, rest the day before travel", () => {
    expect(preTripDayKind(20)).toBe("EARLY");
    expect(preTripDayKind(15)).toBe("EARLY");
    expect(preTripDayKind(14)).toBe("SESSION");
    expect(preTripDayKind(13)).toBe("REST");
    expect(preTripDayKind(12)).toBe("SESSION");
    expect(preTripDayKind(9)).toBe("REST");
    expect(preTripDayKind(8)).toBe("SESSION");
    for (const d of [7, 6, 5, 4, 3, 2]) expect(preTripDayKind(d)).toBe("SESSION");
    expect(preTripDayKind(1)).toBe("TRAVEL_PREP");
    expect(preTripDayKind(0)).toBe("ARRIVE");
  });
  it("holds ten sessions in the two-week window", () => {
    expect(preTripSessionsPlanned()).toBe(10);
  });
  it("a session that made you unwell steps the dose back two", () => {
    const good = { done: true, unwell: false };
    expect(preTripDoseSessions([])).toBe(0);
    expect(preTripDoseSessions([good, good, good])).toBe(3);
    expect(preTripDoseSessions([good, good, good, { done: true, unwell: true }])).toBe(1);
    expect(preTripDoseSessions([{ done: true, unwell: true }])).toBe(0);
    expect(preTripDoseSessions([{ done: false, unwell: false }])).toBe(0);
  });
});

describe("pre-trip plan", () => {
  it("starts gentle and builds to the full bath dose session by session", () => {
    const first = preTripPlan(input({ doseSessions: 0 }));
    expect(first.stage).toBe("SESSION");
    expect(first.bathMinutes).toBe(HEATWAVE_PROTOCOL.bathStartMinutes);
    expect(first.bathTempC).toBe(HEATWAVE_PROTOCOL.bathHotTempC);
    const later = preTripPlan(input({ doseSessions: 5 }));
    expect(later.bathMinutes).toBe(HEATWAVE_PROTOCOL.bathFullMinutes);
    const beyond = preTripPlan(input({ doseSessions: 50 }));
    expect(beyond.bathMinutes).toBe(HEATWAVE_PROTOCOL.bathFullMinutes);
    expect(later.saunaMinutes).toBe(HEATWAVE_PROTOCOL.saunaFullMinutes);
  });
  it("says so honestly when the destination isn't much hotter", () => {
    const p = preTripPlan(input({ destinationPeakC: 11, homeBaselineC: 9 }));
    expect(p.stage).toBe("NO_PREP_NEEDED");
    expect(p.bathMinutes).toBe(0);
    const mild = preTripPlan(input({ destinationPeakC: 30, homeBaselineC: 28 }));
    expect(mild.stage).toBe("NO_PREP_NEEDED");
  });
  it("waits until two weeks out", () => {
    const p = preTripPlan(input({ daysToArrival: 30 }));
    expect(p.stage).toBe("EARLY");
    expect(p.headline).toMatch(/16 days/);
    expect(p.bathMinutes).toBe(0);
  });
  it("rests the day before travel", () => {
    expect(preTripPlan(input({ daysToArrival: 1 })).stage).toBe("TRAVEL_PREP");
  });
  it("rests after a bad reaction", () => {
    const p = preTripPlan(input({ unwellRecently: true, doseSessions: 4 }));
    expect(p.stage).toBe("UNWELL_REST");
    expect(p.bathMinutes).toBe(0);
    expect(p.steps.join(" ")).toMatch(/doctor/);
  });
  it("high-risk screening withholds the hot bath / sauna", () => {
    const p = preTripPlan(input({ screening: { ...CLEAN, heartCondition: true }, doseSessions: 5 }));
    expect(p.withheld).toBe(true);
    expect(p.bathMinutes).toBe(0);
    expect(p.saunaMinutes).toBe(0);
    expect(p.steps.join(" ")).toMatch(/clinician/);
  });
  it("elevated-risk screening makes it shorter and cooler", () => {
    const free = preTripPlan(input({ doseSessions: 5 }));
    const elevated = preTripPlan(input({ doseSessions: 5, screening: { ...CLEAN, ageBand: "65_PLUS" } }));
    expect(elevated.withheld).toBe(false);
    expect(elevated.bathMinutes).toBeLessThan(free.bathMinutes);
    expect(elevated.bathTempC).toBe(HEATWAVE_PROTOCOL.bathWarmTempC);
  });
  it("still prepares when the destination weather couldn't be read", () => {
    const p = preTripPlan(input({ destinationPeakC: null }));
    expect(p.stage).toBe("SESSION");
    expect(p.gapC).toBeNull();
    expect(p.rationale).toMatch(/couldn't read/);
  });
});

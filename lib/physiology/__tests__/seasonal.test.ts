import { describe, it, expect } from "vitest";
import { seasonalContext } from "../seasonal";

describe("seasonalContext", () => {
  it("flags a big positive anomaly as much warmer than normal", () => {
    const c = seasonalContext({ todayPeakC: 40, normalPeakC: 31 });
    expect(c.band).toBe("MUCH_WARMER");
    expect(c.anomalyC).toBe(9);
    expect(c.label).toBe("9° above normal");
    expect(c.detail.toLowerCase()).toMatch(/unusual|caution|careful|hotter/);
  });

  it("flags a moderate positive anomaly as warmer", () => {
    const c = seasonalContext({ todayPeakC: 35, normalPeakC: 31 });
    expect(c.band).toBe("WARMER");
    expect(c.label).toBe("4° above normal");
  });

  it("keeps a small difference in the near-normal band, with a precise label", () => {
    const c = seasonalContext({ todayPeakC: 32, normalPeakC: 31 });
    expect(c.band).toBe("NEAR_NORMAL");
    expect(c.label).toBe("1° above normal");
  });

  it("labels a zero-rounded difference 'about normal'", () => {
    const c = seasonalContext({ todayPeakC: 31.2, normalPeakC: 31 });
    expect(c.band).toBe("NEAR_NORMAL");
    expect(c.label).toBe("about normal");
  });

  it("flags a cooler-than-normal day", () => {
    const c = seasonalContext({ todayPeakC: 26, normalPeakC: 31 });
    expect(c.band).toBe("COOLER");
    expect(c.anomalyC).toBe(-5);
    expect(c.label).toBe("5° below normal");
  });

  it("respects the ±3°C boundary between near-normal and warmer/cooler", () => {
    expect(seasonalContext({ todayPeakC: 33.4, normalPeakC: 31 }).band).toBe("NEAR_NORMAL"); // +2
    expect(seasonalContext({ todayPeakC: 34, normalPeakC: 31 }).band).toBe("WARMER"); // +3
    expect(seasonalContext({ todayPeakC: 28, normalPeakC: 31 }).band).toBe("COOLER"); // −3
  });

  it("rounds the reported peaks and anomaly", () => {
    const c = seasonalContext({ todayPeakC: 37.6, normalPeakC: 30.2 });
    expect(c.todayPeakC).toBe(38);
    expect(c.normalPeakC).toBe(30);
    expect(c.anomalyC).toBe(7); // 37.6 − 30.2 = 7.4 → 7
  });
});

// Heatwave mode: adaptation for people in a MILD climate facing a sudden heat spike
// they aren't used to. It is a distinct plan type from the ambient-exposure engine,
// because the science is different in two ways:
//
//   1. You usually can't finish a full 7–14 day acclimatization before or during a
//      short wave — so before the heat arrives we run SHORT-TERM heat acclimation via
//      ARTIFICIAL heat (a hot bath or sauna), since there's no ambient heat to train
//      in yet.
//   2. Once the wave is here, the goal flips from ADAPT to COPE SAFELY — behavioural
//      cooling, hydration, timing, and checking on the vulnerable.
//
// So this module has three jobs: DETECT whether a wave is coming / here / absent from
// the forecast, build the PREPARE protocol, and build the COPE guidance. It reuses the
// (untouched) safety overlay's screening assessment to gate the artificial-heat dose —
// it never weakens that overlay. Pure functions, fully testable.

import { assessScreening } from "./safety";
import { HEATWAVE, HEATWAVE_PROTOCOL } from "./constants";
import type { ScreeningFlags, RiskTier } from "./types";

function clamp01(x: number): number {
  return Math.max(0, Math.min(1, x));
}

// ---------------------------------------------------------------------------
// Detection
// ---------------------------------------------------------------------------

export type HeatwavePhase = "NONE" | "PREPARE" | "ONGOING";

/** One forecast day, reduced to what detection needs. */
export interface HeatwaveDay {
  /** The day's PEAK feels-like (heat index, °C). */
  peakHeatIndexC: number;
  /** A short label for display, e.g. "Fri" (the first day should read "Today"). */
  label: string;
}

export interface HeatwaveDetection {
  phase: HeatwavePhase;
  /** Days until the wave starts (> 0 only when PREPARE); 0 otherwise. */
  daysUntil: number;
  /** Hot days from now to the end of the run (ONGOING), or the run's length (PREPARE). */
  hotDaysInRun: number;
  /** The hottest peak feels-like across the detected run (°C); 0 when NONE. */
  peakC: number;
  /** How far that peak sits above the local baseline (°C) — the anomaly that hurts. */
  anomalyC: number;
  /** Label of the first hot day (e.g. "Fri"), or null when NONE. */
  startLabel: string | null;
}

const NO_WAVE: HeatwaveDetection = {
  phase: "NONE",
  daysUntil: 0,
  hotDaysInRun: 0,
  peakC: 0,
  anomalyC: 0,
  startLabel: null,
};

/**
 * A day counts as a heatwave day for THIS person when it is hot in absolute terms AND
 * a big jump above the heat their body is used to (the local recent baseline). Both
 * gates matter: the absolute floor stops a "10°C → 20°C" jump in a cold place from
 * reading as dangerous, and the anomaly stops a normal hot day in a hot climate from
 * being flagged (their baseline is already high, so the jump is small).
 */
export function isHeatwaveDay(peakHeatIndexC: number, baselineC: number): boolean {
  return (
    peakHeatIndexC >= HEATWAVE.absoluteFloorC &&
    peakHeatIndexC - baselineC >= HEATWAVE.anomalyC
  );
}

/**
 * Classify the forecast into NONE / PREPARE / ONGOING.
 *
 * `days[0]` is today. If today is already a heatwave day we're ONGOING (any length —
 * the person is in the heat now and needs coping guidance regardless of how many days
 * remain). Otherwise we look ahead within the horizon for the first run of at least
 * `minRunDays` consecutive heatwave days and, if found, report PREPARE with the
 * countdown. A lone future hot day (shorter than a run) is not treated as a wave.
 */
export function detectHeatwave(days: HeatwaveDay[], baselineC: number): HeatwaveDetection {
  if (days.length === 0) return NO_WAVE;
  const hot = days.map((d) => isHeatwaveDay(d.peakHeatIndexC, baselineC));

  const runStats = (from: number, to: number) => {
    const slice = days.slice(from, to);
    const peakC = Math.max(...slice.map((d) => d.peakHeatIndexC));
    return { peakC, anomalyC: peakC - baselineC, len: to - from };
  };

  // ONGOING — today is already a heatwave day.
  if (hot[0]) {
    let j = 0;
    while (j < days.length && hot[j]) j++;
    const { peakC, anomalyC } = runStats(0, j);
    return {
      phase: "ONGOING",
      daysUntil: 0,
      hotDaysInRun: j,
      peakC,
      anomalyC,
      startLabel: days[0].label,
    };
  }

  // PREPARE — first future run of >= minRunDays consecutive hot days, within horizon.
  for (let i = 1; i < days.length && i <= HEATWAVE.prepareHorizonDays; i++) {
    if (!hot[i]) continue;
    let j = i;
    while (j < days.length && hot[j]) j++;
    const { peakC, anomalyC, len } = runStats(i, j);
    if (len >= HEATWAVE.minRunDays) {
      return {
        phase: "PREPARE",
        daysUntil: i,
        hotDaysInRun: len,
        peakC,
        anomalyC,
        startLabel: days[i].label,
      };
    }
    i = j; // skip past this too-short run before scanning again
  }

  return NO_WAVE;
}

// ---------------------------------------------------------------------------
// Prepare — short-term acclimation via artificial heat (bath / sauna)
// ---------------------------------------------------------------------------

export interface HeatwavePreparePlan {
  daysUntil: number;
  /** Ramped hot-bath duration (min) and its temperature (°C). */
  bathMinutes: number;
  bathTempC: number;
  /** Ramped sauna duration (min). */
  saunaMinutes: number;
  headline: string;
  steps: string[];
  cautions: string[];
  rationale: string;
  riskTier: RiskTier;
  /** Screening reasons that tightened or withheld the protocol (empty when none). */
  screeningReasons: string[];
  /** True when screening means we do NOT prescribe unsupervised hot sauna/bath. */
  withheld: boolean;
}

/**
 * How far along the artificial-heat ramp we should be, from the countdown alone. Full
 * dose is reached the day before the wave (`daysUntil` = 1); a wave still `rampDays`+
 * away starts at the gentle floor. Monotonic and log-free.
 */
function prepareProgress(daysUntil: number): number {
  return clamp01((HEATWAVE_PROTOCOL.rampDays - daysUntil + 1) / HEATWAVE_PROTOCOL.rampDays);
}

function rampMinutes(start: number, full: number, progress: number, factor: number): number {
  return Math.round((start + (full - start) * progress) * factor);
}

/**
 * Build the pre-wave acclimation session. It ramps toward a ~40°C / 40-min post-exercise
 * bath (or a ~20-min sauna) as the wave approaches, then hands off to COPE mode when the
 * heat arrives. Elevated-risk screening shortens and cools it; high-risk withholds the
 * hot protocol entirely and points to a clinician plus behavioural prep instead.
 */
export function heatwavePreparePlan(
  detection: HeatwaveDetection,
  screening: ScreeningFlags,
): HeatwavePreparePlan {
  const { tier, reasons } = assessScreening(screening);
  const progress = prepareProgress(detection.daysUntil);
  const factor = tier === "ELEVATED" ? HEATWAVE_PROTOCOL.elevatedFactor : 1;

  const bathMinutes = rampMinutes(
    HEATWAVE_PROTOCOL.bathStartMinutes,
    HEATWAVE_PROTOCOL.bathFullMinutes,
    progress,
    factor,
  );
  const saunaMinutes = rampMinutes(
    HEATWAVE_PROTOCOL.saunaStartMinutes,
    HEATWAVE_PROTOCOL.saunaFullMinutes,
    progress,
    factor,
  );
  const bathTempC =
    tier === "ELEVATED" ? HEATWAVE_PROTOCOL.bathWarmTempC : HEATWAVE_PROTOCOL.bathHotTempC;

  const whenPhrase =
    detection.daysUntil <= 1
      ? "The heat arrives tomorrow"
      : `About ${detection.daysUntil} days until the heat arrives`;
  const shortNote =
    detection.daysUntil < HEATWAVE_PROTOCOL.rampDays
      ? " There isn't much runway, so this builds partial tolerance — pair it with a solid cooling plan for the wave itself."
      : "";

  // --- High risk: don't prescribe unsupervised hot sauna/bath. ---
  if (tier === "HIGH") {
    return {
      daysUntil: detection.daysUntil,
      bathMinutes: 0,
      bathTempC: HEATWAVE_PROTOCOL.bathWarmTempC,
      saunaMinutes: 0,
      headline: `${whenPhrase} — prepare gently, and check with a clinician first.`,
      steps: [
        "Because of your health screening, don't start hot saunas or hot baths on your own — check with a clinician first; they can raise your core temperature and load your heart.",
        "Focus your prep on the practical side: line up the coolest room in your home, blinds/coverings for sun-facing windows, a fan, and where you'd go if home won't cool down (a mall, library, or a friend's place with AC).",
        "Build a hydration habit now — sip water through the day rather than waiting until you're thirsty.",
        "If a clinician okays gentle heat, a comfortably warm (not hot) bath for a few minutes is the cautious version.",
      ],
      cautions: [
        `You flagged: ${reasons.join("; ")}. In a heatwave this raises your risk, so preparation is about cooling and safety, not pushing heat.`,
      ],
      rationale:
        "Short-term heat acclimation normally uses a daily hot bath or sauna to nudge the body's cooling responses ahead of the heat. Your screening puts you at higher risk from that kind of core-temperature load, so we hold it back and prioritise a strong cooling-and-hydration plan for the wave instead.",
      riskTier: tier,
      screeningReasons: reasons,
      withheld: true,
    };
  }

  const steps = [
    `Do about ${bathMinutes} min in a ${bathTempC}°C bath (up to your chest), or ${saunaMinutes} min in a sauna. Ideally right after some easy exercise, once a day.`,
    "Warm through until you're sweating freely — never to feeling faint, dizzy, or unwell. Get out early if you do.",
    "Cool down gently afterwards and rehydrate with water plus a little salt (with food or a sports drink).",
    "Line up your heatwave cooling plan too: the coolest room, sun-blocking blinds, a fan, and a cooler place to go if home won't cool down.",
  ];
  if (tier === "ELEVATED") {
    steps.push(
      `Because you flagged ${reasons.join("; ")}, keep it shorter and cooler than you think you need, and stop at the first sign of feeling unwell.`,
    );
  }

  return {
    daysUntil: detection.daysUntil,
    bathMinutes,
    bathTempC,
    saunaMinutes,
    headline: `${whenPhrase} — build some heat tolerance now.`,
    steps,
    cautions:
      tier === "ELEVATED"
        ? [
            `You flagged: ${reasons.join("; ")}. Go gentler than the numbers suggest, and don't do heat sessions alone.`,
            "Don't use a sauna or hot bath after alcohol, and skip it if you already feel unwell.",
          ]
        : ["Don't use a sauna or hot bath after alcohol, and skip a session if you already feel unwell or dehydrated."],
    rationale: `${whenPhrase.replace(/^About /, "It's about ")}. In a mild climate there's no outdoor heat to train in yet, so a daily hot bath or sauna does the job — a few days of it primes your sweating and blood-volume responses so the wave hits a body that's a bit more ready (short-term heat acclimation).${shortNote}`,
    riskTier: tier,
    screeningReasons: reasons,
    withheld: false,
  };
}

// ---------------------------------------------------------------------------
// Cope — the wave is here; get through it safely
// ---------------------------------------------------------------------------

export interface HeatwaveCopePlan {
  hotDaysRemaining: number;
  peakC: number;
  headline: string;
  steps: string[];
  cautions: string[];
  rationale: string;
  riskTier: RiskTier;
}

/**
 * Guidance for living through the wave safely. This is coping, not training — the
 * evidence-backed heat-health actions (cool space, block the sun by day + flush heat at
 * night, wet skin + moving air, drink on a schedule, avoid the peak, check on others).
 * Severity and screening sharpen the emphasis. The daily safety overlay still governs
 * whether any outdoor activity is safe; this sits alongside it.
 */
export function heatwaveCopePlan(
  detection: HeatwaveDetection,
  screening: ScreeningFlags,
): HeatwaveCopePlan {
  const { tier, reasons } = assessScreening(screening);
  const daysPhrase =
    detection.hotDaysInRun >= 2
      ? `The heat looks set to last about ${detection.hotDaysInRun} more day${detection.hotDaysInRun === 1 ? "" : "s"}.`
      : "The worst of the heat should ease soon.";

  const steps = [
    "Find the coolest space you can and stay in it through the hottest hours — a cooled room at home, or somewhere public that's air-conditioned (a mall, library, or supermarket) if home won't cool down.",
    "By day, keep the sun out: close blinds and curtains on sun-facing windows. Overnight, open up and ventilate once it's cooler outside than in.",
    "Cool your body directly: wet your skin or take cool showers, keep air moving over damp skin, and lay a cool damp cloth on your neck and wrists.",
    "Drink on a schedule, not just when thirsty — regular water through the day. Add a little salt with food if you're sweating a lot.",
    "Avoid exertion in the peak heat. If you must be active or go out, do it in the coolest part of the day and take it easy.",
    "Check on anyone more vulnerable — older neighbours or relatives, people living alone, young children — heatwaves hit them hardest.",
  ];

  const cautions: string[] = [
    "Know the warning signs below, and act on them early — heat illness can turn serious fast.",
  ];
  if (tier !== "NONE") {
    cautions.unshift(
      `You flagged: ${reasons.join("; ")}. That raises your heat risk, so be extra cautious — stay cool, keep hydrating, and don't tough it out.`,
    );
  }

  return {
    hotDaysRemaining: detection.hotDaysInRun,
    peakC: detection.peakC,
    headline: `The heatwave is here — feels up to about ${Math.round(detection.peakC)}°C. Focus on getting through it safely.`,
    steps,
    cautions,
    rationale: `${daysPhrase} Your body can't fully adapt in the middle of a wave, and pushing heat exposure now would add risk — so today is about staying cool, hydrated, and safe. Living through the heat does build a little tolerance on its own, which helps if more waves follow.`,
    riskTier: tier,
  };
}

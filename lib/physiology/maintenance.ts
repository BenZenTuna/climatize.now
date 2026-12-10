// After the program: keeping the adaptation ("keep-it" mode) and noticing a lapse.
// Heat tolerance fades without heat but is held by a session every 2–3 days (MAINTAIN
// in constants.ts, with sources). These are pure helpers over day counts; the plan
// engine turns "not due today" into a rest day, and the replay of the logs uses
// `restDayDecays` so a PLANNED rest day isn't scored as a missed one.

import { MAINTAIN } from "./constants";

export interface MaintenanceStatus {
  /** A keep-it session is due today. */
  sessionDue: boolean;
  /** Days until the next session is due (0 when due today). */
  nextSessionInDays: number;
}

/**
 * Is a keep-it session due, given how many days have passed since the last completed
 * session? `null` (no completed session on record) means due now.
 */
export function maintenanceStatus(daysSinceLastSession: number | null): MaintenanceStatus {
  if (daysSinceLastSession == null || daysSinceLastSession >= MAINTAIN.sessionEveryDays) {
    return { sessionDue: true, nextSessionInDays: 0 };
  }
  return {
    sessionDue: false,
    nextSessionInDays: Math.max(1, MAINTAIN.sessionEveryDays - daysSinceLastSession),
  };
}

/**
 * Does a day WITHOUT a session cost adaptation, in keep-it mode? Not while it sits
 * inside the planned gap between sessions; yes once the gap since the last session
 * has grown past it (or there was never a session).
 */
export function restDayDecays(gapSinceLastSession: number | null): boolean {
  return gapSinceLastSession == null || gapSinceLastSession >= MAINTAIN.decayAfterGapDays;
}

/** Has the person been away long enough to greet them with a "welcome back" choice? */
export function isLapsed(daysSinceLastActivity: number): boolean {
  return daysSinceLastActivity >= MAINTAIN.lapseDays;
}

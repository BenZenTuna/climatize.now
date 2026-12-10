"use client";

// The last plan this browser showed, kept in localStorage so the app still has something
// useful with no connection (a traveller without mobile data). It is the same data the
// screen already showed — it never leaves the device, and "Start over" deletes it.
//
// Safety rule for using it: a copy from TODAY, for the same place, may be shown — clearly
// marked with the time it was saved. A copy from an earlier day may NOT be shown as
// today's plan: without live weather the safety overlay can't confirm today is safe, so
// the offline screen withholds heat exposure instead (same fail-safe as decisions D40).

import { SNAPSHOT_KEY, type AppState } from "./store";
import type { ProgramView, TodayView } from "./client-program";
import { localDateKey } from "./goal";

export interface PlanSnapshot {
  savedAt: string; // ISO timestamp
  dateKey: string; // local YYYY-MM-DD the plan was for
  placeKey: string; // "lat,lon" of the place
  programDay: number;
  view: TodayView;
  program: ProgramView | null;
}

function placeKey(state: AppState): string {
  return `${state.current.lat.toFixed(3)},${state.current.lon.toFixed(3)}`;
}

export function saveSnapshot(state: AppState, view: TodayView, program: ProgramView | null): void {
  try {
    const snap: PlanSnapshot = {
      savedAt: new Date().toISOString(),
      dateKey: localDateKey(new Date()),
      placeKey: placeKey(state),
      programDay: view.programDay,
      view,
      program,
    };
    window.localStorage.setItem(SNAPSHOT_KEY, JSON.stringify(snap));
  } catch {
    // storage full or unavailable — offline fallback just won't have a copy
  }
}

export function loadSnapshot(): PlanSnapshot | null {
  try {
    const raw = window.localStorage.getItem(SNAPSHOT_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw) as PlanSnapshot;
    return s?.view?.plan && s.dateKey ? s : null;
  } catch {
    return null;
  }
}

/** A copy that may stand in for today's plan: saved today, for the place the plan is for. */
export function isUsableToday(snap: PlanSnapshot, state: AppState, now = new Date()): boolean {
  return snap.dateKey === localDateKey(now) && snap.placeKey === placeKey(state);
}

/** "7:02am" / "Mon 6:15pm" — when the copy was saved, for the offline banner. */
export function savedAtLabel(snap: PlanSnapshot, now = new Date()): string {
  const d = new Date(snap.savedAt);
  const time = d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }).replace(" ", "").toLowerCase();
  if (snap.dateKey === localDateKey(now)) return time;
  return `${d.toLocaleDateString("en-US", { weekday: "short" })} ${time}`;
}

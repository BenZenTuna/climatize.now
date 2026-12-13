# Architecture Map

The current high-level shape of the system. Keep this accurate as the system grows.

## Big picture

climatize.now is a **fully client-side, static web app** — public, anonymous, with **no accounts
and no server-side storage**. Everything the visitor enters (goal, locations, health
answers, daily logs) lives only in their **browser** (`localStorage`). The plan engine runs
in the browser, and weather is fetched directly from Open-Meteo by the browser, so no
personal data — not even location — ever reaches a server. This is the privacy backbone and
the GDPR-minimizing posture the owner wants. `pnpm build` emits a static `out/` folder for
any CDN.

```
                         ┌───────────────── the user's browser ─────────────────┐
                         │                                                       │
   Open-Meteo  ◀── fetch ── lib/weather/open-meteo.ts  (geocode, forecast)       │
  (no API key)            │            │                                          │
                         │            ▼                                          │
                         │   PHYSIOLOGY CORE (lib/physiology) — pure, 51 tests    │
                         │   heat-math · acclimatization · plan-engine            │
                         │   ┌───────────────────────────────────────────────┐   │
                         │   │ SAFETY OVERLAY (safety.ts) — sits ABOVE, wins  │   │
                         │   └───────────────────────────────────────────────┘   │
                         │            │                                          │
                         │   lib/client-program.ts  (buildTodayView,            │
                         │   buildProgramView — adaptation replayed from logs)   │
                         │            │                                          │
                         │   lib/store.ts  ◀── localStorage (the only storage)   │
                         │            │                                          │
                         │   app/* Client Components (onboarding/today/plan/log)  │
                         └───────────────────────────────────────────────────────┘

   Hosting = a CDN serving static files from `out/`. No server, no database.
```

## Why it's shaped this way

- **Physiology core is pure** (no I/O): deterministic, unit-tested, auditable, and it runs
  unchanged in the browser. The valuable, safety-critical logic never moved.
- **Safety overlay is its own module**, applied as a gate over any proposed plan.
- **State lives in the browser only.** No server means nothing to breach, the lightest
  regulatory footprint, and trivially cheap global hosting.
- **Adaptation is derived, not stored:** `client-program` replays the saved logs to get the
  running adaptation total, so we never persist computed plans.

## The daily loop (data flow)

0. `/` (front page) runs the anonymous quick check; a saved plan sends the visitor to `/today`.
1. Onboarding (3 steps; goal derived in `lib/goal.ts`) writes the profile (incl. health answers)
   to `localStorage` and resolves the origin baseline once.
   `/today` first picks the phase from the saved state alone (`programPhase`): PRE_TRIP (prep plan
   at home, `pretrip.tsx`), WELCOME_BACK (away ≥7 days), PROGRAM, or MAINTAIN (keep-it mode).
2. `/today` reads state, fetches live weather in the browser, picks the safest window, runs
   the engine (safety overlay first), and shows the plan. It saves a tiny `history` entry and a
   copy of the view for offline use (`lib/offline.ts`; only reused the same day, same place).
3. `/log` writes the day's feedback to `localStorage` and advances the day cursor.
4. Next `/today` replays the logs → new adaptation total → the plan visibly adjusts.
5. `/plan` projects the whole program forward from the multi-day forecast.

## Directory layout

```
app/                      Next.js routes — all Client Components
  page.tsx                front page: pitch + quick check; saved plan → /today [done]
  returning-redirect.tsx  client half of that redirect (soft navigation)
  check/                  /check page + check-panel.tsx (shared with the front page)
  onboarding/             3 steps: where+situation / health / confirm goal   [done]
  today/                  MAIN page: responsive — mobile stack + desktop bento [done]
    page.tsx                phase router + mobile answer-first layout (<lg) + DesktopToday (lg+)
    answer.tsx              the phone's answer card + Plan/Weather/Progress tabs
    chrome.tsx              header (units, settings), warning signs, disclaimer
    status.tsx              offline banner, log-yesterday, program-complete, pre-trip note
    welcome-back.tsx        after ≥7 days away
    offline.tsx             no weather and no usable saved plan
    pretrip.tsx             the at-home prep plan before travelling
    desktop.tsx             desktop page (lg+): answer panel, then sections Session /
                            Conditions / Progress / Program / Warning signs
    desktop-ui.tsx          its building blocks (section heading, verdict band, stat strip,
                            gauge tiles, steps, get-ready, rest-of-day, tonight, warning signs)
    desktop-charts.tsx      adaptation curve, program bar chart + day detail, marker trends
    sidebar.tsx             desktop left rail: check-in button, section nav that follows
                            the scroll, program meter, settings actions
    heatwave.tsx            HEATWAVE_READY persona screen (prepare / cope / all-clear)
    shared.tsx              SAFE palette + plan chrome shared by both layouts
  change-cities/          settings: update destination/origin, KEEP progress [done]
  plan/                   redirect → /today (program merged into Today)      [done]
  log/                    daily self-report (client form)                    [done]
  program-list.tsx        "Your program" section + expandable day rows       [done]
  layout.tsx              shell + privacy footer                             [done]
lib/
  store.ts                localStorage state + useAppState hook + sign-up hand-off [done]
  offline.ts              today's saved plan copy (climatize.lastView.v1)
  goal.ts                 situation → persona, default units, local dates
  client-program.ts       browser builders (today + program), adaptation     [done]
  units.ts                °C/°F display + persona labels                      [done]
  physiology/             pure domain core (+ __tests__/, 51 tests)          [done]
    constants.ts            named safety thresholds + persona/ramp params
    heat-math.ts            heat index, wet-bulb, WBGT
    safety.ts               the overlay (env gates + screening tiers)
    acclimatization.ts      gap, ramp, decay, feedback scoring
    plan-engine.ts          persona-aware plan generator
    heatwave.ts             heatwave mode: detect → prepare (sauna/bath) → cope
    maintenance.ts          keep-it rhythm after the program, lapse
    pretrip.ts              pre-trip calendar + bath/sauna dose + gating
  weather/
    open-meteo.ts           geocoding + single & multi-day forecast (browser) [done]
next.config.ts            output: "export" (static site)                     [done]
```

## Storage shape (`localStorage` key `climatize.state.v1`, migrated from `baseheat.state.v1`)

`AppState` = persona · units · origin{label,lat,lon,band,baselineHeatIndexC} ·
current{label,lat,lon} · screening · tripEndISO · startISO · currentDay ·
logs{day→feedback} · history{day→{target,intensity,safety,feelsLike}} · optional:
arrivalDate (pre-trip, local YYYY-MM-DD) · preTripLog{date→{done,unwell}} · completionAck ·
resumedDay. Separate keys: `climatize.lastView.v1` (today's plan copy, offline) and, in
sessionStorage, `climatize.handoff.v1` (the place from the front page, for sign-up). The service
worker (`public/sw.js`, cache `climatize-v2`) caches the app's own pages and files only.

There is **no server, no database, and no `WeatherSnapshot`/Prisma anymore** (removed in the
client-side re-architecture — see `decisions.md` D21).

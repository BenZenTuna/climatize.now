# Decisions Log (append-only)

Significant architectural & product decisions, with reasoning, so future sessions
don't relitigate or silently reverse settled choices. Newest at the bottom.

---

## 2026-06-26 — Initial architecture & stack

**D1 — Single Next.js (App Router) + TypeScript app.**
One codebase serves both the UI and the server-side logic, so there is a single thing
to run and maintain across many sessions. TypeScript guards against whole classes of
errors. Version: Next 16.2.9, React 19.2.4.

**D2 — SQLite via Prisma 7 + the libSQL driver adapter (`@prisma/adapter-libsql`).**
A single local `dev.db` file — no database server to install, and health-screening
data never leaves the machine. Chose the **libSQL** adapter over `better-sqlite3`
because libSQL ships **prebuilt binaries** (no native compilation, which can fail on a
fresh machine). Gotchas discovered and encoded:
- The adapter class is `PrismaLibSql` (note the casing — not `PrismaLibSQL`).
- Prisma 7 puts the datasource URL in `prisma.config.ts` (reads `DATABASE_URL`), not in
  `schema.prisma`. `file:./dev.db` resolves from the **project root** (where
  `prisma.config.ts` lives), so the db lands at `./dev.db`.
- `lib/db.ts` resolves the file to an absolute path from `process.cwd()` so the CLI and
  the runtime adapter always agree on the same file.
- Verified end-to-end (create/count/delete) on 2026-06-26.

**D3 — Open-Meteo for weather.** Free, **no API key / no signup**, and returns
temperature, relative humidity, AND `apparent_temperature` directly — exactly the
physiology inputs we need. Its geocoding endpoint turns a place name into coordinates,
also free. Keeps the prototype instantly runnable for a non-technical owner.

**D4 — Rules-based plan engine, NOT machine learning (per brief §3).** A transparent set
of pure, tested functions is safer, explainable to users, and auditable. Revisit only
with a recorded decision here.

**D5 — Physiology is pure functions; the safety overlay is a SEPARATE layer above the
plan engine.** The engine *proposes*, the safety layer *disposes*. Modeling safety as its
own gate (not woven into plan generation) guarantees it can always win and is independently
testable. (Brief §4: the overlay is never bypassable.)

**D6 — No authentication / single profile for v1.** Simplest honest path to prove the
daily loop. Accounts/multi-user is a later decision (the schema already allows many rows).

**D7 — Units: store everything in °C internally; display °C with a °F toggle.** One
internal unit keeps the physiology unambiguous; display conversion is a thin layer.

**D8 — Origin baseline = the origin location's recent conditions as a proxy** for "what
the body is used to," with a manual qualitative override (COOL/TEMPERATE/WARM/HOT_HUMID).
Flagged for the owner in `open-questions.md` — it's a modeling simplification.

**D9 — JSON payloads stored as `String` columns (JSON.stringify/parse in code); enum-like
fields stored as `String` with allowed values documented + enforced in TS/Zod.** SQLite
lacks native enums and has uneven JSON support across tooling; this is the portable choice.

**D10 — `prisma db push` (not migrations) for v1.** Faster schema iteration during the
prototype. Switch to `prisma migrate` before any real/multi-user deployment.

**D11 — Generated Prisma client lives in `lib/generated/prisma/` (out of the `app/`
routing tree) and is imported by relative path.** Keeps Next's router from ever treating
generated files as routes, and relative imports resolve identically in Next, Vitest, and
`tsx`. Entry file is `client.ts` (Prisma 7's new `prisma-client` generator).

---

## 2026-06-26 — Building the loop (Phase 3)

**D12 — The program day is a cursor (`Profile.currentDay`), advanced when the user logs.**
Real calendar days would make the "see tomorrow adjust" loop un-demoable in one sitting, so
each log saves feedback then advances the cursor; the next Today view regenerates from live
weather. The running adaptation total is chained through `DayPlan[D-1].adaptationDays` (which
does NOT yet include log[D-1]), so day D applies yesterday's delta exactly once — no
double-counting. Real-calendar handling and missed-day decay surfacing are a later choice.

**D13 — Geocoding tolerates "City, State/Country".** Open-Meteo matches plain place names,
so `geocode()` searches the first comma-segment and uses the rest to disambiguate among
matches. Without this, "Phoenix, Arizona" / "Austin, Texas" return nothing — a constant
real-world failure. (Found via browser E2E.)

**D14 — Next server actions require a matching `Origin` header (CSRF protection).** Relevant
if we ever proxy/forward to the app or script form posts. Real browsers send it automatically;
hand-crafted POSTs must include it. Not a code change — a note for future integration work.

**D15 — `intensity: "REST"` with minutes > 0 means PASSIVE heat exposure (no exertion),** a
valid gentler mode (brief §3). Reserved `REST` + 0 min for true rest days. Copy reflects this
("passive heat exposure") so a reduced day never reads as "X min of light activity" at REST.

---

## 2026-06-29 — Tuning the plan & safety logic (owner-requested)

**D16 — Ramp redesigned to start at a meaningful dose and reach the real stimulus.**
The first version started everyone at ~13 min and stayed low for days — too timid to
provide the ~60–90 min core-temperature stimulus the science calls for. New model: each
persona has a FULL daily dose (ACCLIMATIZER 75 / LEARN_TO_SWEAT 60 / VACATIONER 35 min) and
a ramp length in adaptation-days (8 / 14 / 4). Day one starts at a gap-scaled FRACTION of
the full dose (60% for a tiny gap → 30% for a huge gap), then climbs to full over the ramp,
with a bigger gap also stretching and flattening the early climb. Net effect (gap 4°C
acclimatizer): 42→49→65→75 over ~8 days — gentle but genuinely adapting. Params are named
in `constants.ts` (`PERSONA_PROGRAM`, `RAMP`). Safety caps still override on caution days.

**D17 — Screening now escalates on COMPOUNDING combinations, not just single flags.**
A lone risk factor is ELEVATED; HIGH now triggers on a major condition (heart/kidney/
pregnancy), OR ≥2 heat-relevant meds, OR a heat-relevant med combined with an age-extreme/
other condition. Rationale: an older adult on a diuretic (dehydration + blunted
thermoregulation) is far higher risk than either factor alone implies. Reasons text says
when the escalation was due to a combination.

**D18 — Safety thresholds reviewed and kept (not changed).** Heat-index hard stop at 39.4°C
(NWS "Danger"), wet-bulb hard stop 28°C (conservative vs. the ~31°C empirical / 35°C
theoretical limits, since users may be vulnerable), WBGT 31°C (black flag). The three metrics
are complementary (wet-bulb catches humid danger, heat index catches dry-hot danger, WBGT
the exertional combination), so the OR logic is intentional. Still flagged for clinician
review (open-questions Q1).

---

## 2026-06-29 — Multi-day projected program (`/plan`)

**D19 — Future days are PROJECTIONS, computed and clearly labelled as such.** The program
view (`lib/projection.ts`) lays out the whole program: past = stored actuals, today = live,
future = projected. Projection assumes the user completes each day and advances ~+1
adaptation-day/day (`PROJECTED_DAILY_GAIN`), and uses the real multi-day forecast for each
day's safest-window conditions (so a hotter forecast day correctly caps the dose / flags
"go gentle"). Beyond Open-Meteo's 16-day horizon, days fall back to the last forecast day's
conditions, marked "typical". The UI states plainly that future days change with progress,
weather, and feedback. Rationale: the owner wanted to *see the shape* of the program without
implying the future is fixed.

**D20 — The `/plan` page does triple duty.** Rather than three separate screens, the program
view carries the multi-day plan, the per-day heat outlook (GOOD/TOUGH/SHELTER from the
weather), AND progress/history (adaptation meter + past days with how-you-felt). Fewer
screens, one coherent story. Today ↔ Full-plan nav lives in `app/nav.tsx`.

---

## 2026-06-29 — Re-architecture: fully client-side, zero server storage

**D21 — The app is now fully client-side; the server stores and processes NOTHING.**
The owner is taking this public (own domain, worldwide) with **no logins and no personal-data
collection** to stay out of GDPR/regulatory scope. Since health-screening answers are the
most sensitive category of data, the design is privacy-by-design: **all state lives in the
visitor's browser (`localStorage`), the pure engine runs in the browser, and weather is
fetched straight from Open-Meteo by the browser** (confirmed CORS `*`), so even location
never touches us. `next.config.ts` uses `output: "export"` → `pnpm build` emits a static
`out/` folder hostable on any CDN. New: `lib/store.ts` (state + `useAppState` hook) and
`lib/client-program.ts` (browser builders; adaptation derived by REPLAYING stored logs, so
no plans need persisting). Pages are now Client Components that guard on a `ready` flag to
avoid hydration mismatch.

  **This SUPERSEDES:** D2 (Prisma/SQLite/libSQL — removed entirely), D6 (single server
  profile → per-browser state), D9/D10/D11 (Prisma schema/migrations/generated client — gone).
  The physiology engine + its 51 tests are unchanged. Removed deps: `@prisma/*`,
  `@libsql/client`, `prisma`, `zod`, `tsx`; removed files: `prisma/`, `lib/db.ts`,
  `lib/program.ts`, `lib/projection.ts`, `app/actions.ts`, `lib/generated/`.

  **Tradeoffs (accepted, inherent to "no logins"):** data is per-device (no cross-device
  sync; clearing the browser wipes history). Keep the "wellness not medical advice" framing
  prominent; a short privacy/terms page + a legal sanity-check are still advisable before
  launch (open-questions Q2).

---

## 2026-06-29 — Bugfix: the heat "gap" was measured at the wrong moment

**D22 — The origin↔current GAP is measured at the day's PEAK heat, compared like-for-like
against the origin's typical daily peak.** Bug (reported by owner, Karlstad→Slivo Pole): the
engine timed exposure to the cool morning window and then computed the gap from THAT cool
value (~21°C) vs the origin's single current reading — so a 37°C destination looked "close to
what your body is used to," gave a wrong rationale, and an over-aggressive 45-min day-1 dose.
Fixes:
- `generateDayPlan` takes `currentHeatIndexForGapC` (the day's peak) for the gap; exposure
  conditions/safety still use the cool window. (Karlstad→Slivo Pole now: gap ~13°C, "big
  jump", 30-min gentle start.)
- `resolveOriginBaselineHeatIndexC` now uses the origin's **average daily peak** over 3
  forecast days (not one current snapshot); band values bumped to daytime-peak levels.
- Program/Today now **display the day's peak feels-like** (e.g. 38°C), not the cool window.
- `buildTodayView` uses one multi-day fetch + a shared `pickUpcomingWindow` (never a
  passed time) so Today and the program agree on today's minutes AND window label.
- Added a Today note when it's dangerous *right now* but the plan is timed for a cooler
  window ("It's very hot right now — your plan is timed for {window}"). 53 tests (added 2).

---

## 2026-06-29 — Origin baseline from 21-day decay-weighted recent weather

**D23 — The origin baseline is now the home's RECENT ACTUAL weather, not a forecast
snapshot.** `recentOriginBaselineHeatIndexC` fetches the home location's last **21 days**
(Open-Meteo `past_days`) and takes a **decay-weighted average of daily-peak heat index**
(`decayWeightedMean`, ~14-day half-life) — recent days count more, mirroring how heat
acclimatization fades over ~2 weeks. Rationale: heat tolerance is set by the heat you've
lived through over the last few weeks (gained in ~2 weeks, lost in ~2–4), so a recent-weeks
window is the physiologically correct signal AND it automatically captures the season — a
yearly average would be wrong (a Swede is heat-adapted in July, not January) and a single
day is too noisy. Falls back to the qualitative band, then a temperate default. Verified
live: Karlstad → 23.4°C baseline; vs Slivo Pole ~38°C peak → gap ~15°C ("big jump", gentle
27-min start). `decayWeightedMean` is pure + unit-tested (58 tests total). Onboarding now
notes the method. NOTE: baseline is computed once at onboarding (correct — the body's
adaptation is frozen at departure), so existing users must "Start over" to recompute.

---

## 2026-06-29 — Trust pages, PWA, real calendar + trends (owner-picked polish)

**D24 — Trust pages.** `app/how-it-works/` explains the science (heat metrics, baseline,
gap, ramp, safety) with sources; `app/privacy/` states the no-server-data story + a clear
"wellness, not medical advice" disclaimer + brief terms. Footer links from every page.
Plain server components (statically exported).

**D25 — Installable PWA, static-export friendly.** Flame icon: `app/icon.svg` (favicon) +
PNGs (`public/icon-192/512/maskable.png`, `app/apple-icon.png`) rendered once via headless
Chromium (no image-lib dep). `public/manifest.webmanifest` (static JSON, linked via layout
metadata — robust under `output: export`, unlike a dynamic `manifest.ts`). Service worker
`public/sw.js` is **network-first, same-origin only** (so live weather/geocoding always hit
the network and never get staled), registered **production-only** by `app/sw-register.tsx`
(keeps dev clean). theme-color + Open-Graph added.

**D26 — Program day is derived from the real calendar.** `currentProgramDay(state)` =
days since `startISO` + a test-only `state.dayOffset`. This SUPERSEDES the advance-on-log
cursor (D12): logging no longer advances the day, so genuinely skipping calendar days now
registers as missed days (decay) via the log replay. A **dev-only** "Simulate next day"
control (excluded from the production build via `process.env.NODE_ENV`) bumps `dayOffset`
so the loop is still testable in one sitting. Adaptation is still derived by replaying logs,
so no migration needed; the old `currentDay` field is simply ignored. Added
`app/progress-trends.tsx` (sparklines of the self-report markers over logged days).

---

## 2026-06-30 — Merged safety/window card, rest-of-day recovery, science review

**D27 — Three owner-requested changes from a Today-screen screenshot.**

*(a) The safety verdict and the go-outside window are now ONE card.* The old design
stacked an amber "very hot right now…" note above a separate green "TODAY'S HEAT SAFETY"
card; the owner found the caption unclear as its own field and wanted the time window shown
clearly. The merged card (`app/today/page.tsx`) leads with the plain-language verdict
(Good to go gently / Caution / Stop), then shows a **prominent, safety-coloured "Best window
to be outside"** chip (sun/moon + the window label), and folds the "it's hot right now —
that's why your session is timed for the cooler window" sentence inside it. The window chip
only shows when there's an active session (HARD_STOP days have no go-time, by design).

*(b) Rest-of-day recovery guidance is a first-class part of every plan.* Rationale is
physiological: acclimatization is driven by the daily heat *dose* (the timed session), not
by 24/7 exposure — so after the session the right thing is to recover and avoid extra heat
strain (supports plasma-volume restoration, sleep, and heat-illness prevention in peak
hours), and recovering somewhere cool/AC does NOT undo adaptation. New pure module
`lib/physiology/recovery.ts` (`restOfDayGuidance`) tiers the remaining-hours peak feels-like
into MILD/WARM/HOT/EXTREME and returns **with-AC vs without-AC** advice + a recovery note.
The without-AC advice is keyed to AIR temperature via a new constant
`FAN_INEFFECTIVE_AIR_TEMP_C = 35°C` (~95°F): above it a fan no longer reliably cools and can
speed dehydration, so the advice switches to wetting the skin / cool showers / seeking a
cooler space rather than a fan alone (CDC/EPA/WHO; Jay et al.). `client-program.ts` computes
the remaining-hours peak (feels-like + air temp) and a "hot until ~Xpm" label and adds
`restOfDay`/`restOfDayPeakFeelsLikeC` to `TodayView`.

*(c) Scientific review — scope chosen by the owner: "recommendations + recovery".* We
**kept** the validated safety thresholds (D18) and the dose/ramp numbers (D16) — both are
already evidence-based and explicitly pending clinician sign-off (Q1), so churning them
adds risk without clear benefit. The science-led *changes* are: the recovery model above;
the post-session step is now **active** cooling (shade/AC, cool drink, water on skin), which
the literature supports for faster core-temp recovery; and the science is now documented with
sources on `app/how-it-works/` (new "After your session" section; added Périard et al. 2015
and CDC/EPA/WHO fan guidance). One genuine refinement is parked as **Q5**: self-reported
sweat response is collected but not yet used in feedback scoring, even though earlier/freer
sweating is a real adaptation marker.

This change touches only copy, the additive recovery model, and the Today UI — the
safety overlay and the tested acclimatization core are unchanged. 64 tests pass
(6 new in `recovery.test.ts`); tsc + static export clean.

---

## 2026-06-30 — Rebrand: BaseHeat → climatize.now

**D28 — The product is now "climatize.now" (the owner's purchased domain).** Renamed
across every user-facing surface (the `<Brand/>` wordmark — ".now" set in orange-500, flame
logo kept; page titles, descriptions, OpenGraph, Apple web-app title; the how-it-works and
privacy copy; and the PWA manifest name/short_name) and internal identifiers (`package.json`
name → `climatize-now`; service-worker cache → `climatize-v1`, whose existing activate
handler deletes the old `baseheat-v1` cache automatically).

**The localStorage key changed `baseheat.state.v1` → `climatize.state.v1`, WITH a one-time
migration** (`LEGACY_KEYS` in `lib/store.ts`): `loadState` copies any legacy value into the
new key and removes the old one; `clearState` clears both. Rationale: the entire app lives in
localStorage (D21), so renaming the key without migrating would silently wipe every existing
user's goal/locations/health answers/logs — unacceptable for a rebrand. The migration makes
it lossless. Keeping the legacy key name in code (as a migration source) is deliberate.

Historical entries in `memory.md`/`decisions.md` keep the old "BaseHeat" name as a matter of
record; only current-state docs (`CLAUDE.md`, `architecture.md`) were updated. The flame
icon, theme color (#ea580c), and all physiology/safety logic are unchanged.

---

## 2026-06-30 — Plain-language heat note (de-jargoned the caution copy)

**D29 — User-facing safety copy describes the heat in plain words, not raw metrics.** The
caution card's "Heat note" used to dump the three internal metrics ("wet-bulb 23.3°C is high;
heat index 31°C is in the Extreme-Caution range; WBGT 25.1°C is elevated"). The owner (the
target user — non-technical) couldn't understand it, and it had two real flaws: (1) those are
the *exposure-window* values, which clashed with the hero's "feels like 40°C" (now) with no
explanation, and (2) "31°C is in the Extreme-Caution range" was inaccurate — 31°C is below the
NWS Extreme-Caution band (32.2°C) and was flagged only because a HIGH-risk screening *tightens*
the gates by 3°C.

Fix: `evaluateEnvironment` now returns a single plain-language `summary` (e.g. "it still feels
about 31°C and the humidity makes it harder for your body to cool down") alongside the
technical `reasons` (kept for transparency/debug but no longer shown). Humidity is named only
when wet-bulb or WBGT is the trigger. `SafetyAssessment` carries `environmentalSummary`. The
plan engine anchors it to the planned window — "Heat note: even in your {window} window,
{summary}." — so the window's feels-like clearly differs from "right now"; the same summary
feeds the rationale and the hard-stop cautions. Removed the inaccurate "Extreme-Caution range"
wording and an adjacent contradictory phrase ("X minutes of *rest* activity" → "passive heat
exposure"). Thresholds, tiers, doses and the safety gating are all unchanged — this is copy
only. Tests in `plan-engine.test.ts` lock in that the note stays jargon-free (66 tests pass).

---

## 2026-06-30 — "Good window" detection made tight, honest, and consistent

**D30 — The good-window picker hugs the genuinely-cool hours, shows an honest temp
range, and the safety verdict is anchored to that window's warm edge.** The previous
`findGoodWindows` defined a "viable" hour as merely *not a hard stop* (heat index < 39.4°C),
so on any normal summer day the whole morning (5–11) and evening (17–22) filter range formed
one block — the window never narrowed and always read as the fixed "5–11am / 5–10pm". It then
displayed the **single coolest hour's** temperature (e.g. 10pm's 29°C for a 5–10pm window),
which understated a multi-hour window so badly it looked like a made-up number, and the green
"go gently" verdict was computed at that same lone coolest hour — so it disagreed with the
wide window the card displayed. (Owner reported all three on a Slivo Pole heatwave day.)

New model (in the weather/orchestration layer; the safety overlay and the tested physiology
engine are NOT touched, and no thresholds change):
- A `coolBlock` anchors on the period's coolest non-hard-stop hour and grows over consecutive
  clock hours while each stays within `WINDOW_COMFORT_BAND_C` (3°C, new named constant) of that
  coolest hour, OR below the comfortable floor (`HEAT_INDEX_BANDS_C.CAUTION`, 26.7°C). Effect:
  **hot days narrow to the real cool stretch** (e.g. 9–10pm), while **genuinely mild days keep
  the whole comfortable period** (the floor prevents needless tightness). `WindowDisplay` now
  carries `feelsLowC`/`feelsHighC` (the block's coolest→warmest heat index — an honest range)
  and `level` (the worst safety level across the block).
- `pickWindowAnchor` replaces `pickSafestWindow` as the plan's anchor (today via
  `pickUpcomingWindow`, future days via `fetchMultiDayForecast`). It evaluates the plan at the
  best window's **warm edge** — the hottest moment one would actually be active in the
  recommended window — so the verdict and dose are honest to the window rather than to a
  cherry-picked coolest hour. Green now appears only when the *entire* recommended window is in
  the safe band; otherwise it correctly shows Caution. This is slightly more conservative on hot
  days (intended). It falls back to `pickSafestWindow` (single safest hour) when every candidate
  hour is a hard stop, so the engine can still produce a hard-stop day.
- Display: `fmtTempRange()` (`lib/units.ts`) renders the range and collapses to one value when
  the ends round equal; the Today card and the program-list summary show it, coloured by the
  warm edge. The program-list day temperature is now explicitly labelled **"peak"**.

**Why it's scientifically OK to stay green sometimes:** the verdict describes the *cool
exposure window* (e.g. light activity at ~30°C feels-like late evening), not the day's peak
(which the app still steers away from and contrasts in the "it's very hot right now…" note).
Exercising gently in the coolest, time-capped, hydrated window is the correct way to acclimatize
— so green for an honestly-shown cool window is defensible; green next to a mislabelled hot
window was not. Thresholds remain pending clinician review (Q1/D18). New tests in
`lib/weather/__tests__/windows.test.ts` (9) lock the behaviour in (75 tests total; tsc + static
build clean). Verified live against the real Slivo Pole forecast.

---

## 2026-06-30 — Heat clock (visual day timeline) + program-list mobile layout

**D31 — The Today page gets a visual "heat clock", and the program-list rows are
restructured for mobile.** Two owner-requested changes from a platform review.

*Heat clock (`app/heat-clock.tsx`).* A bar-per-hour view of today's feels-like curve for the
waking hours (5am–11pm): **bar height encodes the feels-like heat, colour encodes the safety
level** (emerald NORMAL / amber CAUTION / red HARD_STOP), past hours are dimmed, "now" is
marked, and the recommended cool window is **outlined in orange**. Tapping a bar shows that
hour's detail (defaults to "now") — works on touch and desktop. It makes the core timing
message visible at a glance: *be active in the cool window, not the midday peak.* The data is a
new `HeatHour[]` `heatTimeline` on `TodayView`, built by `buildHeatTimeline()` in
`client-program.ts` from the same forecast already fetched (no extra network); it reuses the
whole-day `findGoodWindows` to flag which hours are in a window, so the highlight always matches
the window logic. `WindowDisplay` gained `startHour`/`endHour` (set in `blockToDisplay`) to
support the highlight. The clock is **display only** — it reads the safety overlay's verdicts,
never sets them. Placed on Today only for now (future days don't carry hourly data).

*Program-list mobile layout.* The `DayRow` was a single horizontal flex with a `shrink-0` right
cluster that included a long outlook badge ("Good · 5–9am & ~10pm"); on a phone it starved the
left column, wrapping the date ("Wed," / "Jul 1") and crushing the summary. Restructured: the
right side is now a **narrow vertical stack** (max-feels temp · felt emoji · chevron), the date
is `whitespace-nowrap`, the left column is `flex-1`, and the **outlook badge moved to its own
line** under the summary showing **only the verdict word** (`o.label`). This intentionally drops
the window times from the badge — **partially reversing commit c3962a4** ("show time in Good
window badge") — because the summary already lists each window with its honest temp range
(D30), so the badge repetition was both redundant and the cause of the overflow. No information
is lost. 75 tests + tsc + static export all clean.

---

## 2026-07-01 — Today Dashboard visual redesign (imported from Claude Design)

**D32 — The Today page is restyled to the owner's Claude Design mockup (`Today
Dashboard.dc.html`), wired to real data, with no loss of existing features.** The mockup was
read via the DesignSync MCP (project `df9cdc86-417c-4ec1-a156-4e01d50818fb`). Faithful port,
but every value comes from the live engine/forecast, not the mockup's demo numbers.

- **Type system**: Space Grotesk (body) + Space Mono (mono labels) replace Geist, via
  `next/font/google`. Shared class tokens live in `app/dc-styles.ts` so all cards stay
  consistent. The warm background gradient was already a match (globals.css), so it's unchanged.
- **New/rewritten components**: `AdaptationRing` (circular gauge + real stats), `ForecastStrip`
  (7-day heat bars + outlook dots), and the heat clock **rewritten from bars to an area+line
  curve** matching the design (shaded cool windows, 32°/39° threshold lines, NOW marker). The
  bar `HeatHour[]` on `TodayView` became `heatCurve {feelsC[24], windows, nowHour}`.
- **Live °C/°F toggle** in the header (a long-standing gap — units were onboarding-only). It
  writes `state.units`; the Today page renders temperatures from `state.units` (not the
  view snapshot), so toggling is instant and triggers **no re-fetch** (the raw view values are
  °C and unit-agnostic).
- **Wind**: added `wind_speed_10m` to the Open-Meteo `current` call → `nowWindKmh` →
  `TodayView.windKmh`, shown as the hero's 4th stat (km/h, or mph in °F).
- **Ring stats on `ProgramView`** (all real): `daysLogged`, `heatDoseMinutes` (cumulative
  completed exposure), `fullAdaptLabel` (projected date adaptation reaches the persona ramp
  length, at +1 adaptation-day/day), `trend7Pct` (adaptation-% delta vs 7 days ago via
  `adaptationAfter`), and `forecastStrip` (next 7 days' peak feels-like + window outlook).

**Deliberately kept beyond the mockup** (real features the mockup simply didn't show): the
rest-of-day recovery card (D27), the "why today looks like this" rationale, the tap-to-expand
full **program list** (D19/D20, now a `DC_CARD`, its linear adaptation meter removed since the
ring supersedes it), and a Start-over control (moved to a quiet link near the footer). The
safety overlay, thresholds, plan engine, and window logic are untouched — this change is
presentation + two additive data fields (wind, ring stats). Only the Today page adopts the new
layout; other pages inherit only the font. 75 tests + tsc + static build clean; the full data
path (wind, 24h curve, windows, ring, forecast strip) verified live against Slivo Pole.

---

## 2026-07-01 — Settings menu split into two options

**D33 — The gear menu now offers a non-destructive "Change cities" alongside the destructive
"Start from the beginning".** Previously the gear's single "Change program settings" item
called `reset()` immediately — wiping the user's entire program (goal, health answers, logs,
progress) with no confirmation — and dropped them into onboarding. For a traveller who simply
moved to a new city mid-trip, that meant losing all of their adaptation history just to repoint
the plan. Now:

- **Change cities** (`/change-cities`) is the everyday, non-destructive path. It updates the
  **destination** (`state.current`, required) and optionally the **home/origin**, and **keeps
  everything else** — persona, units, screening, trip dates, `startISO`, `dayOffset`, `logs`,
  and `history` — via a plain `{...state, current, origin}` merge. Because `startISO`/logs are
  preserved, the program day and the replayed adaptation total carry straight over to the new
  city's heat.
- **The origin baseline stays frozen** (upholding **D23**: the body's adaptation reference is
  fixed at departure) *unless the user actively edits the home field*. The form seeds both
  location fields from stored state; on submit it only re-runs `resolveOriginBaselineHeatIndexC`
  when the origin text or climate band differs from what was seeded. So the common case (change
  destination only) never disturbs the baseline, while a genuine correction/relocation still
  can. Clearing the home field is a no-op (never wipes an existing baseline).
- **Start from the beginning** keeps the old full-wipe behaviour but now behind an **inline
  confirmation** ("Erase everything? … can't be undone"), since it destroys health answers and
  progress. It still calls `reset()` → `/onboarding`.

Scope: UI + a non-destructive state edit only. The physiology engine, safety overlay, thresholds,
and window logic are untouched (the new route reuses `PlaceInput` and the existing
`resolveOriginBaselineHeatIndexC`). tsc + 75 tests + static build clean; the field-preservation
and frozen-baseline behaviour were proven with a standalone merge simulation (dev-env has no
browser driver for a full click-through).

---

## 2026-07-01 — Today Dashboard desktop layout (responsive `/today`)

**D34 — The Today page is now responsive: the existing mobile layout below `lg`, and a
sidebar + 12-column bento dashboard at `lg` and up.** The owner imported a second Claude Design
file (`Today Dashboard - Desktop.dc.html`, same project as D32, read via the DesignSync MCP) and
asked to implement the desktop version. Chosen shape and reasoning:

- **Responsive enhancement, not a separate route.** `/today` renders BOTH layouts from one
  component: the current mobile JSX wrapped `lg:hidden`, and a new `<DesktopToday>` wrapped
  `hidden lg:block`. Both consume the SAME `TodayView`/`ProgramView` (one fetch, one engine run)
  and the same `units`/handlers, so there is exactly one data path and the two layouts can never
  disagree. A `<lg`/`≥lg` CSS toggle (not a JS media query) avoids hydration/flash issues.
- **DRY where identical, faithful where different.** The safety-palette + plan chrome
  (`SAFE`, `INTENSITY_LABEL`, `ADJUST`, `windLabel`, `PlanPill`, `RecognitionList`) moved to
  `app/today/shared.tsx` and are imported by both layouts (the mobile markup is byte-for-byte
  unchanged — verified). Self-contained chart/data components (`HeatClock`, `ProgressTrends`)
  are reused as-is; `AdaptationRing` got a `stacked` variant and `ForecastStrip` a `rows`
  variant for the bento cells. New desktop-only pieces: `Sidebar` (left nav; primary items are
  in-page `#anchor` links since the whole program lives on `/today`), a vertical
  **Live-conditions** card (desktop replacement for the mobile hero stat row), and
  `ProgramCalendar` (the program as a 7-across day-card grid instead of the mobile expandable
  list — both read the same `ProgramView.days`).
- **Functional parity preserved.** The mobile gear menu's two actions (D33) survive on desktop:
  **Change cities** and **Start over** live in the sidebar's secondary nav (Start over still
  behind a confirm). Nothing in the physiology core, safety overlay, thresholds, plan engine, or
  window logic changed — this is presentation + two additive component variants.

Verified with real seeded state (Seville, 6 days in, one skipped hard-stop day) via headless
Chromium at 1440 / 1024 / 402 px: the desktop bento renders correctly with live data, the mobile
layout is unchanged, and there are no console errors. tsc + 75 tests + static build clean.

---

## 2026-07-01 — Humidity science: overnight recovery + humidity-aware fan rule

**D35 — Two additive, humidity-focused refinements, chosen after a science review of how the
platform handles humid heat.** Context: the owner asked whether humidity is properly considered
and what to add. The finding was that humidity is *already* central — it enters the heat index,
wet-bulb, and WBGT, all OR-gated in the safety overlay (D18), and it's in the gap/baseline (both
use heat index) and in the plain-language copy (D29). The two genuine, well-evidenced gaps were
**overnight recovery** and the **fan rule**, so both were implemented as additive pure modules +
display, leaving the safety overlay, thresholds, plan engine, and window logic untouched.

*#1 — Overnight-recovery outlook is foresight, not a dose input.* New pure
`lib/physiology/overnight.ts` (`overnightRecoveryGuidance`) tiers the coming night's coolest
hour into COOL/WARM/MUGGY/DANGEROUS from the overnight-min heat index **plus a wet-bulb "muggy"
flag** (`OVERNIGHT_C.MUGGY_WET_BULB = 20°C`, ≈ dew point 20 — the meteorological "oppressive"
line). Rationale: acclimatization and heat-illness recovery depend on shedding heat overnight,
and a high dew point keeps nights warm and sticky so they never cool — a leading driver of
heat-wave harm (warm-night/"tropical night" mortality literature). A warm-but-muggy night is
flagged poor-recovery even just below the caution band, and a `humidDriven` flag distinguishes a
sticky humid night from a merely hot dry one (verified live: Singapore feels-25°C/wet-bulb-23.7 →
MUGGY+humidDriven; Riyadh feels-28.8/wet-bulb-14.6 → MUGGY but not humidDriven).
  **Key scoping decision: it does NOT pre-emptively cut the next day's dose.** Poor overnight
  recovery surfaces the next morning as low sleep-quality/overall-feeling in the daily check-in,
  which the *already-tested* feedback loop (`scoreFeedback`) turns into REDUCE/HOLD. Hard-wiring a
  separate overnight→dose penalty would double-count that and churn the tested acclimatization
  core, so the overnight layer is pure guidance ("tonight won't cool off — prioritise a cool
  sleeping space; if you sleep badly we ease tomorrow for you"). An explicit pre-emptive nudge
  remains available as a future option if the owner wants it (it's the part that touches tested
  code, so it's deferred rather than done silently).
  `client-program.ts` `computeOvernight()` walks forward from "now" to the first upcoming
  night-band run (8pm–7am) off the existing 2-day forecast (no new network) and adds
  `overnight`/`overnightLowFeelsLikeC` to `TodayView`; a shared `OvernightCard` (Moon icon, level
  chip, Humidity badge when `humidDriven`) renders in both mobile and desktop layouts.

*#2 — The fan rule is now humidity-aware.* The single `FAN_INEFFECTIVE_AIR_TEMP_C = 35°C` cut off
fan advice on air temperature alone, which is physiologically backwards for humid heat. Replaced
with a humidity-sliding air-temp limit — `FAN_LIMIT_AIR_TEMP_C {DRY: 35, HUMID: 40}` interpolated
over `FAN_LIMIT_RH_PCT {DRY: 30, HUMID: 60}` by the new pure `fanEffectiveAirTempLimitC(rh)`.
Rationale (Jay et al.; Morris et al., biophysical modelling + trials): a fan keeps cooling to a
*higher* air temperature when the air is humid (moving air still drives evaporation from wet
skin), and stops helping — even adds heat / speeds dehydration — at a *lower* air temperature when
the air is hot and dry, especially for older adults. `RestOfDayInput` gains `peakAirHumidityPct`
(the RH at the hottest-air hour, read together with the temp in `computeRestOfDay`), and the
EXTREME/HOT copy branches on the humidity-aware `fanStillHelps` (humid extreme → keep the fan over
wet skin; dry extreme → fan alone won't help). Verified live: Phoenix 38°C @ 6% RH → limit 35 →
fan dropped; Singapore 29°C @ 74% RH → limit 40 → fan kept.

Docs: `app/how-it-works` "After your session" rewrote the fan detail as temperature×humidity and
added a "nights matter" overnight paragraph, plus two sources (fan biophysical modelling;
warm-night mortality / sleep-in-heat). Scope is additive pure modules (`overnight.ts`, new
`recovery.ts` helper + field) + one display card + copy; the safety overlay, thresholds, plan
engine, acclimatization core, and window logic are unchanged. Thresholds remain pending clinician
review (Q1). 82 tests (+7: 5 overnight, 2 net recovery) + tsc + static build clean.

---

## 2026-07-01 — GoatCounter analytics (`/stats`) — settled integration facts + bugfix

**D36 — The privacy-analytics layer is GoatCounter, site code `climatize`, read via a
browser-direct token call.** The owner hit "No data received" and couldn't find the API token;
the diagnosis surfaced facts worth pinning so they're not re-derived:
- **Site code is `climatize`** (account `climatize.goatcounter.com`), NOT `climatize-now`. The
  app had hardcoded `climatize-now` in `app/layout.tsx` (tracking script) and
  `app/stats/page.tsx` (API); that subdomain was never registered (verified: HTTP 400), so the
  tracker sent pageviews nowhere. Both now use `"climatize"`. If the code is ever changed in
  GoatCounter (Settings → Domain settings → Code), update these two constants to match.
- **API tokens are created under the username menu → API** (`/user/api`), not the Settings
  tabs — the on-page `/stats` instructions were corrected accordingly.
- **The token API is CORS-enabled** (`access-control-allow-origin: *`), so a static, no-server
  site can read stats directly from the browser with the user's token — this is what keeps
  `/stats` compatible with the fully-client-side architecture (D21). No server proxy needed.
- **Response shape:** `GET /api/v0/stats/hits?start&end&daily=true&limit=100` returns `hits[]`
  **per path**, each with a nested `stats[]` of `{day, daily}`, plus an integer `total`. The
  page aggregates `stats[].daily` by day into a site-wide daily series, uses `total` for the
  headline count, and shows "Page views" + "Busiest day" (GoatCounter's token API doesn't give
  a clean per-period unique count from this endpoint, so the old always-0 "Unique visitors"
  card was dropped rather than shown broken).

The token is stored only in the visitor's `localStorage` (`climatize.stats.gc_token`) and sent
only to GoatCounter — consistent with the no-server privacy posture. Owner action required:
redeploy so the corrected tracker is live, then create a read-only token and paste it into
`/stats`. tsc + static build clean.

---

## 2026-07-02 — Pre-launch regulatory/compliance copy pass

**D37 — User-facing copy was reconciled to the truth: a rules-based WELLBEING tool with NO
runtime AI. Copy-only; the engine, safety overlay, and thresholds (D4/D18) are untouched.**
Prompted by an owner regulatory review ("is it safe to publish?" — GDPR / EU / AI Act). The
review found the substance defensible but the *claims* self-contradictory and, in places, false
or liability-increasing. Four fixes:

- **No-AI honesty (the headline fix).** The onboarding disclaimer + acknowledgment called the
  output "AI-generated wellness guidance," which (a) contradicted how-it-works' "No black-box AI,"
  (b) implied a live AI making decisions when the runtime is a deterministic rules engine (D4),
  and (c) *worsened* the legal position — it invites EU AI Act transparency scrutiny for a system
  most likely outside the Act (a fixed, human-/AI-authored rules engine isn't an "AI system" under
  the Act's Recital 12) and throws away the "transparent, auditable" framing that is the app's real
  shield. Now stated consistently (onboarding, how-it-works, about): **no AI runs in the app; the
  rules were designed/programmed with AI during development ("vibe coded"), then fixed and published
  to read in full.**
- **Wellbeing, not a medical device.** Added explicit "general wellbeing tool, not a medical
  device; not intended to diagnose, prevent, monitor, treat, or cure any disease" language (mirrors
  the MDR Art. 2 device definition negatively — the standard way a wellness app positions out of
  scope). "Wellness" → "wellbeing" across surfaces. This **strengthens positioning but does not
  settle the MDR question** — the health-screening-that-caps/withholds-plans feature is exactly what
  could pull it into scope, so an EU regulatory/legal opinion is still required (Q2b; also Q1).
- **"No tracking" → "No personal tracking."** The footer, metadata (×3), OG image, sidebar, and
  how-it-works all claimed "No tracking" while GoatCounter analytics runs in production (D36) — a
  plain misrepresentation. Reworded to "no personal tracking"; the privacy analytics note now reads
  "privacy-friendly, cookieless analytics," and the over-confident "GDPR-exempt / no consent banner
  required" was softened to "we consider it anonymous enough not to need a banner." OG-image badge
  "No tracking" → "Cookieless" (fits the pill; regenerates at build).
- **GDPR imprint + liability realism.** Owner chose: **individual operator (Taner), contact via
  tunas.me/taner, EU-based.** Added a "Who runs this & your data rights" section to privacy (named
  data controller + contact; and that because nothing is stored server-side there is nothing to
  access/export/erase — clearing the browser erases local data). Added a governing-law line (the
  operator's EU country; consumers keep their local mandatory protections) and replaced the blanket
  "no liability for any injury" with the enforceable form ("nothing excludes liability that cannot
  be excluded by law, including for death or personal injury… subject to that, to the fullest extent
  permitted by law…") — EU consumer law voids a blanket personal-injury exclusion, and the 2024 EU
  Product Liability Directive now brings software into strict product-liability scope.

Scope: copy only, across `app/layout.tsx`, `app/privacy/page.tsx`, `app/how-it-works/page.tsx`,
`app/about/page.tsx`, `app/onboarding/OnboardingForm.tsx`, `app/today/sidebar.tsx`,
`app/opengraph-image.tsx`. 82 tests + static build clean. **Unchanged pre-launch blockers (owner
to arrange): clinician sign-off on thresholds (Q1); EU medical-device/regulatory opinion (Q2b). A
country-specific imprint/address may still be needed depending on the exact EU country of
establishment.**

---

## 2026-07-03 — Heatwave mode: a new persona for mild-climate heat spikes

**D38 — `HEATWAVE_READY` is a distinct, phase-driven plan type built as a SEPARATE pure module,
NOT by changing the safety overlay or the ambient plan engine.** Owner asked (brainstorm, Q6) to
design adaptation for people in a mild climate hit by a sudden heatwave, then to build it. The
science says a temperate-zone wave can't be met with a full 7–14 day acclimatization (too little
time), so the mode is two sub-modes switched by the forecast, implemented in a new
`lib/physiology/heatwave.ts` (`detectHeatwave` → `heatwavePreparePlan` / `heatwaveCopePlan`). Key
decisions and why:

- **Detection is ANOMALY-relative to the local baseline, plus an absolute floor.** A day is a
  heatwave day when its peak feels-like is ≥ `HEATWAVE.absoluteFloorC` (30°C) AND ≥ `HEATWAVE.anomalyC`
  (8°C) above the person's local recent baseline. This is self-correcting: the same 42°C forecast reads
  as ONGOING for a cool-adapted local (baseline ~20°C) but NONE for a hot-adapted one (baseline ~36°C).
  Verified live against real Open-Meteo (Oslo mild → NONE; Seville 42°C → ONGOING at baseline 20, NONE
  at baseline 36). Phases: `NONE` / `PREPARE` (a future run of ≥`minRunDays` within `prepareHorizonDays`)
  / `ONGOING` (today already hot, any length — the person needs coping now).
- **PREPARE uses ARTIFICIAL heat, ramped by the countdown (log-free).** In a mild climate there's no
  ambient heat to train in before the wave, so the protocol is a daily post-exercise ~40°C / ~40-min
  hot bath (Zurawlew 2016/2018) or ~20-min sauna (Scoon 2007), ramping from a gentle start toward the
  full dose as `daysUntil` → 1. Progress is derived purely from days-until-wave, so it needs no logs
  or adaptation replay.
- **Screening gates the artificial-heat dose (reusing the untouched overlay).** `heatwavePreparePlan`
  calls `assessScreening`: ELEVATED shortens (`elevatedFactor` 0.7) and cools the bath (40→38°C); HIGH
  WITHHOLDS the hot protocol entirely (`withheld: true`, 0 min) and routes to a clinician + behavioural
  prep — because saunas/hot baths raise core temperature and load the heart. The safety overlay
  (`safety.ts`) and the ambient plan engine (`plan-engine.ts`) are **byte-for-byte unchanged**;
  `generateDayPlan` still runs for the persona (its recognition list, rest-of-day and overnight cards
  are reused), but nothing in it was modified.
- **ONGOING is COPE, not adapt.** `heatwaveCopePlan` gives the evidence-based heat-health actions
  (coolest/cooled space, block sun by day + flush heat at night, wet skin + moving air, drink on a
  schedule, avoid the peak, **check on the vulnerable**), reusing `recovery.ts` + `overnight.ts`. The
  daily safety overlay still governs whether any outdoor activity is safe.
- **origin == current for this persona.** A heatwave user is a local, so the baseline is their CURRENT
  city's own recent climate. Onboarding defaults the origin to the current location when they don't
  name a separate home (they can still set one).
- **UI is a dedicated, responsive `app/today/heatwave.tsx`**, branched from `/today` when
  `view.heatwave` is set; the other personas' mobile+desktop layout is untouched. `buildProgramView`
  and the history-write are skipped for the persona (it has no rolling program/ring). `buildTodayView`
  fetches a longer forecast horizon (`prepareHorizonDays + minRunDays + 1`) so a building wave is visible.

All numbers live in `constants.ts` (`HEATWAVE`, `HEATWAVE_PROTOCOL`, `PERSONA_PROGRAM.HEATWAVE_READY`),
labelled and tunable, and remain **pending clinician review (Q1)** — the sauna/hot-bath
contraindications especially. 94 tests (+12 in `heatwave.test.ts`) + tsc + static export clean; the
forecast→detection path verified live. Cold adaptation (Q6b) stays parked as a possible v2 domain.

---

## 2026-07-03 — Heatwave detection: a wave-robust reference (fixes mid-wave blindness)

**D38a (refines D38) — the heatwave anomaly is measured against the MEDIAN of a long recent window
(a robust "normal daily high"), computed LIVE — not against the frozen decay-weighted adaptation
baseline.** Owner spotted the flaw: if a user opens the app *during* a wave, the recent-weather
baseline (decay-weighted 21-day mean, weighted toward recent days, frozen at onboarding — D23) has
already absorbed the hot days, so the anomaly shrinks and a genuine wave can read as "normal for
here" → phase NONE while the person is standing in the heat. Root cause: that baseline is the right
"what your body is adapted to" for the travel personas, but heatwave *detection* needs a "what's
typical for this place/season" reference, and the two were conflated.

Fix (Option 1, owner-chosen): new `heatwaveNormalHeatIndexC(lat, lon, pastDays=35)` in
`open-meteo.ts` returns the **median** of the last 35 daily-peak heat indices (via a new shared
`pastDailyPeakHeatIndicesC` helper; `recentOriginBaselineHeatIndexC`'s output is unchanged). A
median barely moves for a spike that's a minority of the window, and the longer window makes it
steadier still — so it stays anchored to normal while the person is inside the wave.
`buildTodayView` fetches it in parallel with the forecast for the heatwave persona and passes it
into `computeHeatwave` as the detection reference (falling back to the stored baseline if the fetch
fails). It's computed **live each day**, which is safe *because* the median is spike-robust, and
that also removes the "frozen at a bad moment" problem. In the no-wave case the median ≈ the old
baseline, so normal behaviour is unchanged — only the contamination case is fixed. New pure export
`median`. The travel personas' baseline path and the safety overlay are untouched. 97 tests (+3,
including a decisive mid-wave scenario where the median still flags ONGOING while the decay-mean
reads NONE) + tsc + static export clean; verified live (median lands 1.5–1.9°C below the decay-mean
across Stockholm/Oslo/Seville, with no false positives).

**Onboarding UX follow-up (same session):** the separate "Where is your body used to? (home / origin
climate)" question + climate dropdown are **hidden entirely for the heatwave persona** — they're
travel-oriented and confused users (owner flagged a screenshot). A heatwave user is a local, so the
form now asks only "Which city are you in?" and shows one line ("we compare the incoming heat against
what's normal for your city — no second location to enter"); submit forces the origin to the current
city. This supersedes D38's "defaults origin to current when left blank" (the field no longer shows
at all for this persona). The other personas' location form is unchanged.

---

## 2026-07-04 — Realistic guidance for cool/cold destinations + humidity as its own fact

**D39 — Three fixes after functional testing across similar / hotter / COLDER "test cities": (1) the
heat programme now STANDS DOWN honestly when there isn't enough heat to train, (2) the "window to be
outside" collapses on comfortable days instead of showing mechanical spans, and (3) humidity gets its
own plain-language facts card.** Owner asked to test the platform with different-climate trips and
found the colder-destination guidance nonsensical and the windows robotic; verified by running the
real engine against six synthetic cities.

*What the testing showed (root causes).* For a hot-adapted body sent somewhere cool — e.g. Dubai
(baseline 34°C) → Bergen (peak feels ~12°C) — `gapPenalty()` clamps the negative gap to 0
(`acclimatization.ts`), so the ramp handed out a near-full heat dose; the headline said "build heat
tolerance", the steps said "warm enough to start sweating", and `buildRationale`'s lowest branch said
"the heat here is close to what your body is used to" — all physically impossible in a 12°C city, and
on day ~5 it even ramped UP to "64 min of light–moderate activity in the heat". Separately,
`coolBlock`'s comfort floor (`HEAT_INDEX_BANDS_C.CAUTION`) means every hour of a mild/cold day
qualifies, so the window ballooned to the full "5–11am / 5–10pm" every time (the owner's "mechanic
recommended window"). And humidity — the single most important variable in the app — was only a bare
hero stat with no interpretation.

*(1) Stand-down state (the one change that touches the tested plan engine).* New constant
`HEAT_STIMULUS_FLOOR_C = HEAT_INDEX_BANDS_C.CAUTION` (26.7°C / 80°F). When the day's PEAK feels-like is
below it and it's not a hard-stop, `generateDayPlan` returns a `standDownPlan` (0 heat-minutes, REST)
instead of a ramp dose, with copy that branches on WHY: a negative gap → "it's cooler than your body
is used to — heat tolerance fades gently over ~2 weeks without heat, which is normal; we'll resume on
warmer days"; a small positive gap → "not enough heat to train today". It deliberately gives NO
cold-exposure advice — that's the parked separate domain (Q6b) — it only declines to fake a heat
session when there's no heat. **Owner chose this "stand down honestly" behaviour** (over a gentle-
optional-session or colder-only trigger) knowing it also changes ordinary mild days (below the floor)
at home, not just cold trips. The floor is tunable and joins the other thresholds pending clinician
review (Q1). The safety overlay is untouched (it only ever ADDS restriction; a mild day stays NORMAL).
The existing `plan-engine` test's 24°C "mild" default was below the new floor (so it now correctly
stands down); the default was moved to a genuinely trainable 30°C `warmNormal`, and 3 stand-down tests
were added.

*(2) `timingMatters` — realistic windows.* `buildTodayView` now sets `timingMatters =
dayPeakHeatIndexC >= HEAT_INDEX_BANDS_C.CAUTION` on `TodayView`. When false (the whole day is
comfortable), the Today card and desktop show "Comfortable all day — head out whenever suits you"
instead of the two fixed morning/evening rows, the heat-curve stops shading "cool windows" (it drops
them in `buildHeatCurve`), and the NORMAL safety sub-text is reworded. Genuinely warm/hot days keep the
narrowed windows they already produce correctly. The program-list summary for a 0-minute NON-hard-stop
day now reads "No heat needed — too cool" rather than the misleading "Rest / shelter". Pure display +
one boolean; no threshold or safety change.

*(3) Humidity as its own fact.* New pure module `lib/physiology/humidity.ts` (`humidityFact`, mirroring
`recovery.ts`/`overnight.ts`) turns live RH + wet-bulb into a plain-language "what this means for your
body" fact in four levels — DRY / COMFORTABLE / HUMID / OPPRESSIVE — added to `TodayView` and rendered
as a shared `HumidityCard` (mobile) / inline block (desktop). **Bucket ordering matters and caught a
real bug:** wet-bulb climbs in hot-DRY air too, so keying "oppressive" on wet-bulb alone mislabelled
44°C/20% RH (Dubai-dry) as "Very humid". Fixed by checking DRY (RH < 30) FIRST, then requiring BOTH
high RH (≥ 60) AND a dangerous wet-bulb (≥ `WET_BULB_C.CAUTION`, 25°C) for OPPRESSIVE; the humid tiers
are also gated on it actually being warm (heat index ≥ Caution) so a cold, damp 12°C day isn't called
"humid". Regression test added (`fact(44, 20)` → DRY).

Scope: additive pure modules + one plan-engine branch + display. 115 tests (+18: 7 humidity, 3
stand-down, rest pre-existing) + tsc + static export all clean; the before/after behaviour verified by
running the engine against the six test cities (cold/mild → honest stand-down + comfortable-all-day;
hot-dry → DRY not "humid"; hot-humid → OPPRESSIVE; warm-similar → unchanged narrowed windows). **Not
committed — owner runs /save.**

---

## 2026-07-04 — Safety overlay hardened to fail SAFE on unreadable weather data

**D40 — The safety overlay must never green-light conditions it cannot read; a missing weather
value now fails to HARD_STOP, not NORMAL.** Found during an owner-requested security/robustness
review. Root cause: `evaluateEnvironment` (`safety.ts`) decides via `c.wetBulbC >= gate` (and heat
index / WBGT). Open-Meteo can return `null` for an hourly reading (forecast edges, some locations);
`deriveConditions` turns that into `NaN`, and since **every `NaN >= x` is `false`**, all the hard-stop
AND caution gates were skipped and the function fell through to its final `return NORMAL` — silently
reporting "all clear" for conditions it actually couldn't evaluate. That directly violates the
non-negotiable that the overlay can never be bypassed (it's supposed to fail *safe*). The same
unguarded `NaN` also reached the gap math and the hero ("feels like NaN°C"), because
`fetchForecast`/`fetchMultiDayForecast` read `data.current.temperature_2m` with no finite check
(unlike `fetchCurrentConditions`, which guarded `== null` but not `NaN`).

Fix is defence-in-depth, two layers, no threshold changes:
- **Ingestion (`open-meteo.ts`) keeps NaN out of the engine.** New `conditionsFinite()` +
  `finiteHourlyPoints()` drop any hour whose derived conditions aren't all finite *before* they feed
  day-grouping, peak, window-picking, or the heat curve. New `resolveNow()` builds the current point
  and, if it's non-finite, falls back to the nearest valid upcoming hour; it **throws** ("Weather data
  unavailable") only when the entire response has no usable readings — which surfaces the Today page's
  existing error state rather than a fabricated safety verdict. `nowWindKmh` and `fetchCurrentConditions`
  were also switched to `Number.isFinite` guards.
- **The overlay guarantees it for itself (`safety.ts`).** `evaluateEnvironment` now, as its first
  step, returns `HARD_STOP` (never `NORMAL`) when any of heat-index / wet-bulb / WBGT is non-finite,
  with an honest summary ("we couldn't read the current conditions, so we can't confirm it's safe").
  This holds regardless of caller, so no future code path can reintroduce the bypass. `HARD_STOP`
  (not `CAUTION`) is the correct fail-safe: unknown conditions must withhold activity, not permit a
  capped session. Because the ingestion layer means the engine won't actually receive `NaN` in normal
  operation, the slightly heat-framed hard-stop copy is essentially unreachable; the branch exists to
  guarantee the invariant.

Scope: the safety overlay's fail-safe guard + weather-ingestion guards + 2 regression tests
(`safety.test.ts`). No thresholds, tiers, doses, personas, or window logic changed. 117 tests (+2) +
tsc + static export clean. Other review findings (host CSP/security headers; SRI-pinning the
GoatCounter script; a `postcss` audit bump; validating geocode coordinates) were reported to the owner
and left for a decision. **Not committed — owner runs /save.**

---

## 2026-07-04 — Outdoor-air layer: air-quality + UV advisories (roadmap #5)

**D41 — The Today view gains live air-quality (US EPA AQI) and UV (WHO index) guidance, as an
ADDITIVE ADVISORY layer that never gates the safety overlay.** After the security review the owner
asked for development suggestions; from the roadmap they picked "air quality + UV" and asked to build
it. Rationale for the feature and its boundaries:

- **Why it belongs in a heat app.** A heat-acclimatization session is outdoor exertion: you breathe
  harder (so air pollution matters *more* during a session, not less) and you're in the sun longer.
  These are the two other outdoor hazards that bracket the heat dose, so surfacing them is on-mission
  and expands "is it OK to be outside" beyond heat alone — the reason this was the roadmap pick most
  likely to change how the product is positioned.
- **Advisory, NOT a safety gate (deliberate).** Neither AQI nor UV feeds `evaluateEnvironment` or caps
  the dose. Heat remains the only thing that hard-stops a plan. Wiring air quality into the overlay
  (e.g. "AQI ≥ X withholds the session") is defensible but would be a new hard-stop pathway that needs
  its own clinician/threshold review (Q1) — so it's kept as prominent guidance for now (`advisesCaution`
  / `advisesProtection` booleans let the UI escalate the copy). This mirrors how overnight-recovery was
  scoped (D35): additive foresight, not a change to the tested core.
- **Standard breakpoints, not novel numbers.** `US_AQI_BANDS` (EPA AirNow categories) and
  `UV_INDEX_BANDS` (WHO Global Solar UV Index) are published category boundaries, in `constants.ts`
  with sources. UV is classified off the **day's peak** (`uv_index_max`), because that's what you plan
  around; the current value is carried for context. A genuine synergy is called out in the copy: the
  cooler morning/evening windows the plan already favours are also the low-UV hours.
- **Fails soft, always.** New `fetchAirQuality` hits Open-Meteo's *separate* air-quality API host
  (same no-key, CORS-`*`, browser-direct model — verified live) and returns **null on any error**,
  with every field independently null-guarded; it's fetched in the existing `buildTodayView`
  `Promise.all` with `.catch(() => null)`. So a failed or partial air-quality response leaves the heat
  view completely intact — the cards simply don't render. Upholds D21 (nothing server-side; location
  only ever goes browser→Open-Meteo).

Scope: new pure module `lib/physiology/air.ts` (`airQualityFact` + `uvFact`, 10 tests) + constants +
`fetchAirQuality` + two nullable `TodayView` fields + a shared `AirUvCard` (mobile) / inline desktop
block + a `Haze` icon + a how-it-works section with EPA/WHO sources. The safety overlay, thresholds,
plan engine, acclimatization core, and window logic are untouched. 127 tests (+10) + tsc + static
export clean; API + a live Delhi fact check verified. **Follow-up:** the HEATWAVE_READY persona's own
screen doesn't render these yet (data is on the view). **Not committed — owner runs /save.**

---

## 2026-07-04 — Three roadmap features: instant check, seasonal context, session prep

**D42 — Added a public no-onboarding "instant check" page, a "vs. seasonal normal" context read, and
a "what to wear + hydration" session planner — all additive, reusing the existing pure-module → view
field → shared card pattern, with the safety overlay and plan engine untouched.** The owner shelved
the cold domain, asked for more functionality ideas, and picked these three to build in order.

- **Instant check (`/check`).** A deliberately anonymous front door: no persona, no health screening,
  no stored state. `buildInstantCheck` reuses the same window picker + humidity/air/UV/seasonal facts
  as the Today view, but runs the safety gates **untightened** (there's no screening) and the page says
  so plainly ("general read, not personalised"), then routes to `/onboarding` for a real plan.
  Rationale: the app previously showed *zero* value before a full onboarding — the highest-drop-off
  point. This turns the whole engine into a shareable utility and is the top-of-funnel. It reuses
  `PlaceInput`, `HumidityCard`, `AirUvCard`, `SeasonalCard`, and the `SAFE` palette; entry links were
  added to the footer and onboarding. Uses the browser Geolocation API (no reverse geocoder needed —
  coords are enough).

- **Seasonal context (`seasonal.ts` + `fetchSeasonalNormalC`).** "Today's peak is X° above the
  seasonal normal here." The normal is the mean `apparent_temperature_max` over a ±7-day calendar
  window across the past 5 years, from Open-Meteo's **archive API (ERA5)** — verified CORS-`*`. Design
  choices: (1) **5 small parallel per-year window calls** rather than one huge multi-year range —
  tiny payloads, latency of a single call; (2) **best-effort only** — an `AbortController` 4.5s
  timeout and null on any error, added to the existing `Promise.all`, so it can never delay or break
  the plan (the card simply doesn't render). The band/copy escalate the "unusual heat is the dangerous
  kind" message — the same logic as the heatwave anomaly, now made explicit for the traveller. It is
  **advisory only**; it does not touch the safety gates.

- **Session prep (`session-prep.ts`).** `clothingGuidance` + `hydrationSchedule` turn the plan's
  window conditions + length/intensity into a concrete gear list (keyed to heat, humidity level, and
  the UV advisory) and a pre/during/after fluid schedule with an electrolyte call. Thresholds live in
  `constants.ts` `SESSION_PREP` (sip-schedule > 20 min; electrolytes ≥ 45 min) — guidance, not safety
  gates, but named/tunable and flagged for the same Q1 review; the fluid volumes are general
  ACSM/CDC-informed ranges kept as copy with "drink to thirst / pale-yellow urine" still the real
  target. Rendered as a shared `SessionPrepCard` ("Get ready"), gated on `exposureMinutesTarget > 0`
  (only shown when there's an actual session), on mobile and as a full-width desktop row.

Scope: three additive pure modules + `fetchSeasonalNormalC` + one new page + nullable/derived
`TodayView`/`InstantCheck` fields + shared cards + `Haze`/`Shirt`/`Activity` icons + a how-it-works
source (ERA5). The safety overlay, thresholds, plan engine, acclimatization core, and window logic are
unchanged. 142 tests (+15: 7 seasonal, 8 session-prep) + tsc + static export clean; the air-quality
and archive APIs verified live (Seville seasonal normal 37.1°C from 75 samples). **Follow-ups:** these
render on the standard personas' Today + `/check`, not the HEATWAVE_READY screen; the instant check is
heat-only (no session, so no session-prep card there). **Not committed — owner runs /save.**

---

## 2026-07-05 — Heat-curve chart: readability + cool overnight shading

**D43 — The Today heat-curve was made legible on mobile, and its green "cool window" shading now spans
the overnight/sleeping hours when they stay cool — both DISPLAY-only changes; the safety overlay, plan
engine, thresholds, and the plan's recommended session windows are untouched.** The owner (on a phone
screenshot) reported the chart's text and icons were too small to read temperatures off — only the
32°/39° lines were legible — and asked whether 32/39 are fixed or humidity-dynamic, to make it more
readable, and to shade cool sleeping hours.

- **32/39 are display constants against a humidity-driven curve (no change to their nature).** The two
  dashed reference lines are hard-coded in `heat-clock.tsx` at 32° and 39° — rounded NWS heat-index
  category boundaries (EXTREME_CAUTION 32.2°C/90°F, DANGER 39.4°C/103°F from `HEAT_INDEX_BANDS_C`). They
  are fixed on purpose (standard published categories). What IS humidity-dynamic is everything they sit
  on: the orange curve is the **feels-like / apparent temperature** (humidity already inside it), and the
  **green cool-window bands** are decided by the full safety overlay (heat index + wet-bulb + WBGT,
  OR-gated, plus screening tightening) — so on a very humid day the green shading can stop while the
  orange line is still under 32°. Kept the lines as-is (they're indicative markers, not the decision
  boundary) and explained this to the owner rather than making them move.

- **Readability (geometry rewrite of `app/heat-clock.tsx`).** Narrowed the viewBox from 680×272 to
  **520×250** so each SVG user-unit renders as more on-screen pixels (the chart is still `width:100%`, so
  this is the lever that makes text bigger on a phone without changing layout); bumped every font (hour
  labels 12→14, NOW 12→15 bold, threshold labels 12→13 bold); added a **left temperature axis** (light
  gridlines + labels at round 5°C / 10°F steps, with an adaptive lo/hi that always keeps 32 and 39 in
  view) so a reader can trace any point's temperature, not just the two lines; added a **peak callout**
  on the curve's max (the key "how hot does it get" number); moved the 32/39 labels to the right edge and
  gave them their words ("Caution 32°" / "Danger 39°"); enlarged the sky glyphs ×1.35 and the NOW dot.
  The component is shared by the mobile (`today/page.tsx`) and desktop (`today/desktop.tsx`) layouts, so
  both improve from one change; the unique-`useId`-gradient rule (D-note in memory 2026-07-02) is kept.

- **Cool overnight shading — CHART ONLY.** New exported `coolChartSpans(hours, tightenC)` in
  `open-meteo.ts` scans all 24 hours (including the sleeping hours the plan windows exclude) and returns
  contiguous "cool" spans — an hour qualifies when it is not a HARD_STOP and its heat index is within
  `WINDOW_COMFORT_BAND_C` of the day's coolest hour, or below the comfortable floor. `buildHeatCurve`
  feeds the chart's green bands from this (when `timingMatters`) instead of the waking-hours
  `findGoodWindows`, so the band now continues through the night whenever it stays cool instead of
  cutting off at ~10pm. **The plan's recommended session windows were deliberately NOT changed** —
  `findGoodWindows` and `pickWindowAnchor` still return the waking morning (5–11) / evening (17–22)
  blocks, because the app should not recommend a 3am workout; this change only makes the *chart* honest
  about which hours are genuinely cool. Reason it's safe: it's presentation over the same
  `evaluateEnvironment` verdicts — no threshold, gate, or dose moved.

Scope: geometry rewrite of `heat-clock.tsx` + one new pure exported helper (`coolChartSpans`) + a
two-line swap in `buildHeatCurve`. The safety overlay, plan engine, acclimatization core, screening, and
the recommended-window logic are untouched. 144 tests (+2 in `windows.test.ts`: across-midnight shading
and all-hard-stop → no shading) + tsc + static export clean. Thresholds still pending clinician review
(Q1). **Not committed — owner runs /save.** Redeploy (static export) to ship.

## 2026-12-08 — Life after the program, offline, catch-up logging, answer-first, new front door, pre-trip

**D44 — After the program the app switches to "keep-it" mode; after a long absence it asks what's
true now instead of carrying on.** Heat adaptation decays over ~2–4 weeks without heat but a session
every 2–3 days holds most of it (Pandolf 1998; Daanen, Racinais & Périard 2018). So from the day after
the last program day (`programPhase` = MAINTAIN): a session is due when ≥2 days have passed since the
last completed one (`MAINTAIN.sessionEveryDays`), otherwise the plan is a rest day; an unlogged day
inside a gap < 3 days (`decayAfterGapDays`) does not decay. Rest days only ever LOWER exposure, and the
engine checks hard stop and stand-down before the rest-day branch, so the safety overlay still wins.
Away ≥7 days (`lapseDays`, counted from the last day with a history entry, log or resume) →
WELCOME_BACK; heatwave mode never lapses or finishes. The progress ring now uses the same stretched
ramp as the dose (`effectiveRampDays`), so "fully adapted" can't come before the doses stop rising.
Constants pending clinician review (Q1).

**D45 — Offline, only TODAY's saved plan for the SAME place may stand in; anything older withholds
heat exposure.** Each successful Today saves a copy of the view on the device (`climatize.lastView.v1`).
Without weather the app shows that copy, marked with the time it was saved, only if its date and place
match; otherwise it shows no session, cooling basics and the warning signs. Reason: an old plan was
cleared against old weather; reusing it would bypass the overlay — the same fail-safe as D40. The
service worker precaches the core pages and their static files (app code only; nothing personal) and
never answers a page with a different page.

**D46 — A forgotten check-in can be filled in the next day.** Only yesterday (the plan replays from
logs, so older edits would rewrite history the user already acted on). One-tap presets map to the
existing feedback scale: felt good = completed, feeling 4; it was hard = completed, feeling 2,
exertion 4 (scores as strain → today eases); skipped = not completed (hold). Symptoms need the full
form (`/log?day=yesterday`), so the quick path can never hide a red flag.

**D47 — On phones, Today leads with the answer.** One card with verdict, headline, minutes,
intensity and the cooler windows, then tabs (Plan / Weather / Progress). The warning signs are outside
the tabs and always visible; the disclaimer stays. Desktop keeps the bento (it already led with the
plan).

**D48 — The front page shows value before sign-up, and sign-up works the goal out.** `/` is a static
page with the quick check embedded; a saved plan redirects to `/today` before paint (inline script +
client fallback). The checked place is handed to sign-up through sessionStorage (this tab only; not
the URL, which analytics could record). Sign-up is three steps — Where / Health / Confirm — and the
persona is derived from the situation (`lib/goal.ts`: live here → heatwave mode; moved/staying 2+
weeks → acclimatize; short trip → trip plan; travelling soon → pre-trip, then trip or acclimatize by
stay length), changeable on the confirm step. Units default from the browser language (US etc. → °F).
The disclaimer text and the acknowledgement are unchanged.

**D49 — Pre-trip is a phase before the program, not a new persona.** `arrivalDate` (local date) on
the state; `startISO` = arrival day, so the program starts by itself on arrival. Prep reuses the
heatwave PREPARE protocol (hot bath ~40°C or sauna after easy exercise; Zurawlew 2016, Scoon 2007,
Racinais 2015 consensus) and `assessScreening` unchanged: elevated risk → shorter and 38°C, high risk
→ withheld with "talk to a clinician", unwell → two rest days. Calendar: inside 14 days, alternate
days 14–8, daily 7–2, rest the day before travel. No dose credit carries into the arrival plan — it
still starts gently (a bath is not the destination's heat); only a note says the prep should help.
No prep is suggested when the destination isn't meaningfully hotter (gap < 4°C or below the stimulus
floor).

---

## 2026-12-13 — Desktop Today redesigned into sections with charts

**D50 — The desktop Today page (lg+) is one page in fixed sections, led by an answer panel, with
the sidebar following the scroll.** Owner: the desktop page was scattered and hard to navigate; asked
for a friendlier, more professional and more visual page with graphs. The old bento mixed seven
differently coloured boxes in one column, showed the current weather twice, and put the hourly heat
chart ~1,300px down. Now:
- **Answer panel first** (above the fold at 1440×900): verdict band, today's headline, a strip of
  key numbers (minutes + intensity, best time, peak heat; on a no-session day: none / peak / tonight),
  cautions, the check-in button, and the hourly heat chart beside it (stacked below xl).
- **Then sections, each with a heading:** Your session (steps + get ready) · Conditions & recovery
  (humidity / seasonal / air / UV as gauge tiles, rest of day, tonight) · Your progress (ring +
  adaptation curve + body-marker trends) · Your program (a bar per day, click for that day's plan,
  beside the 7-day forecast) · Warning signs (always on the page).
- **Sidebar:** the check-in button, the section list highlighting the one being read, a small
  program meter. Change cities / Start over (behind its confirm) unchanged.
- **One data addition:** `ProgramView.adaptationSeries` (`adaptationSeries()` in client-program):
  the replayed % per day up to today, then the same +1 adaptation-day/day projection the program
  list and "full adapt" date already use (rounded down, so it never shows 100% before that date).
  Display only. Optional on the type, so a plan saved offline before it existed still renders.
- Engine, safety overlay, thresholds, plan text: untouched; every word shown comes from the view.
  The phone layout is unchanged; the shared heat chart only gained an optional `bare` mode, wider
  axis steps on a tall (cold-day) range, and moves a threshold label left when the NOW readout
  would cover it.


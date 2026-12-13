# Working Log

The running log. First file to read when resuming, last to write before stopping.
Newest entry at the top.

---

## 2026-12-13 — Desktop Today redesign: sections, answer panel, charts (D50)

Owner: the desktop page "is very scattered", asked for better UX, a professional look, and graphs to
help navigate. Rebuilt the desktop layout only (lg+); the phone layout is unchanged (checked at 390).
Committed and pushed at /done on 2026-12-13; **live only after the owner deploys from Coolify**. 172 tests (+3,
`lib/__tests__/adaptation-series.test.ts`), tsc and `pnpm build` clean.

- **New files:** `app/today/desktop-ui.tsx` (blocks), `app/today/desktop-charts.tsx` (AdaptationChart,
  ProgramChart with click-a-day detail, MarkerTrends). `desktop.tsx` and `sidebar.tsx` rewritten.
  `program-calendar.tsx` deleted (replaced by the bar chart). Icons `Calendar`, `TrendUp` added.
- **Data:** `ProgramView.adaptationSeries` via exported `adaptationSeries()`; display only.
- **Heat chart (shared):** optional `bare`; axis step 10°C/20°F when the range is tall; a threshold
  label near the top moves to the left edge when the NOW readout would cover it (evenings).
- **Checked in headless Chromium** on the built site, live weather: Bangkok mid-program (1024, 1280,
  1440, 1920), Stockholm (no session needed), Dubai day 1 (no check-ins), Bangkok keep-it in °F;
  hover readouts on both charts, clicking a day, and the sidebar following the scroll. Page is ~5
  screens at 1440 (was 3.6) but in labelled sections; the answer + hourly chart fit the first screen.
- **Not seen live:** a HARD_STOP day (can't pick the weather); its path shares the no-session code the
  cold run exercised, and the verdict band uses the same SAFE copy as before.
- **Screenshot helper** (session scratchpad, not kept): seeding `climatize.state.v1` with logs AND
  `history` (else past days show 0 min); `SECTION=<id>` screenshots one section.

## 2026-12-08 — Built suggestions 1, 2, 3, 4, 7, 8 from the review (keep-it, offline, log yesterday, answer-first, front page + 3-step sign-up, pre-trip)

Owner asked to build six of the nine review suggestions. All six are in; **not committed — owner runs
/save**, then redeploy (static export). 169 tests (+25: `maintenance.test.ts`, `pretrip.test.ts`,
`lib/__tests__/goal.test.ts`), tsc and `pnpm build` clean. Walked every path in headless Chromium on
the built site (phone 390x844 and desktop 1440), live weather London → Bangkok: new visitor → front
page check → 3-step sign-up → Today; forgotten check-in; program finished; keep-it rest day; away 5
weeks / 8 days; offline same-day, stale, and pages opened with no connection; pre-trip sign-up, early,
session (done / unwell / undo), travel-prep and arrival days; desktop. No console errors except the
GoatCounter script, which the test machine's network blocks (not the app).

- **1 Finish + keep-it + welcome back** (D44). After the last program day: "You finished" card
  (adapted %, days done, minutes in heat; Keep it going / Change cities / New plan), then keep-it
  mode — a session when ≥2 days since the last one, rest days between that don't decay (gap < 3),
  7 projected keep-it days in the list/calendar, ring says "Program complete ✓". Away ≥7 days →
  Welcome back (fresh plan re-reads home's recent weather / somewhere else → prefilled sign-up /
  pick up where I left off if still inside the program / just check). Ring now uses the stretched
  ramp (`effectiveRampDays`), fixing the "full adaptation Dec 15 vs doses rising to Dec 18" mismatch.
  `lib/physiology/maintenance.ts`, `programPhase` in `client-program.ts`, `welcome-back.tsx`,
  `status.tsx`.
- **2 Offline** (D45). Each successful Today saves a copy (`climatize.lastView.v1`, `lib/offline.ts`).
  No weather → that copy only if it's from today and the same place, with "You're offline — plan saved
  at 12:50pm"; otherwise `offline.tsx`: no heat session, cooling basics, warning signs, retry (also
  retries on the `online` event). `sw.js` v2 precaches the core pages + their `/_next/static` files;
  page lookups ignore the query; an unsaved page gets a plain offline note (never another page — avoids
  a redirect loop between `/` and `/today`).
- **3 Log yesterday** (D46). Card on Today when yesterday had a session and no check-in: "Yes — felt
  good" / "Yes — it was hard" / "Skipped" in one tap, or the full form at `/log?day=yesterday`. The
  log form also prefills earlier answers when updating.
- **4 Answer first on the phone** (D47). Compact hero, status cards, then one answer card (verdict,
  headline, minutes, intensity, cooler windows, cautions), then tabs Plan / Weather / Progress; warning
  signs always under the tabs. The answer card's top is at ~270px of 844, tabs at ~660. Desktop bento
  kept; it gets the same status cards above the grid.
- **7 Front page + 3-step sign-up** (D48). `/` is now a real page (pitch, the quick check, how it
  works, who it's for); an inline script sends anyone with a saved plan to `/today` before paint.
  Picking a city in the check runs it at once; "Want a daily plan for Bangkok? Start in 3 steps"
  hands the place to sign-up via sessionStorage. Sign-up: Where (place, situation, home) → Health →
  Confirm (goal worked out, changeable; units default from the browser language; same disclaimer).
  `/check` reuses the panel (`app/check/check-panel.tsx`).
- **8 Pre-trip** (D49). "I'm not there yet — travelling soon" + arrival date + stay length. Until
  arrival Today shows the prep plan: countdown, destination peak (forecast ≤14 days, else 5-year
  seasonal normal) vs home, today's bath/sauna session with one-tap check-in, schedule strip, "when you
  land". On arrival day the normal program starts by itself; days 0–2 show a note about prep done.
  `lib/physiology/pretrip.ts`, `buildPreTripView`, `app/today/pretrip.tsx`.
- Smaller: How-it-works section + 5 DOI-checked sources (Pandolf 1998, Daanen 2018, Racinais 2015,
  Zurawlew 2016, Scoon 2007); privacy note about the saved plan copy; `/check` in the sitemap;
  VACATIONER label "Making the most of a hot trip".
- **Gotcha (Next 16 compiler):** a JSX text that follows `{expr}` and wraps onto the next line can
  lose its leading space in the build ("about 5 weekssince"). Fixed by writing that sentence as one
  template string. Scan for it: grep the built chunks for `,"<words>` where the source has
  `} <words>`.
- **Known, not fixed:** engine caution texts are °C-only ("still feels about 32°C") even in °F mode
  (pre-existing); pre-trip texts now give both units.
- **Next:** owner tests on a phone, /save, redeploy. Remaining suggestions: 5 (start-session timer),
  6 (add to calendar), 9 (backup/transfer). Q1 clinical review now also covers keep-it and pre-trip.

## 2026-12-07 — Product/UX review (no code changed) — findings + suggested order of work

First session since July. Owner asked for a review of the idea, how the app delivers it, and
development suggestions. 144 tests + static build clean. I walked the built app in a headless phone
(390x844) and desktop browser with live weather (London → Bangkok), plus seeded states for the
unhappy paths. **Nothing built; only this entry. Not committed — owner runs /save.**

**Verified defects (all reproduced):**
- **No "after the program" state.** Past the last day the hero reads "Day 16 of 14" (a lapsed July
  user: "Day 156 of 14"), the "Next 7 days" strip collapses to ONE bar (`buildProgramView` asks the
  forecast for `max(1, totalDays - currentDay)` days), the program list is all past days under a
  "Projected…" caption, and there is no completion / maintenance / welcome-back screen.
- **Offline = blank.** With no connection `/today` shows only "Couldn't reach the weather service" —
  no last plan, not even the warning-signs card. (The service worker caches the shell only.)
- **A forgotten check-in is scored as a missed day** (`adaptationAfter` decays any day without a log)
  and `/log` can only write the current day — no way to fill in yesterday.
- **Ring vs ramp disagree for a big gap:** the ring uses the persona's raw `rampDays` (8) → "Full
  adapt ~Dec 15", while the gap-stretched ramp (x1.4) keeps raising minutes for days after.
- Small: the "Advanced ↑" pill follows the feedback signal, so it can sit beside a LOWER number when
  the caution cap bites; heat-chart labels collide ("NOW" halo, "Caution 32" under the curve);
  `/check` → "build a plan" drops the city just typed; sitemap omits `/check`; "Trip ends" is asked
  of every goal but only the vacationer uses it; heatwave "nothing to do" still shows the Log button.

**Delivery findings (measured on a phone):** `/` prerenders as "Loading…" then redirects to a
3.4-screen sign-up form (submit at 3.1 screens) — there is no page that explains the idea. Mobile
Today is 9.0 screens long and "Today's plan" starts 2.4 screens down (after heat curve, humidity,
seasonal, verdict, 7-day, air); desktop leads with verdict + plan and is 3.6 screens. `/check` is the
best first impression (verdict in <1 s, 2.2 screens) but is only linked from the footer.

**Suggested order (owner to pick):** (1) the after-program/lapsed state + maintenance mode; (2) keep
the last plan + warning signs offline; (3) "log yesterday"; (4) mobile Today: verdict + plan in the
first screen, the rest behind tabs/collapsed; (5) a "Start session" mode (timer, sip prompts, stop-now
signs, ends in the check-in); (6) "Add to calendar" for the session window (reminders with no server);
(7) home page = short pitch + the check box, city carried into a 3-step sign-up, goal derived from
facts instead of four self-picked goals; (8) pre-trip mode ("flying to X on date Y", reusing the
heatwave sauna/hot-bath protocol) — also gives the app a winter life; (9) anonymous milestone counts
(needs a privacy-note line → owner decision); (10) backup/transfer of the saved state. **Q1 (clinical
review) is still the gate before promoting the app.**

**Local-serving gotcha:** `python3 -m http.server` returns a directory LISTING for `/today/` (HTTP 200,
wrong page). Use `/today.html` or a server that falls back to `<path>.html`.

## 2026-07-05 — Mobile: heat-curve up under "Coming from"; then Outdoor-air/Adaptation regrouped

Two owner mobile-reorder requests (`app/today/page.tsx` only; desktop untouched; tsc + build clean each
time). **Not committed — owner runs /save.**
- Moved the "Today's heat · hourly" `<HeatClock>` to just under the "Coming from" (OriginStrip) section
  (was after the safety-verdict card).
- Then regrouped the lower stack so it reads **… Progress trends → Outdoor air → Adaptation ring →
  Your program → Warning signs**: `<AdaptationRing>` moved down from its old spot (after Seasonal
  context) to sit directly above `<ProgramSection>`, and `<AirUvCard>` sits directly above the ring.
- Then moved **"Next 7 days" (`ForecastStrip`) + "Outdoor air" (`AirUvCard`) to just above "Today's
  plan"** (both were lower down). ProgressTrends stays after Overnight/Why.
Current mobile order top→bottom: Header → Hero → Coming-from → **Heat curve** → Humidity → Seasonal →
Safety verdict → **Next 7 days → Outdoor air** → Plan → Get ready → Rest of day → Overnight → Why →
Progress trends → Adaptation → Your program → Warning signs → sticky CTA.

## 2026-07-05 — Condensed "Outdoor air" card + moved it below the program (both layouts)

Owner asked to condense the Outdoor-air section and move it below the "Next 7/14 days" program.
Display-only; 144 tests + tsc + static build clean. **Not committed — owner runs /save.**

- **Condensed `AirUvCard` (`app/today/shared.tsx`):** dropped the two bordered boxes and the longer
  `detail` paragraph; each metric is now one compact line — icon + heading + level chip + value + the
  one-line `title` takeaway. Air & UV sit **side-by-side on `sm+`** (`grid sm:grid-cols-2`), stacked on
  mobile. `AirUvRow` prop `title`/`detail` → single `note`. (`air.detail`/`uv.detail` still exist on the
  facts, just not shown here — how-it-works still covers the science.)
- **Mobile (`app/today/page.tsx`):** moved `<AirUvCard>` from just-after-Humidity (top) to **right after
  `<ProgramSection>`** ("Your program" = the 7/14-day list). It's advisory, so it belongs below the plan.
- **Desktop (`app/today/desktop.tsx`):** removed the hand-rolled inline air/UV block from the "Your day &
  night" card (it duplicated the shared card) and added a new **Row 4b** `<AirUvCard>` (col-span-12) right
  after the Program calendar (Row 4). Now DRY — desktop reuses the shared component. Dropped the unused
  `airStyle`/`uvStyle` locals, the `AIR_STYLE`/`UV_STYLE`/`Haze` imports.

## 2026-07-05 — Heat-curve chart: interactive scrubber (touch-drag / hover to read any hour)

Owner asked to make the heat curve scrubbable — drag a finger across it on mobile (hover on desktop)
to move a dot along the curve and read each hour's heat. Built into the real `app/heat-clock.tsx`;
144 tests + tsc + static build clean. Sent an interactive HTML preview. **Not committed — owner /save.**

- **Data:** added `levels: SafetyLevel[]` (length 24) to `HeatCurve` in `client-program.ts`, computed
  in `buildHeatCurve` via `evaluateEnvironment(hour.conditions, tighten)` and gap-filled like `feelsC`/
  `sky`. So the scrubber readout shows the REAL per-hour verdict (heat index + wet-bulb + WBGT), not a
  rough guess. (`SafetyLevel` was already imported there.)
- **Interaction (`heat-clock.tsx`):** now a client component with `useState(active: number|null)` +
  `useRef` on the `<svg>`. A transparent `<rect>` overlay over the plot handles pointer events; the
  pointer's `clientX` maps to the nearest hour via `getBoundingClientRect` ratio × viewBox width
  (works despite the 100%-width scaling). While scrubbing: a white ring dot (stroked by the hour's level
  colour) + guide line snap to that hour, the peak label hides, and the top readout switches to
  "3pm · 37° · Caution" coloured by level. Not scrubbing → readout shows NOW (unchanged marker).
- **Touch vs mouse:** overlay `touchAction:none` (horizontal drag scrubs without scrolling); the svg
  itself keeps `touchAction:pan-y` so a vertical swipe still scrolls the page. `onPointerUp` clears
  `active` only for non-mouse (touch reverts to NOW on release); mouse keeps it until `pointerleave`, so
  a click doesn't blank the readout — hover drives it. `setPointerCapture` keeps drags tracking outside
  the plot. Shared by mobile + desktop layouts (one component), so both get it. Display-only; safety
  overlay / plan engine / thresholds untouched. LVL map: NORMAL→"OK"/green, CAUTION→amber, HARD_STOP→
  "Danger"/red (matches the 32/39 line colours).

## 2026-07-05 — Fixed stale installed-app icons (were flame; now the sun-over-horizon logo)

Owner asked whether the installed-app icons match the landing-page logo. They DIDN'T: the four PWA/
home-screen PNGs (`public/icon-192.png`, `public/icon-512.png`, `public/icon-maskable.png`,
`app/apple-icon.png`) were the ORIGINAL BaseHeat **flame** (generated 2026-06-29), while the favicon
(`app/icon.svg`) and the header wordmark (`app/brand.tsx`) had been redesigned to the **sun-over-
horizon** glyph on 2026-07-01 — so an installed app showed a flame but the tab/header showed a sun.
Regenerated all four from the current sun logo; favicon + brand were already correct and unchanged.
Static build clean; all four emit to `dist/`. **Not committed — owner runs /save.**

- **Rendering pitfall (write this down):** this machine has no sharp/canvas/PIL/rsvg/imagemagick. The
  only rasteriser is the **Playwright Chromium** at
  `~/.cache/ms-playwright/chromium-1208/chrome-linux64/chrome` (invoke `--headless=new --screenshot
  --window-size=W,W --default-background-color=00000000 file.html`). BUT small `--window-size` values
  (≤~384) **clip** the render (only the top portion fills; the rest is transparent) — 512 renders
  correctly. So: render bases at **512**, then **downscale** to 192/180. There's no image lib for the
  downscale, so I used a **pure-Node stdlib PNG pipeline** (zlib inflate + manual per-row unfilter →
  premultiplied-alpha box resize → deflate + CRC32 re-encode); the throwaway script is in the session
  scratchpad. If icons ever need regenerating, reuse that 512-then-downscale path.
- **Variants:** icon-192 / icon-512 = rounded (rx9, transparent corners, matches the favicon);
  icon-maskable = full-bleed square with the glyph scaled to **0.72** for Android's safe-zone crop;
  apple-icon (180) = full-bleed square (iOS masks its own corners). All use the same gradient
  (#fcd34d→#f97316→#ea580c) and glyph paths as `app/icon.svg` / `app/brand.tsx`.
- Note: `public/og.png` (social share image) is a separate marketing asset, not an app icon — left as-is.

## 2026-07-05 — Heat-curve chart: readability pass + cool overnight shading (owner-requested)

Owner sent a mobile screenshot of the Today heat-curve (called it one of the most important parts):
text/icons too small to read temperatures off the map, only the 32°/39° lines legible; asked (a) is
32/39 constant or humidity-dynamic, (b) make it more readable, (c) shade the cool window into
sleeping hours when temps allow. Done (decisions **D43**); 144 tests (+2) + tsc + static build clean.
**Not committed — owner runs /save.** Sent a phone-width HTML preview of the new chart.

- **(a) Answer — the two dashed lines are display CONSTANTS, but the chart is humidity-driven.**
  `heat-clock.tsx` hard-codes `refs = [[32,…],[39,…]]` ≈ the NWS heat-index category boundaries
  EXTREME_CAUTION (32.2°C/90°F) and DANGER (39.4°C/103°F) from `HEAT_INDEX_BANDS_C` — they don't move.
  BUT they're drawn against the orange **feels-like / apparent-temperature** curve, which already bakes
  in humidity, and the **green cool-window bands** come from the full safety overlay (heat index +
  wet-bulb + WBGT, OR-gated, + screening tightening) — all humidity-inclusive. So the green shading can
  end while the orange line is still below 32° on a very humid day. The lines are indicative category
  markers, not the decision boundary. No change made to their nature (they're standard NWS bands).
- **(b) Readability — rewrote `app/heat-clock.tsx` geometry.** Narrowed the viewBox 680×272→**520×250**
  so each unit renders as more on-screen px (chart still `width:100%`); bumped all fonts (hour labels
  12→14, NOW 12→15, threshold labels 12→13+bold, new peak label); added a **left temperature axis**
  (gray gridlines + labels at round 5°C / 10°F steps, adaptive lo/hi) so any point is readable, not just
  32/39; added a **"peak 37°" callout** at the curve max; moved the 32/39 labels to the right edge with
  their words ("Caution 32°" / "Danger 39°"); enlarged sky icons ×1.35 and the NOW dot. Desktop + mobile
  share the component (both `today/page.tsx` + `today/desktop.tsx`), so both improve.
- **(c) Cool overnight shading — chart only.** New exported `coolChartSpans(hours, tightenC)` in
  `open-meteo.ts`: scans ALL 24h (incl. sleeping hours) and returns contiguous cool spans (not HARD_STOP
  AND heat index ≤ coolest-hour + `WINDOW_COMFORT_BAND_C`, or ≤ the comfort floor). `buildHeatCurve` now
  feeds the chart's green bands from this instead of `findGoodWindows` (when `timingMatters`), so the
  band extends through the night when it stays cool instead of stopping at ~10pm. **Deliberately did NOT
  touch the plan's recommended session windows** (`findGoodWindows`/`pickWindowAnchor` stay waking-hours
  morning/evening) — we don't want to recommend a 3am workout, only show the true cool stretch. Safety
  overlay, plan engine, thresholds untouched. 2 tests in `windows.test.ts` (across-midnight shading;
  all-hard-stop → nothing).

## 2026-07-04 — BUILT: 3 features — instant check (#1), seasonal context (#3), session prep (#10)

Owner declined the cold domain for now, asked for more functionality ideas, then picked three from
the new list and asked to build them one by one. All done (decisions **D42**). 142 tests (+15) + tsc
+ static export clean; APIs verified live (air-quality + archive/ERA5 CORS `*`; Seville seasonal
normal 37.1°C from 75 samples). **Not committed — owner runs /save.**

- **#1 Instant "is it safe right now?" check — new public page `/check`.** Anonymous, NO onboarding /
  screening / stored state: type a city or **use my location** (Geolocation API) → live verdict,
  best window, humidity, air+UV, seasonal context, then a CTA to build a full plan. New
  `buildInstantCheck(lat,lon,label,units)` in `client-program.ts` (reuses the same window logic +
  facts as Today; safety gates run untightened since there's no screening, and the page says so).
  Reuses `PlaceInput`, `HumidityCard`, `AirUvCard`, `SeasonalCard`, `SAFE`. Entry links added to the
  footer (`layout.tsx`) and the onboarding page. It's the top-of-funnel: value before commitment.
- **#3 Seasonal/historical context.** New pure `lib/physiology/seasonal.ts` (`seasonalContext`) →
  4 bands (COOLER/NEAR_NORMAL/WARMER/MUCH_WARMER) from today's peak vs a seasonal normal, with the
  "unusual heat is the dangerous kind" framing. New `fetchSeasonalNormalC(lat,lon)` in `open-meteo.ts`
  hits Open-Meteo's **archive API** (ERA5) — 5 small parallel calls (past 5y, ±7-day window each),
  mean of `apparent_temperature_max`; **AbortController 4.5s timeout + null on any error**, so it's
  best-effort and never delays the plan (added to the Today + check `Promise.all`). Shared
  `SeasonalCard` (mobile + check) + inline desktop block. `TodayView`/`InstantCheck` gain `seasonal`.
  7 tests. ERA5 source added to how-it-works.
- **#10 What-to-wear + hydration/electrolyte planner.** New pure `lib/physiology/session-prep.ts`
  (`clothingGuidance` + `hydrationSchedule`) → concrete gear list (light/loose, humidity → damp
  bandana, dry → lip balm, UV → hat/SPF, keyed to the UV advisory) and a pre/during/after fluid
  schedule scaled by minutes/intensity/heat/humidity, with an electrolyte call. Thresholds in
  `constants.ts` `SESSION_PREP` (sip>20min, electrolytes≥45min; tunable, pending Q1). New shared
  `SessionPrepCard` ("Get ready") rendered on mobile after the plan + a full-width desktop row, both
  gated on `exposureMinutesTarget > 0`. `TodayView` gains `clothing` + `hydration`. New `Shirt` icon.
  8 tests.
- **Pattern used throughout:** additive pure module → nullable/derived `TodayView` field → shared
  card, mirroring humidity/air. Safety overlay, thresholds, plan engine, window logic all untouched.
  New `Activity`-icon reuse (seasonal), `Haze`/`Shirt` icons. `/check` + `/today` prerender clean.

## 2026-07-04 — BUILT: outdoor-air layer (air quality + UV advisories) — roadmap item #5

After the security review, owner asked for development suggestions; I gave a prioritized roadmap
(see reply that session). Owner picked **#5 — air quality + UV** and asked to plan + build it. Done
end-to-end (decisions **D41**). 127 tests (+10) + tsc + static export clean; the Open-Meteo
air-quality API verified live (CORS `*`, field names) + a live Delhi fact check (AQI 138 → "Sensitive
groups", UV peak 4.65 → "Moderate"). **Not committed — owner runs /save.**

- **Why it fits:** a heat session is outdoor exertion → you breathe harder (pollution matters more)
  and stay in the sun (UV). Both bracket the session. Built as **additive ADVISORY** — neither gates
  the safety overlay (that would need its own Q1 threshold review); heat is still the only hard-stop.
- **New pure module `lib/physiology/air.ts`** (mirrors `humidity.ts`): `airQualityFact({usAqi,pm25})`
  → 6 US-EPA levels (GOOD→HAZARDOUS), `advisesCaution` at AQI≥101; `uvFact({uvMax,uvNow})` → 5
  WHO levels (LOW→EXTREME) classified off the **day's PEAK** (plan around it), `advisesProtection` at
  UV≥3. Copy ties both to the outdoor session (shorten/move indoors; sunscreen/timing) and notes the
  synergy: the cool morning/evening windows are also the low-UV hours. Standard published breakpoints
  in `constants.ts` (`US_AQI_BANDS`, `UV_INDEX_BANDS`).
- **Weather layer:** new `fetchAirQuality(lat,lon)` → `AirUvSnapshot` from Open-Meteo's separate
  **air-quality-api** host (`current=us_aqi,pm2_5,uv_index` + `daily=uv_index_max`). Returns **null on
  ANY error**, each field independently null-guarded — so a failed/partial air-quality response can
  never break the heat Today view. Fetched in the `buildTodayView` `Promise.all` with `.catch(()=>null)`.
- **TodayView** gains `airQuality: AirQualityFact | null` and `uv: UvFact | null` (computed only when
  data came back). **UI:** shared `AirUvCard` (`app/today/shared.tsx`, palettes `AIR_STYLE`/`UV_STYLE`)
  rendered after the humidity card on mobile; inlined into the desktop "day & night" card after the
  humidity block (same precedent as humidity). New `Haze` icon. **How-it-works** got a new "air & sun"
  section + 2 sources (EPA AQI, WHO UV). Tests: `air.test.ts` (10).
- **Not done (noted):** the HEATWAVE_READY persona has its own `today/heatwave.tsx` screen and does
  NOT yet render these (data is on the view, just not shown there) — a clean follow-up, and heat+smog
  is a real heatwave combo worth adding. `US_AQI_BANDS`/`UV_INDEX_BANDS` are standard categories so
  they don't strictly need Q1, but the "what to advise at each level" is guidance.

## 2026-07-04 — Security/robustness review + FIX: safety overlay no longer fails OPEN on bad weather data

Owner asked for a platform review + security check. Ran tests (115) / tsc / audit and read the
engine, safety overlay, weather layer, store, stats, layout, sw. **The app's security posture is
genuinely strong** (no server, no `dangerouslySetInnerHTML`/`eval`, localStorage parse is
try/catch-guarded, external fetch only to Open-Meteo + GoatCounter-with-token). Findings reported:
(1) a safety-critical **fail-open bug**, (2) no CSP/security headers (host-level — no `_headers`/
`netlify.toml`/`vercel.json`), (3) GoatCounter script loaded with **no SRI** (supply-chain), (4)
`postcss <8.5.10` moderate audit (build-time transitive), (5) unvalidated `Number(lat/lon)` in
geocode. **Owner asked to fix #1 only** (the safety layer). Done (decisions **D40**). 117 tests
(+2) + tsc + static build all clean. **Not committed — owner runs /save.**

- **The bug.** `evaluateEnvironment` (`safety.ts`) gates on `c.wetBulbC >= …` etc. Open-Meteo can
  return `null` for an hourly reading (forecast edges / some locations) → `deriveConditions` makes
  `NaN` → every `NaN >= gate` is **false** → the function fell through to **NORMAL** ("all clear").
  That silently bypasses the overlay CLAUDE.md marks non-negotiable (it must fail *safe*). Also
  `fetchForecast`/`fetchMultiDayForecast` read `data.current.temperature_2m` with no guard (unlike
  `fetchCurrentConditions`), so a NaN "now" would show "feels like NaN°C" and read as safe.
- **Fix — two layers.** (Layer 1, ingestion, `open-meteo.ts`) new `conditionsFinite()` +
  `finiteHourlyPoints()` **drop any hour with a non-finite reading** before window-picking/peak/curve
  ever see it; new `resolveNow()` falls back to the nearest valid upcoming hour and **throws**
  ("Weather data unavailable") only when the whole response is garbage (surfaces the Today page's
  existing error state, not a fabricated verdict); also hardened `nowWindKmh` and tightened
  `fetchCurrentConditions` to `Number.isFinite`. (Layer 2, the overlay's own guarantee, `safety.ts`)
  `evaluateEnvironment` now returns **HARD_STOP** (never NORMAL) when any of heatIndex/wetBulb/WBGT is
  non-finite, with an honest "we couldn't read the conditions" summary — so garbage input can't bypass
  it regardless of caller. 2 regression tests in `safety.test.ts`.
- **Still owner's (reported, not actioned):** #2 CSP/security-headers file for the host, #3 SRI-pin
  the GoatCounter script, #4 `pnpm` bump postcss, #5 validate geocode coords. Offered to do any/all.

## 2026-07-04 — Realistic cool/cold-destination guidance + honest windows + humidity fact card

Owner asked to test the platform with similar / hotter / **colder-than-adapted** test cities and fix
the unrealistic results. I ran the **real engine** against six synthetic trips and confirmed three
problems, then fixed all three (decisions **D39**). 115 tests (+18) + tsc + static export clean;
before/after verified against the six cities. **Not committed — owner runs /save.** Redeploy (static
export) to ship.

- **Root problems found by testing.** A hot-adapted body sent somewhere cool (Dubai baseline 34°C →
  Bergen peak ~12°C) got a near-full HEAT dose: "build heat tolerance", "warm enough to start
  sweating", rationale "the heat here is close to what your body is used to" — nonsense at 12°C, and it
  even ramped UP on later days. Cause: `gapPenalty()` clamps a negative gap to 0. Separately, the
  "window to be outside" ballooned to the fixed "5–11am / 5–10pm" on every mild/cold day (owner's
  "mechanic recommended window") because the cool-block comfort floor lets all comfortable hours
  qualify. And humidity was only a bare hero stat.
- **Fix 1 — stand-down (the only tested-engine change).** New `HEAT_STIMULUS_FLOOR_C` (26.7°C / 80°F)
  in `constants.ts`; `generateDayPlan` returns a new `standDownPlan` (0 heat-min, REST) when the day's
  peak feels-like is below it — copy branches on colder-than-adapted ("heat tolerance fades gently,
  we resume on warm days") vs merely mild. Gives NO cold-exposure advice (that's the parked Q6b
  domain). **Owner picked "stand down honestly"** via AskUserQuestion, knowing it also changes mild
  home days. Safety overlay untouched. Moved the plan-engine test's 24°C default (now below the floor)
  to a trainable 30°C `warmNormal`; +3 stand-down tests.
- **Fix 2 — honest windows.** `TodayView.timingMatters = peak ≥ Caution`. When false, Today + desktop
  show "Comfortable all day — head out whenever" instead of the two rigid rows, the heat curve stops
  shading windows, and the NORMAL sub-text is reworded. Program-list 0-min non-hard-stop days now read
  "No heat needed — too cool" (was misleading "Rest / shelter"). Warm/hot days keep narrowed windows.
- **Fix 3 — humidity as its own fact.** New pure `lib/physiology/humidity.ts` (`humidityFact`) →
  DRY / COMFORTABLE / HUMID / OPPRESSIVE plain-language card (shared `HumidityCard` mobile, inline
  block desktop). **Caught a bug mid-build:** wet-bulb rises in hot-DRY air too, so 44°C/20% RH was
  labelled "Very humid"; fixed by checking DRY (RH<30) first and requiring RH≥60 AND wet-bulb≥25 for
  OPPRESSIVE, with the humid tiers gated on it actually being warm. Regression test added.
- **Still owner's:** clinician review now also covers `HEAT_STIMULUS_FLOOR_C` (Q1). Cold ADAPTATION
  (Q6b) remains parked — this only makes the HEAT app honest when it's cold, it doesn't train for cold.

---

## 2026-07-03 — Fix: heatwave detection was blind mid-wave (owner-spotted) → median reference

Owner asked how the tool measures the "used-to" baseline for the same city when you're *already* in
a wave. Real flaw: heatwave detection used the decay-weighted recent-weather baseline (D23), which —
if you open the app during a wave — has absorbed the hot days, so the anomaly shrinks and a genuine
wave can read as **NONE** while you're standing in it. Fixed (Option 1, decisions **D38a**):
detection now uses **`heatwaveNormalHeatIndexC`** — the **median** of the last 35 daily-peak heat
indices (spike-robust), computed **live** and fetched in parallel in `buildTodayView`, passed into
`computeHeatwave` as the reference. New shared `pastDailyPeakHeatIndicesC` helper + `median` export;
`recentOriginBaselineHeatIndexC` output unchanged; travel personas + safety overlay untouched.
97 tests (+3, incl. the mid-wave scenario: median flags ONGOING where the decay-mean misses) + tsc +
static export clean; verified live (median 1.5–1.9°C below the decay-mean across Stockholm/Oslo/
Seville, no false positives). **Not committed yet — owner runs /save.**

---

## 2026-07-03 — BUILT: heatwave mode (`HEATWAVE_READY` persona) — direction (a) from the brainstorm

Owner said "build the heatwave mode first," so I built it end-to-end (decisions **D38**). 94 tests
(+12) + tsc + static export clean; the forecast→detection path **verified live** against real
Open-Meteo (Oslo → NONE; Seville's real 42°C spell → ONGOING for a cool baseline, NONE for a hot one
— the anomaly logic self-corrects). **The safety overlay (`safety.ts`) and ambient plan engine
(`plan-engine.ts`) were NOT touched.**

- **New pure module `lib/physiology/heatwave.ts`** — `detectHeatwave` (phases NONE / PREPARE / ONGOING,
  judged relative to the local baseline + an absolute floor, so a hot day only counts as a *wave* when
  it's well above what that body is used to), `heatwavePreparePlan` (pre-wave **artificial-heat**
  protocol: ~40°C/40-min hot bath or ~20-min sauna, ramped by days-until-wave, **screening-gated** —
  ELEVATED shortens+cools, HIGH withholds → clinician), `heatwaveCopePlan` (behavioural coping for
  living through the wave: cool space, block sun/flush at night, wet skin+air, drink on schedule, avoid
  the peak, check on the vulnerable). Reuses the untouched `assessScreening` + `recovery.ts`/`overnight.ts`.
- **Constants** in `constants.ts`: `HEATWAVE` (floor 30°C, anomaly 8°C, minRun 2, horizon 10) +
  `HEATWAVE_PROTOCOL` (bath/sauna ramp, elevated 0.7×) + `PERSONA_PROGRAM.HEATWAVE_READY`. Pending
  clinician review (Q1) like the rest.
- **Wiring**: `HEATWAVE_READY` added to `Persona`; `computeHeatwave` in `client-program.ts` attaches a
  `heatwave` view to `TodayView` (longer forecast horizon); `buildTodayView` unchanged for others.
  Onboarding gets a 4th goal card and defaults the baseline to the CURRENT city for this persona
  (they're a local: origin == current). `units.ts` label added.
- **UI**: dedicated responsive `app/today/heatwave.tsx`, branched from `/today` when `view.heatwave` is
  set (prepare countdown+protocol / cope guidance / all-clear + a week-outlook strip + reused warning
  signs). Other personas' Today layout untouched; `buildProgramView` + history-write skipped for it.
- **Not yet**: no live browser click-through (no headless browser in this env) — verified via
  tsc+tests+build+live-data instead; the sauna/bath contraindications still want clinician eyes (Q1).
  Owner must **redeploy** (static export) to ship.

---

## 2026-07-03 — Brainstorm: two new adaptation directions (a=heatwave now BUILT above; b=cold parked)

Owner asked to design two new plan types "scientifically": (a) a **sudden heatwave in a mild/Nordic
climate**, and (b) a **hot-climate person moving to a cold country**. I re-read the whole engine
(safety overlay, gap→ramp, feedback, recovery/overnight) and produced a full scientific + architecture
plan in my reply. **(a) was subsequently built — see the entry above (D38). (b) cold stays parked as
a possible v2 domain (`open-questions.md` Q6).** Headlines:
- **(a) heatwave = MODERATE lift, reuses the heat engine.** It's two sub-modes — *anticipatory*
  short-term acclimation via **artificial heat** (post-exercise 40°C hot bath / sauna, since there's
  no ambient heat to train in before the wave) and *acute coping* (behavioral cooling, reusing
  `recovery.ts`/`overnight.ts`/fan rule). Fits as a new persona where **origin == current** so the
  existing gap/ramp already models it; new bits = forecast spike-detection, an artificial-heat dose
  type, a prepare→cope phase switch.
- **(b) cold = LARGE lift, a parallel safety domain** (inverts the overlay). Needs a `cold/` track:
  wind-chill math, a cold-safety overlay (hypothermia/frostbite recognition, cold-specific screening —
  cardiovascular/Raynaud's/cold-asthma), a gentler habituation ramp. Store gains `domain: HEAT|COLD`;
  gap inverts. Key honesty point: **habituation can mask danger**. Cold-water immersion must be gated
  hard or excluded.
- **Recommendation:** build (a) first; treat (b) as a v2 domain. Both need the Q1 clinician sign-off;
  (b) needs its own cold-threshold review.

---

## 2026-07-02 — How-it-works: detailed calculation section + verified scientific links

Owner asked to add a detailed "how the recommendation is calculated" section and scientific links to
`/how-it-works`. Content only; the engine is untouched (I re-read the whole engine to keep the write-up
exact). 82 tests + build clean.

- **New "The calculation, step by step" section** walks the real pipeline: (1) heat-strain metrics
  (NWS heat index, Stull wet-bulb, WBGT ≈ 0.7·Tw + 0.3·Ta, +≤3°C sun); (2) baseline (21-day
  decay-weighted daily-peak, ~2-week half-life) + gap; (3) per-persona full dose (75/60/35) & ramp
  (8/14/4), gap-penalty start fraction 60→30% over gap 2–18°C, ramp stretch ≤40%, concave easing, the
  target formula; (4) feedback signals (ABORT/HOLD/REDUCE/ADVANCE, strain tally ≥2 → reduce ~40%);
  (5) safety caps (caution wb25/hi32.2/wbgt28; hard-stop wb28/hi39.4/wbgt31; screening tighten 2–3°C,
  elevated ×0.7, high ≤20 passive). Includes a **worked example** (gap 14°C → ~28 min base →
  caution-capped to 25 min) that I verified against the code.
- **Scientific links — every URL/DOI web-verified** — threaded inline + in Sources via new `Src`/`Eq`
  helpers and a `SRC` URL map: NWS heat-index equation; Stull 2011 (doi 10.1175/JAMC-D-11-0143.1);
  Vecellio 2022 PSU-HEAT (doi 10.1152/japplphysiol.00738.2021 — critical wet-bulb ~30.5°C, which
  corroborates our conservative gates); Périard 2015 (doi 10.1111/sms.12408); Morris/Jay fan modelling
  (doi 10.1016/S2542-5196(21)00136-4); ACSM 2007 position stand (**PubMed 17473783** — swapped off the
  paywalled/bot-blocked LWW fulltext page); CDC heat-health + WHO heat/fan pages.
- **Consistency fix:** `lib/physiology/constants.ts` `DISCLAIMER` (shown on the Today plan, mobile +
  desktop) still said "wellness guidance" — the D37 compliance pass only scanned `.tsx`. Now "wellbeing
  guidance — not a medical device, and not medical advice" (keeps the tested `/not medical advice/i`
  phrasing so `plan-engine.test.ts` stays green).

Files: `app/how-it-works/page.tsx`, `lib/physiology/constants.ts`. Redeploy (static export) to go live.

---

## 2026-07-02 — Bugfix: heat curve (+ adaptation ring) invisible on desktop — duplicate SVG ids

Owner reported the heat curve (feels-like line + area) didn't render on the desktop Today layout
but appeared on browser zoom. Root cause: **duplicate SVG paint-server ids across the two
always-mounted layouts.** `HeatClock` (and `Ring`) render once in the mobile block (`page.tsx`,
`lg:hidden`, first in DOM) and once in the desktop block (`desktop.tsx`, `hidden lg:block`). Both
used hardcoded gradient ids (`hcArea`/`hcLine`, `ringG`). At desktop width the mobile block is
`display:none`; the visible desktop chart's `fill="url(#hcArea)"` binds to the FIRST `#hcArea` in
the document — the mobile one, inside the `display:none` subtree — which doesn't paint, so the
gradient-filled/stroked paths vanish. Solid-colour elements (cool windows, threshold lines, NOW
marker) never use `url(#…)`, so they always showed — matching the screenshots. A zoom forced a
repaint that transiently resolved it.

Fix: **unique gradient ids per instance via `useId()`** in `app/heat-clock.tsx` (area + line) and
`app/adaptation-ring.tsx` (`Ring` arc). `const gid = useId().replace(/[^a-zA-Z0-9]/g, "")`
(sanitised so it's safe inside `url(#…)`), then `hcArea-${gid}` etc. The progress-trends sparklines
were already safe — mobile uses `pg-<key>` ids, the desktop inlined copy uses `dt-<key>`, so they
never collide.

**Rule for future charts:** any SVG gradient/filter/clipPath/pattern id in a component that can
render in BOTH layouts (both are always in the DOM, one `display:none`) MUST be per-instance
(`useId`), never a hardcoded string — otherwise the hidden instance steals the reference. 82 tests
+ static build clean. Owner must **redeploy** (static export) + hard-refresh for the fix to go live.

---

## 2026-07-02 — Pre-launch regulatory/compliance copy pass (owner-requested)

Owner asked (regulatory review) whether the platform is safe to publish given it makes
health-adjacent recommendations — GDPR / EU / AI Act. Key finding: the app is a **rules-based
engine with NO runtime AI**, but the copy contradicted itself and overclaimed. Made copy-only
changes (decisions **D37**); 82 tests + static build clean. **No engine/safety/threshold changes.**

- **AI honesty** — removed the misleading "AI-generated wellness guidance" from the onboarding
  disclaimer + acknowledgment (it implied a live AI and clashed with how-it-works' "No black-box
  AI"). Now stated consistently across onboarding, how-it-works, about: **no AI runs in the app;
  the recommendations were designed/programmed with AI during development ("vibe coded") then fixed
  as transparent rules.**
- **Wellbeing, not a medical device** — added explicit "general wellbeing tool, **not a medical
  device**, not intended to diagnose/prevent/monitor/treat/cure any disease" framing (mirrors MDR
  Art. 2 negatively) to onboarding, privacy, how-it-works; "wellness" → "wellbeing" throughout.
  Strengthens positioning but the MDR classification still needs a professional opinion (Q2b).
- **"No tracking" was false** (GoatCounter runs, D36) → **"No personal tracking"** everywhere
  (footer, layout metadata ×3, sidebar, how-it-works, privacy); OG-image badge → "Cookieless".
  Privacy analytics bullet reframed to "privacy-friendly, cookieless analytics"; the "GDPR-exempt /
  no consent required" claim softened to a measured wording.
- **GDPR imprint** — owner chose: individual operator (Taner), contact via tunas.me/taner, EU-based.
  Added a "Who runs this & your data rights" section to privacy (named controller + contact; nothing
  held server-side, so clearing the browser erases local data). Added a governing-law line + a
  liability carve-out ("nothing excludes liability that can't be excluded by law", incl.
  death/personal injury) to onboarding + privacy terms.
- **Still owner's to arrange before launch (unchanged blockers):** clinician sign-off on thresholds
  (Q1) and an EU regulatory/legal opinion on medical-device classification (Q2b). A country-specific
  imprint/address may be needed depending on the exact EU country.

Files: `app/layout.tsx`, `app/privacy/page.tsx`, `app/how-it-works/page.tsx`, `app/about/page.tsx`,
`app/onboarding/OnboardingForm.tsx`, `app/today/sidebar.tsx`, `app/opengraph-image.tsx`.

---

## 2026-07-02 — Desktop Today redesign (second Claude Design import)

Owner imported a new Claude Design file (`Desktop Today.dc.html`, project
`eb41f117-b6af-42f2-98da-e686371983f7`) and asked to implement the new desktop layout.
Read via DesignSync MCP. tsc clean + 82 tests pass + static build clean; verified live
at 1440px (desktop new layout) and 402px (mobile unchanged).

**New bento layout (replaces the old 5-row arrangement):**
- **Row 1 — plan hero (7) | day & night (5):** The plan hero now leads with a colour-coded
  safety banner (CAUTION=amber / NORMAL=green / HARD_STOP=red) instead of a separate safety
  card, then shows plan content (headline, adj badge, pills, 2-col steps, hydration, why +
  cautions inline). The "Your day & night" card (5 cols) combines what were three separate
  cards: cool windows (morning/evening with "your session" badge on the active window),
  "hot right now" notice, rest-of-day (with/without AC), and tonight's recovery — all in
  one scrollable card.
- **Row 2 — heat+stats (8) | forecast (4):** The heat chart section now shows the four live
  stats (Now / Feels like / Humidity / Wind) inline in the card header (via a new `statsRow`
  prop on `HeatClock`). The separate "Live conditions" card from the old Row A is gone.
- **Row 3 — adaptation+progress (12):** Ring (190px) + 2×2 stats + retention note (250px) +
  5-column sparklines (flex:1) all in ONE unified section. Replaces the old separate
  AdaptationRing card (Row A) and ProgressTrends card (Row E).
- **Row 4 — program calendar (12):** Unchanged.
- **Row 5 — warning signs (12):** Now full-width 3-col (heat exhaustion | heat stroke | red
  stop box), replacing the old col-span-5 card.

**Code changes:**
- `app/adaptation-ring.tsx`: exported `Ring` (was private) so desktop can use just the SVG.
- `app/today/shared.tsx`: exported `NIGHT` palette (needed for inline overnight in the
  day&night card).
- `app/heat-clock.tsx`: added `statsRow?: React.ReactNode` prop — when provided it replaces
  the "feels-like" label in the header with the stats row; mobile passes nothing (unchanged).
- `app/today/sidebar.tsx`: Progress sidebar link changed from `#progress` to `#adaptation`
  to match the new section ID.
- `app/today/desktop.tsx`: complete rewrite matching the new design. `AreaSpark` and
  `SPARK_MARKERS` are inlined (copied from progress-trends) for the 5-col sparkline grid.
  Mobile page, safety overlay, plan engine, and all other files untouched.

---

## 2026-07-01 — Fixed GoatCounter analytics (`/stats`): wrong site code + API parsing

Owner reported the GoatCounter dashboard showed **"No data received"** and couldn't find the
API token page. Diagnosed two real bugs (decisions **D36**); tsc + static build clean.
- **ROOT CAUSE — wrong site code.** The app hardcoded `GC_SITE = "climatize-now"` in
  `app/layout.tsx` (tracking `<Script>`) and `app/stats/page.tsx` (API), but the owner
  registered **`climatize`** (account = `climatize.goatcounter.com`). Verified live:
  `climatize-now.goatcounter.com` → HTTP 400 (never existed); `climatize.goatcounter.com` →
  303. So the tracker was posting to a nonexistent site → no data. **Fixed both to
  `"climatize"`.** Owner must **redeploy** for the corrected tracker to go live, then real
  visits will populate the dashboard (GoatCounter counts the owner's own visits unless
  "disable for this browser" was clicked).
- **API token location.** GoatCounter puts token creation under the **username menu**
  (top-right "tanerr@") → **API** (`/user/api`), NOT under Settings tabs. The `/stats`
  on-page steps said "Settings → API" (wrong) — rewrote them to "account menu (your email,
  top-right) → API" and pointed step 1 at `climatize.goatcounter.com`.
- **SECOND bug — response parsing.** Verified the API's OpenAPI (`goatcounter.com/api.json`):
  `GET /api/v0/stats/hits?start&end&daily=true` returns `hits[]` **one entry per PATH**, each
  with a nested `stats[]` of `{day, daily}`, plus a top-level integer `total`. The old code
  treated each `hits[]` entry as a day (`r.day`/`r.count_unique` — neither exists) and read
  `data.total.count` (it's an int). Rewrote `fetchStats` to **aggregate `stats[].daily` by day
  across paths** (site-wide daily series), use `data.total` for the total, and dropped the
  always-0 "Unique visitors" card for a **"Busiest day"** (peak daily) card. Added `&limit=100`
  so all paths are captured. `DayStat`/`Totals` interfaces updated.
- **CORS is NOT a problem** (had worried it would be): live check shows
  `/api/v0/stats/hits` returns `access-control-allow-origin: *`, so the browser-direct token
  call works from the static site — no server/proxy needed (upholds D21). The `corsBlocked`
  fallback in the page stays as a harmless safety net.

## 2026-07-01 — Humidity science: overnight-recovery outlook + humidity-aware fan rule

Owner asked (science question) how the platform handles high humidity and what to add.
Confirmed humidity is already central (heat index + wet-bulb + WBGT, OR-gated in `safety.ts`;
gap/baseline use heat index; copy names humidity when wet-bulb/WBGT drives it). Then
implemented the two highest-value additions (decisions **D35**). 82 tests (+7) + tsc + static
build clean; **verified live** (Singapore/KL vs Phoenix/Riyadh) — behaves as designed.

- **#1 Overnight-recovery outlook** — new pure module `lib/physiology/overnight.ts`
  (`overnightRecoveryGuidance`): tiers the coming night's COOLEST hour into
  COOL/WARM/MUGGY/DANGEROUS from the overnight-min heat index **plus a wet-bulb "muggy"
  flag** (`OVERNIGHT_C.MUGGY_WET_BULB = 20°C` ≈ dew point 20). A warm night that stays muggy
  is flagged poor-recovery even below the caution band, and `humidDriven` marks when humidity
  (not just heat) is the reason — so a sticky tropical night (Singapore: feels 25°C but
  wet-bulb 23.7 → MUGGY/humidDriven) and a hot-dry night (Riyadh: feels 28.8 but wet-bulb 14.6
  → MUGGY, NOT humidDriven) read differently. `client-program.ts` `computeOvernight()` walks
  forward from "now" to the first upcoming night-band run (8pm–7am) using the existing 2-day
  fetch (no new network); adds `overnight`/`overnightLowFeelsLikeC` to `TodayView`. New
  **`OvernightCard`** in `app/today/shared.tsx` (Moon icon, level chip, **Humidity badge** when
  humidDriven, "dips to ~X") rendered after the rest-of-day card in BOTH mobile + desktop.
  **Deliberately NO pre-emptive dose penalty** — poor sleep surfaces next morning as low
  sleep-quality/feeling, which the tested feedback loop already turns into REDUCE/HOLD; hard-
  wiring would double-count and churn the tested core. (Offered to add an explicit nudge later.)
- **#2 Humidity-aware fan rule** — replaced the single `FAN_INEFFECTIVE_AIR_TEMP_C = 35`
  with a humidity-sliding limit: `FAN_LIMIT_AIR_TEMP_C {DRY:35, HUMID:40}` interpolated over
  `FAN_LIMIT_RH_PCT {DRY:30, HUMID:60}` via new pure `fanEffectiveAirTempLimitC(rh)` in
  `recovery.ts`. Science (Jay/Morris): a fan keeps helping to HIGHER air temps in humid heat
  (drives evaporation off wet skin) and stops/​harms in hot-DRY air. `RestOfDayInput` gains
  `peakAirHumidityPct` (RH at the hottest-air hour, read in `computeRestOfDay`). EXTREME + HOT
  copy now branch on the humidity-aware `fanStillHelps` (humid extreme → "fan still helps IF
  skin is wet"; dry extreme → "won't cool you in air this hot and dry"). Verified: Phoenix 38°C
  @6% → limit 35 → fan dropped; Singapore 29°C @74% → limit 40 → fan kept.
- **Docs**: `app/how-it-works` "After your session" rewrote the fan detail (temp×humidity) and
  added an **overnight/nights-matter** paragraph + two sources (fan biophysical modelling;
  warm-night mortality/sleep-in-heat). Safety overlay, thresholds, plan engine, window logic all
  **untouched** — additive pure modules + one display card.

## 2026-07-01 — Today Dashboard — Desktop layout (sidebar + 12-col bento)

Owner imported a second Claude Design file from the same project
(`df9cdc86-417c-4ec1-a156-4e01d50818fb` → **`Today Dashboard - Desktop.dc.html`**, read via
DesignSync MCP) and asked to implement the desktop version. Done as a **responsive
enhancement of `/today`** (decisions D34) — one data path, safety/physiology untouched. tsc +
75 tests + static build clean; verified with real seeded state via headless Chromium at 1440 /
1024 / 402 px (desktop bento renders; mobile unchanged; no console errors).
- **`/today` is now responsive.** The existing mobile layout is wrapped `lg:hidden`; a new
  desktop layout renders at `lg+` (`hidden lg:block`). Both are fed by the SAME `TodayView` /
  `ProgramView` and the same handlers — so there's no second data path and no divergence.
- **New `app/today/desktop.tsx`** (`DesktopToday`) — sidebar + header + a 12-column bento:
  Row A ring · safety · **live-conditions** (new vertical Now/Feels/Humidity/Wind card, the
  desktop replacement for the mobile hero stat row); Row B heat curve(8) · forecast(4);
  Row C plan(7, 2-col steps) · [rest-of-day + why stacked](5); Row D progress(7) ·
  warnings(5); Row E 14-day program **calendar**(12).
- **New `app/today/sidebar.tsx`** (`Sidebar`) — left rail: Today (active) / Log today /
  Progress / Program / Forecast (the last three are in-page `#anchor` links) · How it works /
  About / Change cities / **Start over** (kept for parity with the mobile gear, behind an inline
  confirm). Footer "no accounts · no tracking".
- **New `app/today/program-calendar.tsx`** (`ProgramCalendar`) — the whole program as a
  7-across day-card grid (today outlined orange, future dashed/"projected", skipped dimmed,
  felt-rating dots), from the same `ProgramView.days`. Short dates computed from `startISO`.
- **Shared, no duplication:** extracted `SAFE`/`INTENSITY_LABEL`/`ADJUST`/`windLabel`/`PlanPill`/
  `RecognitionList` into **`app/today/shared.tsx`** (mobile page now imports them — markup
  unchanged). `AdaptationRing` gained a `stacked` prop (centered ring + boxed 2×2 stats for the
  bento), `ForecastStrip` a `variant="rows"` (desktop list), and `heatColor` is now exported.
  `HeatClock` / `ProgressTrends` reused as-is (they scale to their container).

## 2026-07-01 — Settings menu: two options (change cities vs. start over)

Owner asked (Today-screen screenshot) to split the gear menu's single "Change program
settings" (which just wiped everything) into **two distinct options** (decisions D33). tsc +
75 tests + static build clean; routes serve 200; merge logic proven by a standalone sim.
- **Gear dropdown** (`app/today/page.tsx`) now shows two labelled items:
  1. **Change cities** (`MapPin`) → `/change-cities` — *keep your progress, just update where
     you are*.
  2. **Start from the beginning** (`RotateCcw`, red) → an **inline confirm** ("Erase
     everything?") → `reset()` + `/onboarding`. Added a confirm step because it's destructive
     (the old one wiped instantly). New `confirmReset` state + `closeSettings()` helper resets
     both flags on close. Added a `RotateCcw` icon to `app/icons.tsx`.
- **New route `app/change-cities/page.tsx`** — a focused form (reuses `PlaceInput` + `Brand`)
  that updates the **destination** (`state.current`, required) and optionally the **home/origin**,
  while **keeping everything else** (persona, units, screening, `tripEndISO`, `startISO`,
  `dayOffset`, `logs`, `history`) via `{...s, current, origin}`. The **origin baseline stays
  frozen** (D23) unless the user actively edits the home field — detected by comparing the
  origin text/band against the seeded values; only then is `resolveOriginBaselineHeatIndexC`
  re-run. Fields are seeded from stored state once (guarded render until `seeded`). Cancel →
  `/today`. A footer note points users to "Start from the beginning" for goal/health/units
  changes. No engine/safety changes — presentation + a non-destructive state edit.

## 2026-07-01 — SEO & social sharing (OG image + full metadata)

Full search-engine and social-sharing layer added; static build clean.
- **`app/opengraph-image.tsx`** — generates a branded 1200×630 PNG at build time using
  `ImageResponse` (with `export const dynamic = "force-static"` for static-export
  compatibility). Design: dark orange-amber radial gradient, climatize.now wordmark, sun SVG
  icon with glow, tagline, four pill badges ("No accounts", "No tracking", "Science-based",
  "Safety first"). Output: `dist/opengraph-image` (PNG binary).
- **`layout.tsx` metadata** expanded: `metadataBase` (reads `NEXT_PUBLIC_SITE_URL` env var,
  falls back to `https://climatize.now`), `title.template` (`%s — climatize.now`), `keywords`,
  `authors`, `creator`, `robots` (index/follow + googlebot max-image-preview:large), complete
  `openGraph` (url, siteName, locale en_US, image with dimensions + alt), `twitter` card
  (summary_large_image with image).
- **`app/sitemap.ts`** — XML sitemap (/, /how-it-works, /about, /privacy); priorities 1.0→0.4;
  `force-static` required.
- **`app/robots.ts`** — robots.txt (allow all, sitemap pointer); `force-static` required.
- **Production URL**: set `NEXT_PUBLIC_SITE_URL=https://your-domain.com` before `pnpm build`
  so all canonical/OG/sitemap URLs resolve correctly. Without it they fall back to
  `https://climatize.now`.

## 2026-07-01 — About page

Added `app/about/page.tsx` (static, trust-page style) + an "About" link in the layout footer
(How it works · About · Privacy & terms). Content: the owner's founding story (got sick from
heat while travelling → couldn't find a personalized, safe acclimatization plan → built this with
AI for himself, now shared as summers get hotter) + who-made-it with links to his personal page
(https://tunas.me/taner/) and GitHub (https://github.com/BenZenTuna). Owner is **Taner**
(GitHub BenZenTuna).

## 2026-07-01 — Today Dashboard visual redesign (from Claude Design)

Owner imported a Claude Design mockup (`Today Dashboard.dc.html`, project
`df9cdc86-417c-4ec1-a156-4e01d50818fb` "Climatize.now platform review", read via the
DesignSync MCP) and asked to implement it. Full Today-page redesign to that mockup, wired to
REAL data (not the mockup's demo values), no loss of existing features (decisions D32). 75
tests + tsc + static build clean; data verified live vs Slivo Pole.
- **Type system**: swapped Geist → **Space Grotesk** (body) + **Space Mono** (mono labels) via
  `next/font/google` (`layout.tsx`, `globals.css` `--font-sans/--font-mono`). Background
  gradient already matched the design. New `app/dc-styles.ts` holds shared card/mono class
  tokens (`DC_CARD`, `DC_CARD_WARM`, `DC_MONO_HEAD`, `DC_MONO_SMALL`).
- **New components**: `app/adaptation-ring.tsx` (circular gauge + stats: days done / heat dose /
  full-adapt date / 7-day trend), `app/forecast-strip.tsx` (next-7-days heat bars + outlook
  dots, continuous heat→colour ramp). **Rewrote `app/heat-clock.tsx`** from the bar version to
  the design's **area+line curve** (shaded cool-window bands, 32°/39° dashed thresholds, NOW
  marker, hour ticks). Restyled `app/progress-trends.tsx` (area-spark card grid) and
  `app/program-list.tsx` (dropped the linear meter — the ring replaces it — restyled to a
  `DC_CARD`, now takes a `units` prop).
- **Today page** (`app/today/page.tsx`) fully rebuilt to the mockup: header w/ logo + **working
  °C/°F toggle** (persists to `state.units`, live re-render, no refetch — renders with
  `state.units`), hero with a **new Wind stat**, ring, safety+cool-windows card, heat curve,
  plan card (adjustment badge inline), forecast strip, progress, warning signs, sticky CTA.
  **Kept** the rest-of-day recovery + "why" cards + full program list + Start-over (restyled) —
  the mockup omitted them but they're real features.
- **Data**: added `wind_speed_10m` to the Open-Meteo `current` fetch → `MultiDayForecast
  .nowWindKmh` → `TodayView.windKmh`. Replaced `TodayView.heatTimeline` (bars) with
  `heatCurve {feelsC[24], windows, nowHour}`. Added to `ProgramView`: `daysLogged`,
  `heatDoseMinutes`, `fullAdaptLabel` (projected date), `trend7Pct` (7-day adaptation delta),
  `forecastStrip: ForecastDay[]` — all computed from real state/forecast. `WindowDisplay` still
  carries `startHour/endHour` (from the earlier heat-clock work); curve windows reuse them.

## 2026-06-30 — Heat clock (visual day timeline) + program-list mobile fix

Owner picked suggestion #3 (from a platform-review brainstorm) and reported a mobile layout
bug on the program list. Both done (decisions D31); 75 tests + tsc + static build clean.
- **Heat clock** — new `app/heat-clock.tsx` (`HeatClock`) on the Today page, just under the
  safety/window card. A bar-per-hour view of today's feels-like curve (waking hours 5am–11pm):
  **bar height = feels-like, colour = safety level** (emerald/amber/red), the recommended cool
  window is **outlined in orange**, past hours dimmed, "now" marked. Tap any bar → detail line
  ("3pm · feels 37°C · Caution · your window"); defaults to now. Data: new
  `buildHeatTimeline()` in `client-program.ts` adds `heatTimeline: HeatHour[]` to `TodayView`
  (uses the whole-day `findGoodWindows` to mark window hours). Added `startHour`/`endHour` to
  `WindowDisplay` (set in `blockToDisplay`) so the clock can highlight window hours; tests
  extended. Verified live vs Slivo Pole: clean mountain shape — emerald mornings (5–8am window),
  red HARD-STOP peak 2–3pm, amber cooling evening, evening window highlighted.
- **Program-list mobile fix** — `DayRow` rows were cramped on phones: the date wrapped
  ("Wed," / "Jul 1"), the summary squeezed into a sliver, and the long outlook badge
  ("Good · 5–9am & ~10pm") hogged the row. Fix: the right cluster is now a **narrow vertical
  stack** (max-feels temp, felt emoji, chevron); the outlook badge moved to **its own line**
  under the summary and shows **just the verdict word** (`o.label`) — dropping the window times
  it duplicated from the summary (this reverses the badge-times part of commit c3962a4; the
  times still live in the summary, now with honest ranges). Date is `whitespace-nowrap`; left
  column is `flex-1`.

## 2026-06-30 — Honest "good window" detection (tight windows + real temp ranges)

Owner unhappy with the windows on Today + the program list (screenshots): every day showed
the SAME fixed "5–11am / 5–10pm" spans with one understated temp (e.g. "5–10pm · 29°C" on a
38°C day), and "Good to go — gently" was green on a heatwave day. Root causes (all confirmed):
- **Sonnet's `findGoodWindows` never narrowed.** Its "viable block" = *not HARD_STOP*, but
  HARD_STOP is heat-index 39.4°C, so the whole 5–11/17–22 filter range was always one block →
  back to fixed spans.
- **Temp was the single coolest hour** in the block (`rep`) → 10pm's value shown for a 5–10pm
  window (or 5am's for a morning) → grossly understated, looked "unrealistic / estimated"
  (they're real hourly-forecast values, just cherry-picked).
- **Green verdict came from the single coolest hour too** (`plan.safetyLevel` via the
  coolest-upcoming-hour anchor), so it disagreed with the wide window shown.

Fix (decisions D30) — orchestration + display only; safety overlay & tested engine untouched:
- Rewrote `findGoodWindows` (`lib/weather/open-meteo.ts`): a `coolBlock` anchors on the
  period's coolest non-hard-stop hour and grows over consecutive hours within
  `WINDOW_COMFORT_BAND_C` (3°C, new constant) of it — or below the comfortable floor
  (`HEAT_INDEX_BANDS_C.CAUTION`) on a mild day. So hot days → tight windows (9–10pm), mild days
  → the whole comfortable period stays. `WindowDisplay` now carries **`feelsLowC`/`feelsHighC`
  (honest range)** + **`level`** (worst level across the block) instead of one `feelsLikeC`.
- New `pickWindowAnchor` (replaces `pickSafestWindow` for today via `pickUpcomingWindow` and
  for future days via `fetchMultiDayForecast`): anchors the plan on the best window's **warm
  edge** (hottest moment you'd actually be active), label from the window's coolest sweet spot.
  Falls back to `pickSafestWindow` when every hour is a hard stop. → verdict & dose now match
  the window; green only when the *whole* cool window is genuinely safe (slightly more
  conservative on hot days, by design). No threshold changes.
- Display: `fmtTempRange()` in `lib/units.ts` (collapses when ends round equal); Today card &
  program-list summary show the range, colored by the warm edge; program-list day temp now
  **labelled "peak"** (answers "what is this temp?").
- New `lib/weather/__tests__/windows.test.ts` (9 tests): tight/mild windows, honest range,
  CAUTION-not-green when the window's still hot, no-window-when-all-hard-stop, warm-edge anchor.
- Verified live vs the real Slivo Pole heatwave: today evening now "9–10pm · 29–31°C [NORMAL]"
  (was "5–10pm · 29°C"); Jul 1 "morning 5–9am 23–26°C & evening ~10pm 25°C". 75 tests + tsc +
  static build all clean.

## 2026-06-30 — Plain-language heat note (de-jargoned the caution copy)

Owner couldn't understand the caution "Heat note" line ("wet-bulb 23.3°C is high; heat index
31°C is in the Extreme-Caution range; WBGT 25.1°C is elevated") and suspected it was wrong.
It was confusing (jargon + the numbers are the *window* values, clashing with the hero's
"feels like 40°C") and subtly wrong (31°C was flagged only by the HIGH-risk threshold
tightening — 31°C isn't actually in the NWS Extreme-Caution band). Fix (decisions D29):
- `safety.ts` `evaluateEnvironment` now also returns a **plain `summary`** (no metric names),
  with humidity mentioned only when wet-bulb/WBGT is the driver; kept the technical `reasons`
  for transparency but they're no longer shown. Removed the inaccurate "Extreme-Caution range"
  wording. `SafetyAssessment` gains `environmentalSummary`.
- `plan-engine.ts`: the heat note now reads "Heat note: even in your **{window}** window,
  it still feels about 31°C and the humidity makes it harder for your body to cool down." —
  anchoring the number to the planned window so 40°C-now vs 31°C-window makes sense. Same plain
  summary flows into the rationale and the hard-stop cautions. Also fixed an adjacent awkward
  phrase ("20 minutes of *rest* activity" → "passive heat exposure").
- New tests in `plan-engine.test.ts` assert the note is plain (no wet-bulb/WBGT/heat-index/
  Extreme-Caution) and that humidity is mentioned only when it's the driver. 66 tests + tsc +
  build clean. Verified live (Slivo Pole + heart condition).

## 2026-06-30 — Rebrand: BaseHeat → climatize.now

Owner bought the domain **climatize.now** and asked to rename the platform. Done across all
user-facing surfaces + internal identifiers (decisions D28):
- **Wordmark** `app/brand.tsx`: "BaseHeat" → "climatize<span>.now</span>" (".now" in
  orange-500). Flame logo kept. Every screen uses `<Brand/>`, so this covers them all.
- **Metadata/PWA**: `app/layout.tsx` (title, appleWebApp, OpenGraph), `app/how-it-works`,
  `app/privacy` (titles, descriptions, back-links, body copy), `public/manifest.webmanifest`
  (name/short_name). theme-color & icons unchanged.
- **Internal IDs**: `package.json` name → `climatize-now`; `public/sw.js` cache →
  `climatize-v1` (the activate handler auto-deletes the old `baseheat-v1` cache).
- **localStorage key**: `baseheat.state.v1` → **`climatize.state.v1`**, with a one-time
  migration in `lib/store.ts` (`LEGACY_KEYS`) so NO existing data is lost (it's the whole
  app's storage). `clearState` clears both.
- Docs updated (`CLAUDE.md` title + key note, `architecture.md`). Historical log entries
  below are left as-is (they record the old name as history). 64 tests + tsc + build clean.

## 2026-06-30 — Merged safety+window card, rest-of-day recovery, science review

Owner notes on a Today-screen screenshot (3 asks). All done; 64 tests + tsc + static
build clean (decisions D27):
- **Merged the two stacked boxes into one** colour-coded card (`app/today/page.tsx`):
  the old amber "very hot right now" note + the green "Today's heat safety" card are now
  a single card that leads with the verdict, shows a **prominent, coloured "Best window
  to be outside"** chip (sun/moon + the window label), and folds the "it's hot now — that's
  why it's timed for the cooler window" line inside it. Dropped the unclear "TODAY'S HEAT
  SAFETY" caption.
- **Rest-of-day recovery guidance** (Note 2): new pure module `lib/physiology/recovery.ts`
  (`restOfDayGuidance`) — climate-tiered MILD/WARM/HOT/EXTREME advice for spending the rest
  of the day, split **with AC vs without AC**, keyed to the remaining-hours peak. Includes
  the evidence-based **fan caveat** (above ~35°C air a fan stops cooling / can dehydrate →
  wet skin, cool showers, seek a cooler space) via new constant `FAN_INEFFECTIVE_AIR_TEMP_C`.
  `client-program.ts` computes the remaining-hours peak feels-like/air-temp + "hot until ~Xpm"
  and adds `restOfDay` + `restOfDayPeakFeelsLikeC` to `TodayView`; new card on `/today`.
- **Science review** (Note 3, owner chose "recommendations + recovery"): kept the validated
  safety thresholds and dose/ramp numbers (already evidence-based, pending clinician sign-off
  Q1); added the recovery model, made the post-session step **active cooling**, and documented
  the science + sources on `app/how-it-works/` (new "After your session" section; added Périard
  2015 and CDC/EPA/WHO fan sources). Parked one refinement as open-questions **Q5**
  (self-reported sweat response isn't yet used in feedback scoring).
- New icons `Home`/`Wind`; new tests `recovery.test.ts` (6).

## 2026-06-29 — Trust pages, PWA, real calendar + progress trends

Owner picked 3 of the suggested improvements (skipped data export/edit-setup). All done,
verified in browser (decisions D24–D26):
- **Trust pages**: `app/how-it-works/` (the science + sources) and `app/privacy/` (no-data
  story + medical disclaimer + terms). Footer links added in `layout.tsx`.
- **PWA / installable**: flame app icon (app/icon.svg + generated PNGs 192/512/maskable +
  app/apple-icon.png, made via headless-chromium render), `public/manifest.webmanifest`,
  theme-color, `public/sw.js` (network-first, same-origin only) registered in production
  via `app/sw-register.tsx`. Verified manifest/icons/sw land in `out/`.
- **Real calendar**: program day now derived from the real date via
  `currentProgramDay(state)` (start date + `state.dayOffset`); replaces the advance-on-log
  cursor (supersedes D12). Skipped real days now register as missed (decay). Log no longer
  advances; shows "✓ Logged today". **Dev-only** "Simulate next day" button (hidden in the
  production build) bumps `dayOffset` for testing.
- **Progress trends**: `app/progress-trends.tsx` — sparklines of overall feeling / sweat /
  effort / sleep / thirst over logged days, flagged improving/steady/watch (shows at ≥2 logs).
- 58 tests, tsc, and static build all clean.

## 2026-06-29 — Visual redesign (warm "heat" design system)

Owner asked to make it more user-friendly / visually attractive. Added a cohesive warm
theme, NO logic changes:
- `app/globals.css`: warm sunrise-glow background; `.rise` entrance animation.
- `app/icons.tsx`: inline Lucide-style icon set (Flame, Sun, Moon, Droplet, Thermometer,
  ShieldCheck, Alert, Clock, Activity, MapPin, ChevronDown, ArrowRight, etc.).
- `app/brand.tsx`: gradient flame logo + "BaseHeat".
- `lib/units.ts`: `heatTextColor()` — colors "feels like"/day temps by heat level
  (emerald→amber→orange→red).
- Redesigned all surfaces: onboarding (gradient hero, persona cards w/ icons), today
  (gradient hero + conditions w/ icons + heat-colored feels-like, icon pills on the plan,
  shield/alert on safety, gradient CTA), program list (icons, heat-colored temps, chevron),
  log (emoji scale for "overall", gradient CTA). tsc + build clean; screenshots verified.

## 2026-06-29 — Clarified the safety banner

Owner: the green status banner ("Clear to go — gently") didn't say WHAT it was judging.
Added a "TODAY'S HEAT SAFETY" caption + a plain-language subtitle per level (NORMAL/CAUTION/
HARD_STOP) in `app/today/page.tsx`, tying it to the exposure window. NORMAL now reads "Good
to go — gently / The window you'll exercise in is in the safe range…".

## 2026-06-29 — Onboarding: live place autocomplete

Owner: the location fields were a "black box" (no idea if a place would resolve). Added live
suggestions. New `searchPlaces(query, count)` in open-meteo (multi-result geocoding) +
`app/onboarding/PlaceInput.tsx` (debounced 250ms, race-guarded, dropdown of matches,
Enter-picks-top, "✓ {label}" confirmation once chosen). OnboardingForm now holds controlled
text + selected `GeoResult` for current/origin; submit uses the picked coords, else falls
back to `geocode(text)`. tsc + build clean; verified live (typing "Slivo" → 5 real matches,
pick → ✓ confirmation → onboards).

## 2026-06-29 — Merged Today + Full plan into one page

Owner wanted a single window: today's plan as the focus, other days visible on scroll. Done.
`/today` is now the single main page: today's full plan at top → "Your program" section
below (adaptation meter + caveat + the rest of the days, expandable; today excluded since
it's shown in full above) → sticky "Log how today went" button. Tabs removed (`app/nav.tsx`
deleted); `/plan` now redirects to `/today`. Extracted `app/program-list.tsx`
(`ProgramSection` + expandable `DayRow`). `/today` fetches both builders via `Promise.all`.
tsc + 58 tests + static build all clean; verified in browser (today plan + program both
present, no tabs, /plan→/today).

## 2026-06-29 — Full plan: every day expandable to its preliminary plan

Owner wanted to see each day's full plan, not just the one-liner. `ProgramDay` now carries a
`detail` (headline/steps/hydration/rationale/cautions) for today+future days (built from the
per-day `generateDayPlan`; past days = null). `/plan` rows are now tappable buttons (chevron)
that expand inline: today → full plan + link to the live page; future → "Preliminary…" note +
steps/hydration/why (headline hidden to avoid "Today:" wording); past → "target was X, you
did/skipped, felt 😄". Passed `safestWindowLabel` to projected days so steps name the real
window. tsc + 58 tests clean; verified in browser.

## 2026-06-29 — Origin baseline = 21-day decay-weighted recent home weather

Owner-requested improvement (decisions D23). Replaced the crude origin-baseline proxy with
the home's REAL last 21 days of weather: `recentOriginBaselineHeatIndexC` (Open-Meteo
`past_days`) → decay-weighted average of daily-peak heat index (`decayWeightedMean`, ~14-day
half-life; recent days count more, matching how adaptation fades). Why: recency captures
"what your body is used to" AND the season automatically; yearly avg / single day are both
wrong. Falls back to band → temperate. Onboarding explains it. Verified live: Karlstad →
23.4°C → gap ~15°C vs Slivo Pole ("big jump", gentle 27 min). 58 tests pass. Existing users
must "Start over" to recompute the baseline (it's set once at onboarding, which is correct).

## 2026-06-29 — Bugfix: heat "gap" measured at the wrong moment

Owner reported (Karlstad → Slivo Pole, BG): rationale wrongly said "close to what your body
is used to" and the program temps showed the cool morning value, not the real heat. Root
cause: the gap was computed from the cool exposure-window heat, not the day's peak. Fixed
(decisions D22): gap now uses the **day's peak** + origin's **average daily peak**; Today &
program **display the peak** (e.g. 38°C); unified Today/program via one multi-day fetch +
`pickUpcomingWindow`; added a "very hot right now — plan is timed for {window}" note. Result:
gap ~13°C, "big jump", gentle 30-min start. 53 tests pass; typecheck clean. Dev server left
running on :3100 for the owner to test.

## 2026-06-29 — Re-architected to fully client-side (zero server storage) ✅

Owner is taking this public (own domain, worldwide) with **no logins, no personal-data
collection** to avoid GDPR/regulatory burden. So I rebuilt it privacy-by-design (full
reasoning in `decisions.md` D21):
- **All state in the browser** (`localStorage`, key `baseheat.state.v1`) via `lib/store.ts`.
- **Engine runs in the browser**; weather fetched browser-direct from Open-Meteo (CORS `*`),
  so location never touches a server. New `lib/client-program.ts` builds today + program
  (adaptation REPLAYED from logs — no plans stored).
- **All pages are Client Components** now (guard on a `ready` flag for hydration).
- **`output: "export"`** → `pnpm build` emits static `out/` for any CDN.
- **Removed**: Prisma/SQLite/libSQL, `lib/db.ts`, `lib/program.ts`, `lib/projection.ts`,
  `app/actions.ts`, `prisma/`; deps `@prisma/*`, `@libsql/client`, `prisma`, `zod`, `tsx`.
- Privacy footer added ("No accounts. No tracking. Everything stays on your device").
- **Verified** via real-browser E2E: onboard → today → log → day-2 adjusts → program view,
  with state confirmed in `localStorage`. 51 tests pass; static export build clean.

**State now**: app is empty/fresh (per-browser). `pnpm dev` → http://localhost:3100;
`pnpm build` → `out/`. The tested physiology engine is unchanged.

**Next**: hosting/domain (it's a static site — Cloudflare Pages / Netlify / GitHub Pages all
work), a short privacy/terms page, and a pre-launch legal sanity-check (open-questions Q2).
Also still worth doing someday: real-calendar day advancement + the clinician threshold
review (Q1).

## 2026-06-29 — Multi-day projected program view (`/plan`)

Owner asked for a several-day program (not just today), with future days clearly marked
as projections that change with progress/weather. Built:
- `lib/weather/open-meteo.ts` → `fetchMultiDayForecast` (1–16 days, grouped by day, each
  with its safest window + peak strain).
- `lib/projection.ts` → `buildProgramView`: past days (stored actuals + how they felt),
  today (live), future (PROJECTED — assumes +1 adaptation-day/day and uses the forecast;
  beyond the 16-day horizon it falls back to "typical"). Per-day outlook GOOD/TOUGH/SHELTER
  from the weather, an adaptation meter (% of `personaRampDays`), and a clear caveat.
- `app/plan/page.tsx` + `app/nav.tsx` (Today ↔ Full plan nav, added to both pages).
- Covers 3 of the owner's 4 picks at once: multi-day plan, heat outlook, progress/history.
- Verified via browser: past/today/future render; doses climb 45→48→50→…→75; hotter
  forecast mornings correctly cap to "Go gentle". 51 tests pass, build clean.

**Still open from that batch: "open it on my phone."** It's environment setup (WSL2) with a
privacy tradeoff — parked for the owner to choose private-LAN vs temporary public tunnel
(see `open-questions.md` Q2). The app is already mobile-friendly (verified at 420px).

## 2026-06-29 — Tuned the plan & safety logic (owner-requested)

Owner chose to refine the physiology before adding features. Changes (full reasoning in
`decisions.md` D16–D18):
- **Ramp**: redesigned so day-one is a meaningful, gap-scaled fraction of a per-persona
  full dose and climbs to the real 60–90 min stimulus by end of week 1–2 (was a too-timid
  ~13 min start). New named params in `constants.ts` (`PERSONA_PROGRAM`, `RAMP`); renamed
  `personaHorizonDays`→`personaRampDays`, `personaCeilingMinutes`→`personaFullDoseMinutes`.
- **Screening**: now escalates to HIGH on compounding combinations (e.g. 65+ on a diuretic),
  not just single flags.
- **Thresholds**: reviewed and deliberately kept (documented why).
- Tests: 51 pass (added 5). Typecheck + build clean.

Next natural step is **Phase 4 (history/trends + polish)** unless the owner wants more tuning.

## 2026-06-26 — Session 1: Phases 0–3 done, runnable v1 reached ✅

**Outcome: the core daily loop is built, runnable, and verified end-to-end.**
A user can onboard (goal + origin + current location + health screening), get today's
live-weather-driven, safety-bounded plan, log how they felt, and watch tomorrow's plan
visibly adjust — with the safety overlay active throughout.

**Built this session**
- *Phase 0* — Next.js 16 + TS + Tailwind 4 scaffold on **port 3100**; SQLite via Prisma 7 +
  libSQL adapter (`lib/db.ts`), schema (Profile/DayPlan/DayLog/WeatherSnapshot); continuity
  docs + `CLAUDE.md`.
- *Phase 1* — Pure, tested physiology core in `lib/physiology/`: `heat-math` (NWS heat
  index, Stull wet-bulb, WBGT est.), `safety` (hard stop + screening tiers, the
  non-bypassable overlay), `acclimatization` (gap, ramp, decay, feedback scoring),
  `plan-engine` (persona-aware). **46 Vitest tests pass.**
- *Phase 2* — `lib/weather/open-meteo.ts`: geocoding (handles "City, State"), forecast,
  safest-window picker, origin-baseline resolver. Verified against live Open-Meteo.
- *Phase 3* — Orchestration `lib/program.ts` + server actions `app/actions.ts` + screens
  (`/onboarding`, `/today`, `/log`) + root redirect. **Verified via a real-browser E2E**
  (onboard Phoenix → Day 1 plan → log good day → Day 2 shows "Advanced ↑ 13→16 min").
  Production `pnpm build` passes.

**State of the app right now**
- DB is **empty** (reset after testing) so the next run starts at a clean onboarding.
- Dev server is **stopped**. Start it with `pnpm dev` → http://localhost:3100.

**Not done yet — Phase 4 (polish & honesty), the natural next milestone**
- Progress/history view (trend of feedback markers, plan history) — main remaining feature.
- Decay is implemented in the engine (`updateAdaptationDays`) but not yet surfaced for
  real skipped calendar days (the demo advances days explicitly via "Save & see tomorrow").
- Per-persona tone is in the rationale; vacationer honesty note is present. Could deepen.
- The day model is a **cursor** (`Profile.currentDay`) advanced on log, so the loop is
  demoable in one sitting; real-calendar-day handling is a later choice (see decisions D12).

**Open for the owner** (see `open-questions.md`): clinical review of thresholds (Q1);
deploy/phone/multi-user (Q2); origin-baseline modeling (Q3); units default (Q4).

**Useful commands**
- `pnpm dev` → http://localhost:3100 · `pnpm test` (46 tests) · `pnpm build`
- `pnpm db:studio` browse data · `pnpm db:push` apply schema

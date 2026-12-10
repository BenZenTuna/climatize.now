# Open Questions (for the owner)

Things genuinely needing your input, parked so they don't block the build. I'll bring
these to you at check-ins. Resolved items move to the bottom with the answer.

---

## Open

### Q1 — Clinical review of the safety numbers (important before any real use)
The hard environmental stop (extreme wet-bulb / heat-index thresholds) and the health-
screening rules (which conditions/medications/ages cap or withhold a plan) are my best,
**source-cited** starting points drawn from public guidance (NWS heat-index bands, WBGT
flag systems, heat-illness literature). They are coded as clearly-labeled, tunable
constants. **Before this is ever used by real people, a clinician should sanity-check
them.** Not a blocker for the prototype. (2026-07-04: this now also covers
`HEAT_STIMULUS_FLOOR_C` = 26.7°C / 80°F — the day-peak "feels-like" below which the heat
programme stands down as "not enough heat to train"; see decisions D39.)
(2026-12-08: and the new modes' numbers — keep-it `MAINTAIN` (a session every 2 days, decay after a
3-day gap, "welcome back" after 7) and pre-trip `PRETRIP` (14-day window, 40°C bath 15→40 min or
sauna 8→20 min, 38°C and ×0.7 for elevated risk, withheld for high risk, 2 rest days after feeling
unwell); see D44 and D49.)

### Q2a — Hosting & domain (now that it's a static site)
**Resolved direction:** public, worldwide, **anonymous, no logins, no data collection** →
rebuilt fully client-side (decisions D21). `pnpm build` emits a static `out/` folder.
**Still needs you:** which host + domain? Cloudflare Pages, Netlify, GitHub Pages, or Vercel
all serve `out/` for free/cheap — I can set up whichever you pick and wire your domain.

### Q2b — Privacy/terms note + legal sanity-check (before launch)
Storing nothing server-side minimizes exposure, but a public health-adjacent tool should
still show a short **privacy note** (we keep the "wellness, not medical advice" framing) and
ideally get a quick **legal/clinician sanity-check**. I can draft the privacy/disclaimer
copy; the legal review is yours to arrange. Not a blocker to keep building.

### Q3 — How should "origin baseline" be captured?
Currently: from the origin location's recent conditions as a proxy for what your body is
used to, with a manual override (cool / temperate / warm / hot-humid). Alternative: ask
the user to self-describe their tolerance directly. Tell me if the proxy feels wrong and
I'll adjust the model.

### Q4 — Units default
Showing °C with a one-tap °F toggle. If your users are mostly US-based, I can default the
toggle to °F. (Trivial to change.)
2026-12-08: sign-up now picks the default from the browser's language (en-US and the other °F
countries → °F, everyone else → °C); still one tap to change. Close this if that's what you want.

### Q5 — Should self-reported sweat response feed the daily adjustment?
The daily check-in already asks how your sweat response felt (barely → quick & free), but the
scoring engine doesn't use that answer yet — it drives the plan from overall feeling, sleep,
thirst, exertion, headache/dizziness. Earlier, freer sweating is a genuine sign of adaptation,
so I could let a strong sweat response nudge progress up (and a stubbornly poor one hold it).
It's a small, defensible refinement; I left it out for now to avoid changing the tested scoring
without your nod. Say the word and I'll wire it in (with tests). Not a blocker.

### Q6 — Two new adaptation directions (owner brainstorm 2026-07-03)
Owner asked to design two new plan types "scientifically." **(a) heatwave mode is now BUILT**
(2026-07-03, decisions D38). **(b) cold adaptation remains proposed/parked** — the open decision
below is whether to green-light it as a v2 domain.

**(a) Sudden heatwave in a mild/Nordic climate — BUILT (see D38).**
The insight: temperate-zone heatwaves kill *because* the population is unacclimatized and has no
AC/infrastructure (2003 Europe, 2021 Pacific-NW heat dome); you usually can't finish a 7–14 day
acclimatization before/inside a short wave. So it's really two sub-modes:
  - *Anticipatory* (forecast shows a spike in N days): short-term heat acclimation via **artificial
    heat**, since there's no ambient heat to train in yet — post-exercise **hot bath** (~40°C, ~40 min,
    Zurawlew 2016/2018) or **sauna** (Nordic-perfect; Scoon 2007). 5–6 days buys partial but real
    protection.
  - *Acute* (wave is here): **cope, don't adapt** — behavioral cooling, hydration, activity timing,
    cool spaces, overnight recovery, check on the vulnerable. Mostly reuses `recovery.ts`,
    `overnight.ts`, the fan rule.
  Architecture fit is clean: a new persona (e.g. `HEATWAVE_READY`) where **origin == current** so the
  existing `heatGapC`→`rampTargetMinutes` already models the challenge; new bits are forecast
  spike-detection (multi-day fetch already exists), an **artificial-heat dose type**, and a
  prepare→cope phase switch. Sauna/bath needs cardiovascular gating (existing screening covers it).

**(b) Hot-climate person moving to a COLD country — LARGE lift, a parallel safety domain.**
Genuinely different physics: it inverts the safety overlay. Human cold adaptation is modest and
mostly behavioral — habituation (blunted distress, ~1–2 wks), metabolic (BAT / non-shivering
thermogenesis, weeks; hot-climate people start low so they *can* gain), insulative (slow), plus
local CIVD for hands/feet. Program = behavior-first (layering, wind/wet, progressive outdoor time,
graded cool showers) then optional metabolic conditioning. **Critical safety point with no heat
analog: habituation can MASK danger** — you feel fine while frostbite/hypothermia risk is unchanged.
  Needs a **parallel cold track** mirroring the heat modules: `cold-math` (wind chill, frostbite-time),
  a `cold-safety` overlay (env hard-stops on wind chill/extreme cold; **cold-specific screening** —
  cardiovascular, Raynaud's, cold-induced asthma; **hypothermia/frostbite/trench-foot recognition** +
  a "shivering stopped = emergency" stop-now list), a gentler habituation ramp, a cold plan-engine.
  Store gains a `domain: HEAT | COLD` flag; the gap inverts (`originBaseline − currentWindChill`).
  **Cold-water immersion (cold-shock gasp reflex → drowning/cardiac) must be gated hard or excluded**
  in favour of cold showers/air. Reuses the store, weather layer, daily-loop UX, and privacy model.

_(2026-07-04, D39): distinct from building the cold domain, the HEAT app now handles a cold/cool
DESTINATION honestly — when the day's peak feels-like is below the heat-training floor it stands the
heat programme down ("it's cooler than your body is used to — heat tolerance fades gently; we resume on
warm days") with 0 heat-minutes and gives NO cold-exposure advice. That closes the "unrealistic
guidance for colder cities" bug without committing to (b). Green-lighting (b) would ADD real
cold-adaptation training on top of this._

**Recommendation:** (a) is done; **(b) is the live decision** — green-light cold as a v2 domain? It's
compelling and on-brand ("climatize" both ways) but doubles the safety surface (its own overlay +
its own clinician review). **Both** lean on the clinician sign-off parked in **Q1**; the heatwave
sauna/hot-bath contraindications specifically want a clinician's eyes before real-world use.

---

## Resolved

_(none yet)_

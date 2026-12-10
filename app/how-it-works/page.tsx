import Link from "next/link";
import type { Metadata } from "next";
import { Brand } from "@/app/brand";
import { Thermometer, Droplet, ShieldCheck, Activity, Sparkle, Home, Sun, MapPin } from "@/app/icons";

export const metadata: Metadata = {
  title: "How climatize.now works — the science",
  description:
    "How climatize.now reads real heat strain, estimates your baseline, and builds a safe, gradual heat-adaptation plan — in plain language, with sources.",
};

function Section({
  icon,
  title,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
      <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
        <span className="text-orange-500">{icon}</span>
        {title}
      </h2>
      <div className="mt-2 space-y-2 text-sm leading-relaxed text-slate-600">{children}</div>
    </section>
  );
}

// Verified canonical source URLs (DOIs / official guidance pages).
const SRC = {
  nwsHeatIndex: "https://www.wpc.ncep.noaa.gov/html/heatindex_equation.shtml",
  stullWetBulb: "https://doi.org/10.1175/JAMC-D-11-0143.1",
  vecellio: "https://doi.org/10.1152/japplphysiol.00738.2021",
  periard: "https://doi.org/10.1111/sms.12408",
  acsm: "https://pubmed.ncbi.nlm.nih.gov/17473783/",
  fanModelling: "https://doi.org/10.1016/S2542-5196(21)00136-4",
  cdcHeat: "https://www.cdc.gov/heat-health/about/index.html",
  whoHeat: "https://www.who.int/news-room/fact-sheets/detail/climate-change-heat-and-health",
  pandolf: "https://doi.org/10.1055/s-2007-971985",
  daanen: "https://doi.org/10.1007/s40279-017-0808-x",
  racinais: "https://doi.org/10.1136/bjsports-2015-094915",
  zurawlew: "https://doi.org/10.1111/sms.12638",
  scoon: "https://doi.org/10.1016/j.jsams.2006.06.009",
  epaAqi: "https://www.airnow.gov/aqi/aqi-basics/",
  whoUv: "https://www.who.int/news-room/questions-and-answers/item/radiation-the-ultraviolet-uv-index",
  era5: "https://open-meteo.com/en/docs/historical-weather-api",
} as const;

function Src({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="text-orange-700 underline decoration-orange-300 underline-offset-2 hover:decoration-orange-500"
    >
      {children}
    </a>
  );
}

function Eq({ children }: { children: React.ReactNode }) {
  return (
    <div className="my-1.5 overflow-x-auto rounded-lg bg-slate-50 px-3 py-2 font-mono text-[12px] leading-relaxed text-slate-700">
      {children}
    </div>
  );
}

export default function HowItWorks() {
  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-8 sm:px-5">
      <Brand className="mb-6" />
      <Link href="/" className="text-sm text-slate-400 hover:text-slate-600">
        ← Back to climatize.now
      </Link>

      <header className="mt-3 mb-6">
        <h1 className="text-3xl font-bold text-slate-900">How it works</h1>
        <p className="mt-2 text-slate-600">
          climatize.now is a transparent, rules-based coach for adapting to heat safely.{" "}
          <strong>There is no AI running in the app</strong> — its recommendations were designed and
          programmed with the help of AI during development, then fixed as published physiology you can
          read here, line by line.
        </p>
      </header>

      <div className="flex flex-col gap-4">
        <Section icon={<Thermometer className="h-5 w-5" />} title="We read the real heat, not just the temperature">
          <p>
            Your body cools by evaporating sweat. High humidity blocks that, so the same air
            temperature can be harmless or dangerous depending on the moisture in the air. So we
            never drive anything from dry temperature alone. Instead we compute:
          </p>
          <ul className="list-disc space-y-1 pl-5">
            <li>
              <Src href={SRC.nwsHeatIndex}><strong>Heat index</strong></Src> (the &quot;feels-like&quot;)
              from temperature + humidity — the US National Weather Service Rothfusz regression.
            </li>
            <li>
              <Src href={SRC.stullWetBulb}><strong>Wet-bulb temperature</strong></Src> — how much
              evaporative cooling is even possible (Stull 2011 approximation).
            </li>
            <li>
              <Src href={SRC.acsm}><strong>A WBGT estimate</strong></Src> — a combined heat-stress
              measure used in sport and the military.
            </li>
          </ul>
        </Section>

        <Section icon={<Droplet className="h-5 w-5" />} title="Your baseline = the heat you're used to">
          <p>
            Heat tolerance is short-term: you{" "}
            <Src href={SRC.periard}>build it in about 1–2 weeks</Src> of heat exposure and lose it
            over 2–4 weeks without. So &quot;what your body is used to&quot; is best captured by
            the heat you&apos;ve actually lived through recently — not a yearly average (which
            ignores the season) and not a single day (too noisy).
          </p>
          <p>
            We estimate it from your home city&apos;s <strong>last ~3 weeks of real weather</strong>,
            taking each day&apos;s peak and weighting recent days more heavily (a ~2-week half-life)
            — exactly how the adaptation itself fades.
          </p>
        </Section>

        <Section icon={<Sparkle className="h-5 w-5" />} title="The gap drives the plan">
          <p>
            The personalization comes from one number: the <strong>gap</strong> between how hot it
            gets where you are now (the day&apos;s peak) and that home baseline. A big gap means
            start gentler and ramp slower; a small gap needs little.
          </p>
        </Section>

        <Section icon={<Activity className="h-5 w-5" />} title="The daily plan ramps gently to a real dose">
          <p>
            The adaptation stimulus is roughly{" "}
            <Src href={SRC.periard}><strong>60–90 minutes of raised core temperature</strong></Src>{" "}
            a day, from heat exposure with light activity. We start you at a gap-scaled fraction of
            that and build up over about two weeks, with most of the gains in the first week. We also
            pick the <strong>safest time-of-day window</strong> so you exercise when it&apos;s
            coolest, and we adjust tomorrow based on how today felt — good days advance, rough days
            pull back, and a warning sign means a rest day.
          </p>
          <p>
            If you stop, adaptation <strong>decays</strong> — noticeable within about a week — so the
            plan accounts for missed days too.
          </p>
        </Section>

        <Section icon={<Home className="h-5 w-5" />} title="After your session: cool down and recover">
          <p>
            Adaptation is driven by the daily <strong>dose</strong> of heat — the timed session — not
            by baking all day. So once you&apos;ve done it, the rest of the day is for{" "}
            <strong>recovering and avoiding extra heat strain</strong>: cool down, hydrate, and sleep
            well (a lot of the adaptation consolidates with rest). Resting somewhere cool — even
            air-conditioned — won&apos;t undo your progress.
          </p>
          <p>
            So every plan includes <strong>climate-specific guidance for the rest of the day</strong>,
            with and without air conditioning. Whether a fan helps{" "}
            <Src href={SRC.fanModelling}>depends on <strong>both temperature and humidity</strong></Src>:{" "}
            in humid heat, moving air keeps cooling you
            well past skin temperature because it drives evaporation from wet skin — but in hot,{" "}
            <em>dry</em> air (very roughly above 35°C / 95°F, and higher when it&apos;s humid) a fan alone
            can stop cooling and even speed dehydration. So we tell you when to wet your skin so moving
            air still helps, take cool showers, and seek a cooler space, rather than rely on a fan alone.
          </p>
          <p>
            <strong>Nights matter too.</strong> Adapting well depends on shedding the day&apos;s heat
            overnight and sleeping — and humidity is what quietly prevents that: a high dew point keeps
            nights warm and sticky, so the air never really cools and sweat can&apos;t evaporate at rest.
            When tonight won&apos;t cool off we flag it and nudge you toward a cooler sleeping space; and
            if you sleep badly in the heat, the next morning&apos;s check-in eases your plan
            automatically.
          </p>
        </Section>

        <Section icon={<Sun className="h-5 w-5" />} title="The other things about being outside: air &amp; sun">
          <p>
            A heat session is <strong>outdoor exertion</strong>, and exercise makes you breathe harder
            and stay in the sun longer — so two other outdoor hazards bracket it, and we surface both
            alongside the heat. Neither changes the heat plan; they inform it.
          </p>
          <p>
            <strong>Air quality.</strong> We read the live{" "}
            <Src href={SRC.epaAqi}>US EPA Air Quality Index</Src> for where you are. Because harder
            breathing means inhaling more pollution, the advice tightens a step earlier than passive
            &quot;just being outside&quot; guidance: once air is unhealthy for sensitive groups
            (AQI 101+) we suggest keeping the session shorter or moving it indoors — a warm room still
            gives the heat stimulus — and higher still we say skip outdoor exertion.
          </p>
          <p>
            <strong>UV.</strong> We show today&apos;s peak{" "}
            <Src href={SRC.whoUv}>WHO Global Solar UV Index</Src> with the sun-protection level that goes
            with it. There&apos;s a happy overlap here: the cooler morning and evening windows the plan
            already steers you toward are also the <em>low-UV</em> hours, so timing your exposure for the
            heat tends to reduce your sun load at the same time. Air-quality and UV data come from
            Open-Meteo, fetched in your browser like the weather — nothing extra is sent anywhere.
          </p>
        </Section>

        <Section icon={<ShieldCheck className="h-5 w-5" />} title="Safety always wins">
          <p>
            A safety layer sits above everything and can never be bypassed by your goal or progress:
          </p>
          <ul className="list-disc space-y-1 pl-5">
            <li>
              A <strong>hard stop</strong> in extreme conditions (around{" "}
              <Src href={SRC.vecellio}>wet-bulb 28°C</Src>, heat index 39°C / 103°F, or WBGT 31°C) —
              shelter and cooling only, no exposure.
            </li>
            <li>
              <strong>Health screening</strong> at sign-up (heart/kidney conditions, pregnancy, age
              extremes, and medications like diuretics, beta-blockers or anticholinergics) that caps
              or withholds plans — especially for risky combinations.
            </li>
            <li>
              Plain <strong>heat-exhaustion vs heat-stroke</strong> recognition and a clear
              &quot;stop and seek help now&quot; list on every plan.
            </li>
          </ul>
        </Section>

        <Section icon={<Activity className="h-5 w-5" />} title="The calculation, step by step">
          <p>
            For the curious, here is the exact pipeline that turns today&apos;s weather and your
            profile into a number of minutes. Every value below is computed in your browser from fixed
            formulas and constants — no server, no live AI.
          </p>

          <p className="mt-2 font-semibold text-slate-700">1. Read the real heat (three numbers)</p>
          <p>
            From the hourly air temperature and humidity we compute a{" "}
            <Src href={SRC.nwsHeatIndex}>heat index</Src> (feels-like), a{" "}
            <Src href={SRC.stullWetBulb}>wet-bulb temperature</Src> (how much evaporative cooling is
            possible), and a <Src href={SRC.acsm}>WBGT</Src> heat-stress estimate:
          </p>
          <Eq>WBGT ≈ 0.7 × wet-bulb + 0.3 × air-temp&nbsp;&nbsp;(+ up to 3°C in open sun)</Eq>

          <p className="mt-3 font-semibold text-slate-700">2. Your baseline and the gap</p>
          <p>
            Your baseline is a decay-weighted average of your home city&apos;s daily-peak heat index
            over the last ~21 days (a ~2-week half-life, mirroring how{" "}
            <Src href={SRC.periard}>acclimatization fades</Src>). The whole plan is driven by one
            number:
          </p>
          <Eq>gap = today&apos;s peak feels-like − your home baseline&nbsp;&nbsp;(in °C)</Eq>

          <p className="mt-3 font-semibold text-slate-700">3. The base dose (minutes)</p>
          <p>Each goal has a full daily dose and a ramp length:</p>
          <ul className="list-disc space-y-1 pl-5">
            <li>Adapt to a hotter place — <strong>75 min</strong>, ramped over ~8 days.</li>
            <li>Restore my sweat response — <strong>60 min</strong>, ramped over ~14 days.</li>
            <li>Make the most of a short trip — <strong>35 min</strong>, ramped over ~4 days.</li>
          </ul>
          <p className="mt-1.5">
            A bigger gap starts you lower and climbs more slowly. A &quot;gap penalty&quot; slides from
            0 to 1 as the gap grows from 2°C to 18°C; it sets the starting dose (60% of the full dose
            at a tiny gap, down to 30% at a big one), stretches the ramp by up to 40%, and makes the
            early climb more gradual:
          </p>
          <Eq>target = start + (full − start) × progress ^ ease&nbsp;&nbsp;·&nbsp;&nbsp;progress = adaptation-days ÷ ramp-days</Eq>

          <p className="mt-3 font-semibold text-slate-700">4. Yesterday&apos;s check-in nudges it</p>
          <ul className="list-disc space-y-1 pl-5">
            <li>Warning signs (or dizziness + nausea together) → a rest day, and we ease the ramp back.</li>
            <li>Session not completed → hold at the same target.</li>
            <li>
              A &quot;strain&quot; tally of low mood, poor sleep, headache, high thirst, hard effort or
              dizziness — <strong>2 or more → reduce</strong> today by about 40%.
            </li>
            <li>A clean, good day → advance a little; anything in between → hold.</li>
          </ul>

          <p className="mt-3 font-semibold text-slate-700">5. Safety caps — the overlay always wins</p>
          <p>
            These gates sit above the whole calculation and can only ever <em>lower</em> the dose,
            never raise it:
          </p>
          <ul className="list-disc space-y-1 pl-5">
            <li>
              <strong>Caution</strong> (wet-bulb ≥ 25°C, or feels-like ≥ 32°C / 90°F, or WBGT ≥ 28°C)
              → capped to ~20–25 min of light activity only.
            </li>
            <li>
              <strong>Hard stop</strong> (<Src href={SRC.vecellio}>wet-bulb ≥ 28°C</Src>, or feels-like
              ≥ 39°C / 103°F, or WBGT ≥ 31°C) → no exposure; shelter and cool.
            </li>
            <li>
              Your <strong>health screening</strong> tightens every threshold (by 2–3°C) and caps the
              minutes (elevated risk ×0.7; higher risk ≤ 20 min and passive only).
            </li>
          </ul>
          <p className="mt-1.5">
            The thresholds are deliberately conservative: the critical wet-bulb limit for{" "}
            <Src href={SRC.vecellio}>young, healthy adults is already ~30–31°C</Src>, so ours sit below
            it — and exposure is always timed to the coolest safe window.
          </p>

          <p className="mt-3 rounded-xl border border-orange-100 bg-orange-50/60 px-3 py-2.5 text-[13px] leading-relaxed text-slate-700">
            <strong>Worked example.</strong> You arrive somewhere that peaks at feels-like ~38°C from a
            home baseline of ~24°C → a 14°C gap. For &quot;Adapt to a hotter place&quot; (full 75 min),
            that gap sets the starting fraction near 38%, so the base target is about 28 minutes.
            Because feels-like 38°C is in the caution band, the overlay trims it to 25 minutes of light
            activity in the coolest window — and if the wet-bulb reads 28°C it becomes a rest-and-cool
            day instead, whatever your goal.
          </p>
        </Section>

        <Section icon={<MapPin className="h-5 w-5" />} title="Before you travel, after the program, and offline">
          <p>
            <strong>Before you travel.</strong> Tell it you&apos;re &quot;not there yet&quot; and when
            you arrive, and the two weeks before become an at-home prep plan: a warm bath (about
            40°C, building from 15 to 40 minutes) or a sauna after exercise — every other day at
            first, daily in the last week, then a rest day before you travel. Repeated passive heat
            like this{" "}
            <Src href={SRC.zurawlew}>starts the same adaptations</Src> the{" "}
            <Src href={SRC.racinais}>consensus guidance</Src> recommends building before going
            somewhere hot. Your health answers gate it exactly as they gate the main plan, and a
            session that left you unwell means two rest days. On arrival day the normal plan takes
            over — still starting gently, because real heat is a bigger load than a bath.
          </p>
          <p>
            <strong>After the program.</strong> Heat adaptation{" "}
            <Src href={SRC.daanen}>fades over a few weeks without heat</Src>, but{" "}
            <Src href={SRC.pandolf}>a session every two to three days</Src> holds most of it. So once
            the program ends, the plan switches to that rhythm: a keep-it session when one is due,
            rest days in between that don&apos;t count against you. Away for a week or more? You&apos;re
            asked what&apos;s true now — start fresh, update your details, or pick up where you were.
          </p>
          <p>
            <strong>Offline.</strong> If the weather can&apos;t be read, you see the plan saved earlier
            the same day for the same place, clearly marked with the time it was saved. An older plan
            is never reused as today&apos;s — without today&apos;s weather the safety checks can&apos;t
            run, so no heat session is suggested until the weather is back. The warning signs are
            always there.
          </p>
        </Section>

        <Section icon={<Sparkle className="h-5 w-5" />} title="What we deliberately don't do">
          <ul className="list-disc space-y-1 pl-5">
            <li>
              No AI or machine-learning model runs in the app — the recommendations were built with AI
              during development, then fixed as transparent, auditable rules.
            </li>
            <li>No accounts, no personal tracking — everything stays in your browser (see Privacy).</li>
            <li>
              No medical claims — this is{" "}
              <strong>wellbeing guidance, not a medical device or medical advice</strong>.
            </li>
          </ul>
        </Section>

        <section className="rounded-2xl border border-slate-100 bg-white p-5 text-sm text-slate-500 shadow-sm">
          <h2 className="text-sm font-semibold text-slate-700">Sources</h2>
          <ul className="mt-2 list-disc space-y-1.5 pl-5">
            <li>
              US National Weather Service —{" "}
              <Src href={SRC.nwsHeatIndex}>Heat Index (Rothfusz regression)</Src>.
            </li>
            <li>
              Stull, R. (2011),{" "}
              <Src href={SRC.stullWetBulb}>
                &quot;Wet-Bulb Temperature from Relative Humidity and Air Temperature&quot;
              </Src>
              , J. Appl. Meteorol. Climatol.
            </li>
            <li>
              <Src href={SRC.acsm}>ACSM position stand on exertional heat illness</Src> (2007); US Army
              WBGT flag system.
            </li>
            <li>
              <Src href={SRC.vecellio}>Vecellio et al. (2022)</Src>, critical wet-bulb limits for young,
              healthy adults (PSU HEAT), J. Appl. Physiol.
            </li>
            <li>
              <Src href={SRC.periard}>Périard, Racinais &amp; Sawka (2015)</Src>, &quot;Adaptations and
              mechanisms of human heat acclimation,&quot; Scand. J. Med. Sci. Sports (timeline ~7–14
              days; decay over ~2–4 weeks).
            </li>
            <li>
              US <Src href={SRC.cdcHeat}>CDC</Src> and <Src href={SRC.whoHeat}>WHO</Src> heat-health and
              fan-use guidance during heatwaves.
            </li>
            <li>
              <Src href={SRC.fanModelling}>Morris, Jay et al. (2021)</Src> — biophysical modelling of fan
              use (beneficial in warm-humid heat, detrimental in very-hot-dry heat), Lancet Planet.
              Health.
            </li>
            <li>
              Warm-night (&quot;tropical night&quot;) heat-mortality and sleep-in-heat literature —
              overnight cooling and recovery.
            </li>
            <li>
              <Src href={SRC.pandolf}>Pandolf (1998)</Src>, &quot;Time course of heat acclimation and its
              decay,&quot; Int. J. Sports Med.; <Src href={SRC.daanen}>Daanen, Racinais &amp; Périard
              (2018)</Src>, &quot;Heat acclimation decay and re-induction,&quot; Sports Med. — the keep-it
              rhythm.
            </li>
            <li>
              <Src href={SRC.racinais}>Racinais et al. (2015)</Src>, consensus recommendations on training
              and competing in the heat, Br. J. Sports Med.; <Src href={SRC.zurawlew}>Zurawlew et al.
              (2016)</Src>, post-exercise hot-water immersion, Scand. J. Med. Sci. Sports;{" "}
              <Src href={SRC.scoon}>Scoon et al. (2007)</Src>, post-exercise sauna bathing, J. Sci. Med.
              Sport — the pre-trip prep.
            </li>
            <li>
              <Src href={SRC.epaAqi}>US EPA Air Quality Index (AQI) Basics</Src> and{" "}
              <Src href={SRC.whoUv}>WHO Global Solar UV Index</Src> — the air-quality and UV advisory
              categories.
            </li>
            <li>
              <Src href={SRC.era5}>Open-Meteo historical weather (ERA5 reanalysis)</Src> — the
              recent-years averages we compare today against for the &quot;vs. seasonal normal&quot;
              read.
            </li>
          </ul>
          <p className="mt-3">
            These thresholds are best-effort and pending review by a qualified clinician before
            real-world use.
          </p>
        </section>
      </div>

      <p className="mt-6 text-center text-xs text-slate-400">
        Wellbeing guidance, not medical advice. See our{" "}
        <Link href="/privacy" className="underline hover:text-slate-600">
          privacy &amp; terms
        </Link>
        .
      </p>
    </main>
  );
}

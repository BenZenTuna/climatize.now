import Link from "next/link";
import { Brand } from "@/app/brand";
import { CheckPanel } from "@/app/check/check-panel";
import { ReturningRedirect } from "@/app/returning-redirect";
import { ArrowRight, Clock, Droplet, Flame, MapPin, Sun, Thermometer } from "@/app/icons";

// The front door. A first-time visitor gets the idea in two lines and a useful answer
// before any sign-up: type a place, see how hot it is and the safest hours, then — if
// they want — a daily plan for that same place in three short steps.
//
// Someone who already has a plan goes straight to Today: an inline script does it before
// the first paint on a full page load (the saved plan lives in localStorage), and
// <ReturningRedirect> covers in-app navigation, where inline scripts don't run.

const REDIRECT_IF_SAVED = `try{if(localStorage.getItem("climatize.state.v1")||localStorage.getItem("baseheat.state.v1"))location.replace("/today")}catch(e){}`;

const STEPS = [
  {
    icon: <MapPin className="h-5 w-5" />,
    title: "Where you are, and where you're from",
    body: "Your body is used to the heat back home. The gap between that and here is what the plan works on.",
  },
  {
    icon: <Clock className="h-5 w-5" />,
    title: "Each day: how long, how hard, and when",
    body: "Read from today's live weather — the cooler window to be out, and a hard stop when it's too dangerous.",
  },
  {
    icon: <Droplet className="h-5 w-5" />,
    title: "A 30-second check-in",
    body: "Tell it how the day went. Tomorrow's plan eases off or steps up from that.",
  },
];

const FOR = [
  { icon: <Thermometer className="h-4 w-4" />, text: "Moving somewhere hot" },
  { icon: <Sun className="h-4 w-4" />, text: "A short trip in the heat" },
  { icon: <Flame className="h-4 w-4" />, text: "A heatwave at home" },
  { icon: <ArrowRight className="h-4 w-4" />, text: "Travelling soon — prepare before you go" },
];

export default function Home() {
  return (
    <main className="mx-auto w-full max-w-xl px-4 py-7 sm:px-5">
      <script suppressHydrationWarning dangerouslySetInnerHTML={{ __html: REDIRECT_IF_SAVED }} />
      <ReturningRedirect />

      <Brand className="mb-6" />

      <header className="rise">
        <h1 className="text-[30px] font-bold leading-[1.12] tracking-[-.025em] text-stone-900 sm:text-[36px]">
          Get used to the heat — <span className="text-orange-600">safely</span>.
        </h1>
        <p className="mt-3 text-[15.5px] leading-[1.55] text-stone-600">
          A daily plan that tells you how long to spend in the heat, how hard to go, and when — from
          where your body is used to and today&apos;s live weather. Free. No account. Nothing leaves your
          device.
        </p>
      </header>

      <section className="mt-6">
        <h2 className="mb-2 text-[13px] font-semibold uppercase tracking-[.08em] text-stone-500">
          Try it: how hot is it where you are?
        </h2>
        <CheckPanel />
      </section>

      <section className="mt-9">
        <h2 className="text-[18px] font-bold text-stone-900">How the daily plan works</h2>
        <ol className="mt-3 flex flex-col gap-3">
          {STEPS.map((s, i) => (
            <li key={i} className="flex items-start gap-3 rounded-2xl border border-[#f4ead9] bg-white p-3.5 shadow-sm">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-orange-100 text-orange-600">{s.icon}</span>
              <span>
                <span className="block font-semibold text-stone-900">{s.title}</span>
                <span className="mt-0.5 block text-[14px] leading-[1.5] text-stone-600">{s.body}</span>
              </span>
            </li>
          ))}
        </ol>
      </section>

      <section className="mt-7">
        <h2 className="text-[18px] font-bold text-stone-900">Made for</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {FOR.map((f) => (
            <span key={f.text} className="inline-flex items-center gap-1.5 rounded-full border border-orange-200 bg-orange-50 px-3 py-1.5 text-[13.5px] font-medium text-orange-800">
              <span className="text-orange-500">{f.icon}</span>
              {f.text}
            </span>
          ))}
        </div>
      </section>

      <Link
        href="/onboarding"
        className="mt-8 flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-orange-500 to-orange-600 px-5 py-3.5 font-semibold text-white shadow-lg shadow-orange-600/20 transition hover:from-orange-600 hover:to-orange-700"
      >
        Build my daily plan <ArrowRight className="h-4 w-4" />
      </Link>

      <p className="mt-5 text-center text-[12.5px] leading-[1.55] text-stone-500">
        Wellbeing guidance, not medical advice. The plan follows fixed, published rules — no AI runs
        while you use it.{" "}
        <Link href="/how-it-works" className="font-semibold text-orange-600 underline">
          How it works
        </Link>
      </p>
    </main>
  );
}

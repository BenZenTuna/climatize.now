import Link from "next/link";
import OnboardingForm from "./OnboardingForm";
import { Brand } from "@/app/brand";
import { Sun } from "@/app/icons";

export default function OnboardingPage() {
  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-8 sm:px-5">
      <Link href="/" aria-label="climatize.now home">
        <Brand className="mb-6" />
      </Link>
      <header className="rise mb-8 overflow-hidden rounded-3xl border border-orange-100 bg-gradient-to-br from-orange-500 to-amber-500 p-6 text-white shadow-sm">
        <Sun className="h-7 w-7 text-white/90" />
        <h1 className="mt-2 text-2xl font-bold leading-tight sm:text-3xl">
          Your heat plan in three short steps
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-white/90">
          Where you are and where your body is used to, a few health questions, then your first day —
          read from the live weather. Everything stays on your device.
        </p>
      </header>
      <p className="rise -mt-4 mb-6 text-center text-sm text-slate-500">
        Just want a quick read on the weather?{" "}
        <Link href="/check" className="font-semibold text-orange-500 underline">
          Check conditions now
        </Link>{" "}
        — no sign-up.
      </p>
      <OnboardingForm />
    </main>
  );
}

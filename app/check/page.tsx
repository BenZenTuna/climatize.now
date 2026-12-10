import type { Metadata } from "next";
import Link from "next/link";
import { Brand } from "@/app/brand";
import { Sun } from "@/app/icons";
import { CheckPanel } from "./check-panel";

export const metadata: Metadata = {
  title: "Is it safe out there right now?",
  description:
    "Check the live heat, the safest window to be outside, and the air & UV for any place — no sign-up, nothing saved.",
};

export default function CheckPage() {
  return (
    <main className="mx-auto w-full max-w-xl px-4 py-8 sm:px-5">
      <Link href="/" aria-label="climatize.now home">
        <Brand className="mb-6" />
      </Link>

      <header className="rise mb-6 overflow-hidden rounded-3xl border border-orange-100 bg-gradient-to-br from-orange-500 to-amber-500 p-6 text-white shadow-sm">
        <Sun className="h-7 w-7 text-white/90" />
        <h1 className="mt-2 text-2xl font-bold leading-tight sm:text-3xl">Is it safe out there right now?</h1>
        <p className="mt-2 text-sm leading-relaxed text-white/90">
          Check the live heat, the safest window to be outside, and the air &amp; UV for anywhere —
          no sign-up, nothing saved.
        </p>
      </header>

      <CheckPanel />

      <p className="mt-6 text-center text-sm text-slate-400">
        Already have a plan?{" "}
        <Link href="/today" className="text-orange-500 underline">
          Go to today
        </Link>
      </p>
    </main>
  );
}

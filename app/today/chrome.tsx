"use client";

// Screen chrome shared by the single-column Today screens (the mobile plan, pre-trip,
// welcome-back and offline screens): the header with the units toggle and the settings
// menu, the always-present warning-signs card, and the disclaimer line.

import { useState } from "react";
import { useRouter } from "next/navigation";
import { DC_CARD, DC_MONO_HEAD, DC_MONO_SMALL } from "@/app/dc-styles";
import { Alert, MapPin, RotateCcw, Settings } from "@/app/icons";
import { RecognitionList } from "@/app/today/shared";
import { RECOGNITION, DISCLAIMER } from "@/lib/physiology/constants";
import type { RecognitionGuidance, Units } from "@/lib/physiology/types";

export function BrandMark() {
  return (
    <div
      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[13px]"
      style={{ background: "linear-gradient(140deg,#fcd34d 0%,#f97316 55%,#ea580c 100%)", boxShadow: "0 7px 18px -6px rgba(234,88,12,.6)" }}
    >
      <svg width="40" height="40" viewBox="0 0 40 40" fill="none" aria-hidden>
        <g stroke="#fff" strokeWidth="1.9" strokeLinecap="round" opacity="0.95">
          <line x1="20" y1="8" x2="20" y2="12.5" />
          <line x1="11" y1="11.5" x2="13.6" y2="14.1" />
          <line x1="29" y1="11.5" x2="26.4" y2="14.1" />
        </g>
        <circle cx="20" cy="25" r="7" fill="#fff" opacity="0.96" />
        <rect x="6.5" y="27" width="27" height="2.4" rx="1.2" fill="#fff" opacity="0.96" />
        <rect x="11" y="31.4" width="18" height="2" rx="1" fill="#fff" opacity="0.62" />
      </svg>
    </div>
  );
}

export function UnitsToggle({ units, setUnits }: { units: Units; setUnits: (u: Units) => void }) {
  return (
    <div className="flex rounded-full border border-[#f0e7db] bg-white p-0.5 shadow-[0_1px_2px_rgba(28,25,23,.05)]">
      {(["C", "F"] as const).map((u) => (
        <button
          key={u}
          onClick={() => setUnits(u)}
          aria-pressed={units === u}
          className="cursor-pointer rounded-full px-3 py-[5px] font-mono text-[12px] font-bold transition-all"
          style={units === u ? { background: "#f97316", color: "#fff" } : { background: "transparent", color: "#78716c" }}
        >
          °{u}
        </button>
      ))}
    </div>
  );
}

/** Settings: change cities (keeps progress) or start over (erases everything, confirmed). */
export function SettingsMenu({ onStartOver }: { onStartOver: () => void }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const close = () => {
    setOpen(false);
    setConfirm(false);
  };
  return (
    <div className="relative">
      <button
        onClick={() => setOpen((s) => !s)}
        className="flex h-8 w-8 items-center justify-center rounded-full border border-[#f0e7db] bg-white shadow-[0_1px_2px_rgba(28,25,23,.05)] transition-colors hover:bg-orange-50"
        aria-label="Settings"
        aria-expanded={open}
      >
        <Settings className="h-[15px] w-[15px] text-stone-500" />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={close} />
          <div className="absolute right-0 top-10 z-20 w-[248px] overflow-hidden rounded-[14px] border border-[#f4ead9] bg-white text-left shadow-lg">
            {!confirm ? (
              <>
                <button
                  onClick={() => {
                    close();
                    router.push("/change-cities");
                  }}
                  className="flex w-full items-start gap-2.5 px-3.5 py-3 text-left hover:bg-orange-50"
                >
                  <MapPin className="mt-0.5 h-[17px] w-[17px] shrink-0 text-orange-500" />
                  <span>
                    <span className="block text-[13.5px] font-semibold text-stone-800">Change cities</span>
                    <span className="mt-0.5 block text-[11.5px] leading-[1.4] text-stone-500">
                      Keep your progress — just update where you are
                    </span>
                  </span>
                </button>
                <div className="h-px bg-[#f4ead9]" />
                <button
                  onClick={() => setConfirm(true)}
                  className="flex w-full items-start gap-2.5 px-3.5 py-3 text-left hover:bg-red-50"
                >
                  <RotateCcw className="mt-0.5 h-[17px] w-[17px] shrink-0 text-red-500" />
                  <span>
                    <span className="block text-[13.5px] font-semibold text-stone-800">Start from the beginning</span>
                    <span className="mt-0.5 block text-[11.5px] leading-[1.4] text-stone-500">
                      Erase everything and rebuild your plan
                    </span>
                  </span>
                </button>
              </>
            ) : (
              <div className="p-3.5">
                <div className="text-[13.5px] font-bold text-stone-900">Erase everything?</div>
                <p className="mt-1 text-[12px] leading-[1.5] text-stone-500">
                  This wipes your program, daily logs, and health answers, then starts a fresh setup. This
                  can&apos;t be undone.
                </p>
                <div className="mt-3 flex gap-2">
                  <button
                    onClick={onStartOver}
                    className="flex-1 rounded-lg bg-red-600 px-3 py-2 text-[12.5px] font-bold text-white hover:bg-red-700"
                  >
                    Yes, start over
                  </button>
                  <button
                    onClick={() => setConfirm(false)}
                    className="rounded-lg border border-stone-200 px-3 py-2 text-[12.5px] font-semibold text-stone-600 hover:bg-stone-50"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

export function AppHeader({
  subtitle,
  units,
  setUnits,
  onStartOver,
}: {
  subtitle: string;
  units: Units;
  setUnits: (u: Units) => void;
  onStartOver?: () => void;
}) {
  return (
    <header className="flex items-center justify-between">
      <div className="flex items-center gap-[11px]">
        <BrandMark />
        <div className="leading-none">
          <div className="text-[18px] font-bold tracking-[-.025em]">
            climatize<span className="text-[#f97316]">.now</span>
          </div>
          <div className={`${DC_MONO_SMALL} mt-1 tracking-[.16em]`}>{subtitle}</div>
        </div>
      </div>
      <div className="flex items-center gap-2">
        <UnitsToggle units={units} setUnits={setUnits} />
        {onStartOver && <SettingsMenu onStartOver={onStartOver} />}
      </div>
    </header>
  );
}

/** Heat-illness recognition + the stop-now list. Every plan screen shows it (safety rule). */
export function WarningSigns({ recognition = RECOGNITION }: { recognition?: RecognitionGuidance }) {
  return (
    <section className={DC_CARD}>
      <span className={`${DC_MONO_HEAD} flex items-center gap-1.5`}>
        <Alert className="h-3.5 w-3.5" /> Know the warning signs
      </span>
      <div className="mt-3 grid grid-cols-2 gap-3.5">
        <RecognitionList title="Heat exhaustion" items={recognition.heatExhaustion} head="#b45309" />
        <RecognitionList title="Heat stroke" items={recognition.heatStroke} head="#b91c1c" />
      </div>
      <div className="mt-3.5 rounded-[14px] border border-[#fecaca] bg-[#fef2f2] px-3 py-[11px]">
        <div className="flex items-center gap-1.5 text-[13px] font-bold text-[#b91c1c]">
          <Alert className="h-[15px] w-[15px]" /> Stop and get help now if:
        </div>
        <ul className="mt-1.5 list-disc pl-4 text-[12.5px] leading-[1.55] text-[#b91c1c]">
          {recognition.stopNow.map((s, i) => (
            <li key={i}>{s}</li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function Disclaimer({ text = DISCLAIMER }: { text?: string }) {
  return <p className="mt-1 text-center text-[11px] leading-[1.5] text-[#a8a29e]">{text}</p>;
}

export function Centered({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto flex min-h-[70vh] w-full max-w-xl flex-col items-center justify-center px-5 text-center">
      <svg className="mb-3 h-8 w-8 animate-pulse text-orange-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z" />
      </svg>
      {children}
    </main>
  );
}

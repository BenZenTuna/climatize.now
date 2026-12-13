"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

// Desktop-only left rail. The page's sections are listed here and the one being read is
// highlighted as you scroll, so the long page always says where you are. The check-in
// button and a small program meter stay in view; the secondary group holds the trust
// pages and the two settings actions from the phone's gear menu (Change cities =
// non-destructive; Start over = destructive, behind a confirm).

export type NavIcon = "sun" | "flame" | "cloud" | "trend" | "calendar" | "alert";
export interface NavSection {
  id: string;
  label: string;
  icon: NavIcon;
}

/** One program day in the sidebar meter. */
export type MeterDay = "done" | "skipped" | "none" | "today" | "future";

const ICON = "h-[18px] w-[18px] shrink-0";
const ICON_SM = "h-4 w-4 shrink-0";

function scrollToSection(id: string) {
  const el = document.getElementById(id);
  if (!el) return;
  const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  el.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  history.replaceState(null, "", `#${id}`);
}

/** Which section is being read: the last one whose top has passed a line near the top of the window. */
function useActiveSection(ids: string[]): string {
  const [active, setActive] = useState(ids[0]);
  const key = ids.join(",");
  useEffect(() => {
    const pick = () => {
      // The desktop layout is in the page on phones too, just hidden: nothing to track there.
      const first = document.getElementById(ids[0]);
      if (!first || first.offsetParent === null) return;
      const line = window.innerHeight * 0.3;
      let cur = ids[0];
      for (const id of ids) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= line) cur = id;
      }
      // At the very bottom the last (short) section can never reach the line.
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) cur = ids[ids.length - 1];
      setActive(cur);
    };
    pick();
    window.addEventListener("scroll", pick, { passive: true });
    window.addEventListener("resize", pick);
    return () => {
      window.removeEventListener("scroll", pick);
      window.removeEventListener("resize", pick);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return active;
}

export function Sidebar({
  sections,
  onStartOver,
  loggedToday,
  meter,
}: {
  sections: NavSection[];
  onStartOver: () => void;
  loggedToday: boolean;
  meter: { title: string; pct: number; days: MeterDay[]; foot: string };
}) {
  const [confirming, setConfirming] = useState(false);
  const active = useActiveSection(sections.map((s) => s.id));

  return (
    <aside className="sticky top-0 flex h-[100dvh] w-[244px] shrink-0 flex-col overflow-y-auto border-r border-[#f0e7db] bg-white/95 px-4 py-5">
      {/* Brand */}
      <Link href="/today" className="flex items-center gap-[11px] px-1.5 no-underline">
        <div
          className="flex h-10 w-10 items-center justify-center rounded-[13px]"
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
        <div className="leading-none">
          <div className="text-[17px] font-bold tracking-[-.025em] text-stone-900">
            climatize<span className="text-[#f97316]">.now</span>
          </div>
          <div className="mt-1 font-mono text-[9px] uppercase tracking-[.16em] text-[#a8a29e]">Heat adaptation</div>
        </div>
      </Link>

      {/* The day's one action */}
      <Link
        href="/log"
        className="mt-6 flex items-center justify-center gap-2 rounded-[14px] px-4 py-3 text-[14px] font-bold text-white no-underline transition-transform hover:-translate-y-px"
        style={{ background: "linear-gradient(135deg,#f97316,#ea580c)", boxShadow: "0 10px 22px -10px rgba(234,88,12,.65)" }}
      >
        <PencilIcon className="h-4 w-4" />
        {loggedToday ? "Update today's check-in" : "Log how today went"}
      </Link>
      {loggedToday && (
        <p className="mt-2 text-center text-[11.5px] font-semibold text-emerald-700">✓ Logged today — see you tomorrow</p>
      )}

      {/* On this page */}
      <div className="mt-6 px-3 font-mono text-[9.5px] uppercase tracking-[.14em] text-[#a8a29e]">On this page</div>
      <nav className="mt-2 flex flex-col gap-[2px]" aria-label="Sections">
        {sections.map((s) => {
          const on = s.id === active;
          const Icon = NAV_ICONS[s.icon];
          return (
            <a
              key={s.id}
              href={`#${s.id}`}
              aria-current={on ? "location" : undefined}
              onClick={(e) => {
                e.preventDefault();
                scrollToSection(s.id);
              }}
              className={`relative flex items-center gap-[11px] rounded-xl px-3 py-2.5 text-[14px] no-underline transition-colors ${
                on ? "bg-[#fff4e8] font-bold text-[#c2410c]" : "font-medium text-[#57534e] hover:bg-[#fdf3e8]"
              }`}
            >
              {on && <span className="absolute left-0 top-2 bottom-2 w-[3px] rounded-full bg-[#f97316]" aria-hidden />}
              <Icon className={ICON} />
              {s.label}
            </a>
          );
        })}
      </nav>

      <div className="mx-2 my-4 h-px bg-[#f4ead9]" />

      {/* Secondary */}
      <nav className="flex flex-col gap-[2px]" aria-label="More">
        <Small href="/how-it-works" icon={<HelpIcon className={ICON_SM} />}>How it works</Small>
        <Small href="/about" icon={<InfoIcon className={ICON_SM} />}>About</Small>
        <Small href="/change-cities" icon={<PinIcon className={ICON_SM} />}>Change cities</Small>
        {!confirming ? (
          <button
            type="button"
            onClick={() => setConfirming(true)}
            className="flex w-full cursor-pointer items-center gap-[11px] rounded-xl border-0 bg-transparent px-3 py-[9px] text-left text-[13px] font-medium text-[#b91c1c] hover:bg-red-50"
          >
            <RotateIcon className={ICON_SM} />
            Start over
          </button>
        ) : (
          <div className="mt-1 rounded-xl border border-[#f4ead9] bg-[#fffdfa] p-2.5">
            <div className="text-[12px] font-bold text-stone-900">Erase everything?</div>
            <p className="mt-1 text-[11px] leading-[1.5] text-stone-500">Wipes your program, logs, and health answers.</p>
            <div className="mt-2 flex gap-1.5">
              <button
                onClick={onStartOver}
                className="flex-1 cursor-pointer rounded-lg bg-red-600 px-2 py-1.5 text-[11.5px] font-bold text-white hover:bg-red-700"
              >
                Yes
              </button>
              <button
                onClick={() => setConfirming(false)}
                className="cursor-pointer rounded-lg border border-stone-200 px-2 py-1.5 text-[11.5px] font-semibold text-stone-600 hover:bg-stone-50"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </nav>

      {/* Program meter + privacy */}
      <div className="mt-auto pt-5">
        <div className="rounded-2xl border border-[#f1e6d8] bg-[#fffaf4] p-3.5">
          <div className="flex items-baseline justify-between">
            <span className="font-mono text-[9.5px] uppercase tracking-[.12em] text-[#a8a29e]">{meter.title}</span>
            <span className="text-[15px] font-bold text-[#ea580c]">{meter.pct}%</span>
          </div>
          <div className="mt-2 flex gap-[3px]" aria-hidden>
            {meter.days.map((d, i) => (
              <span
                key={i}
                className="h-2 flex-1 rounded-full"
                style={{
                  background:
                    d === "done" ? "#fb923c" : d === "today" ? "#ea580c" : d === "future" ? "#fdeedd" : d === "skipped" ? "#d6d3d1" : "#e7e5e4",
                  boxShadow: d === "today" ? "0 0 0 2px #fed7aa" : undefined,
                }}
              />
            ))}
          </div>
          <div className="mt-2 text-[11.5px] text-[#78716c]">{meter.foot}</div>
        </div>
        <div className="mt-3 px-1.5 font-mono text-[10px] leading-[1.6] text-[#a8a29e]">
          No accounts · no personal tracking.
          <br />
          Everything stays on your device.
        </div>
      </div>
    </aside>
  );
}

function Small({ href, icon, children }: { href: string; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className="flex items-center gap-[11px] rounded-xl px-3 py-[9px] text-[13px] font-medium text-[#78716c] no-underline transition-colors hover:bg-[#fdf3e8]"
    >
      {icon}
      {children}
    </Link>
  );
}

// --- Inline nav icons (one stroke set) ---
type IP = { className?: string };
const S = (p: IP & { children: React.ReactNode }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className={p.className} aria-hidden>
    {p.children}
  </svg>
);
const SunIcon = (p: IP) => <S {...p}><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M6.3 17.7l-1.4 1.4M19.1 4.9l-1.4 1.4" /></S>;
const PencilIcon = (p: IP) => <S {...p}><path d="M12 20h9" /><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" /></S>;
const FlameIcon = (p: IP) => <S {...p}><path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z" /></S>;
const TrendIcon = (p: IP) => <S {...p}><path d="M22 7 13.5 15.5 8.5 10.5 2 17" /><path d="M16 7h6v6" /></S>;
const CalendarIcon = (p: IP) => <S {...p}><rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" /></S>;
const CloudIcon = (p: IP) => <S {...p}><path d="M17.5 19a4.5 4.5 0 1 0 0-9h-1.8A7 7 0 1 0 4 15.9" /></S>;
const AlertIcon = (p: IP) => <S {...p}><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3" /><path d="M12 9v4M12 17h.01" /></S>;
const HelpIcon = (p: IP) => <S {...p}><circle cx="12" cy="12" r="10" /><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" /><path d="M12 17h.01" /></S>;
const InfoIcon = (p: IP) => <S {...p}><circle cx="12" cy="12" r="10" /><path d="M12 16v-4M12 8h.01" /></S>;
const PinIcon = (p: IP) => <S {...p}><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" /><circle cx="12" cy="10" r="3" /></S>;
const RotateIcon = (p: IP) => <S {...p}><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" /><path d="M3 3v5h5" /></S>;

const NAV_ICONS: Record<NavIcon, (p: IP) => React.ReactElement> = {
  sun: SunIcon,
  flame: FlameIcon,
  cloud: CloudIcon,
  trend: TrendIcon,
  calendar: CalendarIcon,
  alert: AlertIcon,
};

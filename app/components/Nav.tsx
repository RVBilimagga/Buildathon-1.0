import Link from "next/link";
import { ThemeToggle } from "./ThemeToggle";

/** Brand mark: five bars climbing the risk scale. */
function Mark() {
  const c = ["var(--color-safe)", "var(--color-caution)", "var(--color-high)", "var(--color-extreme)", "var(--color-stop)"];
  return (
    <span aria-hidden className="flex h-3.5 items-end gap-[2px]">
      {c.map((bg, i) => (
        <span key={i} className="w-[3px] rounded-[1px]" style={{ background: bg, height: 6 + i * 2 }} />
      ))}
    </span>
  );
}

export function Nav() {
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-background/80 pt-[env(safe-area-inset-top)] backdrop-blur-xl">
      <nav aria-label="Main" className="mx-auto flex h-12 max-w-[1100px] items-center justify-between pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] sm:h-14 sm:px-6">
        <Link href="/" className="press flex items-center gap-2 text-[15px] font-semibold tracking-tight">
          <Mark />
          HeatShift
        </Link>
        <div className="flex items-center gap-2 text-sm text-muted sm:gap-5">
          <Link href="/#how" className="hidden transition-colors hover:text-foreground sm:inline">How it works</Link>
          <Link href="/plan" className="press inline-flex h-9 items-center rounded-lg border border-line2 px-3 text-foreground hover:bg-inverse hover:text-inverse-fg">
            Plan a shift <span aria-hidden className="ml-1">→</span>
          </Link>
          <ThemeToggle />
        </div>
      </nav>
    </header>
  );
}

export function Footer() {
  return (
    <footer className="mt-24 border-t border-line">
      <div className="mx-auto flex max-w-[1100px] flex-col gap-2 px-5 py-8 text-sm text-muted sm:flex-row sm:justify-between">
        <span>HeatShift. Built for Buildathon 1.0, climate and sustainability track.</span>
        <span>Weather data: Open-Meteo. Approximate model, not a medical device.</span>
      </div>
    </footer>
  );
}

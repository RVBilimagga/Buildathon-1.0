import Link from "next/link";
import { ThemeToggle } from "./ThemeToggle";

export function Nav() {
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-background/70 backdrop-blur-xl backdrop-saturate-150">
      <nav aria-label="Main" className="mx-auto flex h-14 max-w-[1100px] items-center justify-between px-5">
        <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight">
          <span aria-hidden className="inline-block h-3 w-3 rounded-full bg-gradient-to-r from-safe via-high to-stop" />
          HeatShift
        </Link>
        <div className="flex items-center gap-3 text-sm text-muted sm:gap-5">
          <Link href="/#how" className="hidden transition-colors hover:text-foreground sm:inline">How it works</Link>
          <Link href="/plan" className="press rounded-lg border border-line2 px-3 py-1.5 text-foreground hover:bg-inverse hover:text-inverse-fg">
            Plan a shift <span aria-hidden>→</span>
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

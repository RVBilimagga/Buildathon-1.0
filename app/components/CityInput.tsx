"use client";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ThinkingOrb } from "thinking-orbs";
import { Input } from "@/components/ui/input";

export interface City { name: string; admin?: string; country?: string; lat: number; lon: number }
const label = (c: City) => [c.name, c.admin, c.country].filter(Boolean).join(", ");

export function CityInput({ value, onPick }: { value: City; onPick: (c: City) => void }) {
  const [q, setQ] = useState(label(value));
  const [opts, setOpts] = useState<City[]>([]);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(false);
  const [active, setActive] = useState(0);
  const dirty = useRef(false);

  useEffect(() => {
    if (!dirty.current) return;
    const term = q.trim();
    if (term.length < 2) return;
    const ac = new AbortController();
    const id = setTimeout(async () => {
      try {
        const r = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(term)}&count=6&language=en`, { signal: ac.signal });
        const j = await r.json();
        setOpts(
          (j.results ?? []).map((x: { name: string; admin1?: string; country?: string; latitude: number; longitude: number }) => ({
            name: x.name, admin: x.admin1, country: x.country, lat: x.latitude, lon: x.longitude,
          })),
        );
        setErr(false); setActive(0); setOpen(true); setBusy(false);
      } catch {
        if (!ac.signal.aborted) { setErr(true); setBusy(false); setOpen(true); }
      }
    }, 300);
    return () => { clearTimeout(id); ac.abort(); };
  }, [q]);

  const pick = (c: City) => {
    dirty.current = false;
    setQ(label(c)); setOpen(false); setOpts([]);
    onPick(c);
  };

  return (
    <div className="relative">
      <Input
        id="city-input"
        role="combobox"
        aria-expanded={open}
        aria-controls="city-list"
        aria-autocomplete="list"
        aria-activedescendant={open && opts[active] ? `city-opt-${active}` : undefined}
        autoComplete="off"
        autoCapitalize="words"
        spellCheck={false}
        enterKeyHint="search"
        placeholder="Search a city"
        value={q}
        onChange={(e) => {
          dirty.current = true;
          const v = e.target.value;
          setQ(v);
          const ok = v.trim().length >= 2;
          setBusy(ok);
          if (!ok) { setOpts([]); setOpen(false); }
        }}
        onFocus={(e) => { e.currentTarget.select(); if (opts.length) setOpen(true); }}
        onBlur={() => setTimeout(() => setOpen(false), 120)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") { e.preventDefault(); if (!open && opts.length) setOpen(true); else setActive((a) => Math.min(a + 1, opts.length - 1)); }
          else if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
          else if (e.key === "Enter" && open && opts[active]) { e.preventDefault(); pick(opts[active]); }
          else if (e.key === "Escape") setOpen(false);
        }}
        className="h-12 bg-surface px-3 pr-10 text-base sm:h-11 sm:text-sm dark:bg-surface"
      />
      <AnimatePresence>
        {busy && (
          <motion.span
            aria-hidden
            className="pointer-events-none absolute right-3 top-1/2 -mt-2.5 flex size-5 items-center justify-center"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.1 } }}
            transition={{ duration: 0.15 }}
          >
            <ThinkingOrb state="searching" size={20} aria-label="Searching cities" />
          </motion.span>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {open && (
          <motion.ul
            id="city-list"
            role="listbox"
            initial={{ opacity: 0, y: -4, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, scale: 0.98, transition: { duration: 0.1 } }}
            transition={{ duration: 0.18 }}
            style={{ transformOrigin: "top", boxShadow: "var(--elev)" }}
            className="absolute inset-x-0 z-20 mt-1.5 max-h-[min(50vh,320px)] overflow-y-auto overscroll-contain rounded-lg border border-line2 bg-card p-1"
          >
            {busy && <li className="flex min-h-10 items-center px-3 text-sm text-muted">Searching…</li>}
            {err && <li className="flex min-h-10 items-center px-3 text-sm text-muted">Search unavailable. Check your connection.</li>}
            {!busy && !err && opts.length === 0 && <li className="flex min-h-10 items-center px-3 text-sm text-muted">No matches</li>}
            {opts.map((c, k) => (
              <li
                key={`${c.lat},${c.lon}`}
                id={`city-opt-${k}`}
                role="option"
                aria-selected={k === active}
                data-testid="city-option"
                onMouseDown={(e) => { e.preventDefault(); pick(c); }}
                onMouseEnter={() => setActive(k)}
                className={`flex min-h-11 cursor-pointer items-center rounded-md px-3 py-2 text-sm leading-snug transition-colors duration-100 ${k === active ? "bg-foreground/[0.08]" : ""}`}
              >
                <span>{c.name}
                <span className="text-muted">{[c.admin, c.country].filter(Boolean).length ? ", " + [c.admin, c.country].filter(Boolean).join(", ") : ""}</span></span>
              </li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
}

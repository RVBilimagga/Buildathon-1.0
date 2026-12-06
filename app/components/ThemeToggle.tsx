"use client";

// Toggles the `dark` / `light` class on <html>; the inline script in layout.tsx applies it before paint.
// Icon visibility is pure CSS (`.light` on <html>), so no state and no hydration mismatch.
export function ThemeToggle() {
  const flip = () => {
    const root = document.documentElement;
    const next = root.classList.contains("light") ? "dark" : "light";
    root.classList.add("theme-anim");
    root.classList.remove("dark", "light");
    root.classList.add(next);
    localStorage.setItem("theme", next);
    setTimeout(() => root.classList.remove("theme-anim"), 300);
  };
  return (
    <button
      type="button"
      onClick={flip}
      data-testid="theme-toggle"
      aria-label="Toggle light and dark mode"
      className="press relative grid size-9 place-items-center rounded-full border border-line text-muted before:absolute before:-inset-1 before:content-[''] hover:border-line2 hover:text-foreground"
    >
      <svg className="theme-icon-sun" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></svg>
      <svg className="theme-icon-moon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" /></svg>
    </button>
  );
}

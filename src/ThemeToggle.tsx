"use client";
import { useEffect, useState } from "react";

export default function ThemeToggle() {
  const [theme, setTheme] = useState<"dark" | "light">("dark");

  const apply = (t: "dark" | "light") => {
    setTheme(t);
    document.documentElement.dataset.theme = t;
    document.documentElement.classList.toggle("dark", t === "dark");
    window.dispatchEvent(new CustomEvent("themechange", { detail: t }));
  };

  useEffect(() => {
    let saved: string | null = null;
    try { saved = localStorage.getItem("theme"); } catch {}
    apply(saved === "light" ? "light" : "dark");
    const sync = (e: Event) => setTheme((e as CustomEvent).detail);
    window.addEventListener("themechange", sync);
    return () => window.removeEventListener("themechange", sync);
  }, []);

  const toggle = () => {
    const next = theme === "dark" ? "light" : "dark";
    apply(next);
    try { localStorage.setItem("theme", next); } catch {}
  };

  return (
    <button type="button" onClick={toggle}
      aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
      style={{ width: 36, height: 36, borderRadius: "50%", border: "1px solid rgba(128,140,160,.45)",
        background: "rgba(128,140,160,.18)", color: "inherit", cursor: "pointer" }}>
      {theme === "dark" ? "☾" : "☀"}
    </button>
  );
}

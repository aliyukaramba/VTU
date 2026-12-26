"use client";

import { useEffect, useState } from "react";
import { Monitor, Moon, Sun, type LucideIcon } from "lucide-react";
import { THEME_KEY, type ThemeMode } from "@/lib/theme/constants";

const OPTIONS: { value: ThemeMode; label: string; icon: LucideIcon }[] = [
  { value: "system", label: "System", icon: Monitor },
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
];

function readMode(): ThemeMode {
  try {
    const saved = window.localStorage.getItem(THEME_KEY);
    return saved === "light" || saved === "dark" ? saved : "system";
  } catch {
    return "system";
  }
}

function applyMode(mode: ThemeMode) {
  const systemDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  const dark = mode === "dark" || (mode === "system" && systemDark);
  if (dark) document.documentElement.setAttribute("data-theme", "dark");
  else document.documentElement.removeAttribute("data-theme");
}

/** Segmented control for System, Light and Dark. The choice is saved in this browser and applied at once. */
export function ThemeToggle({ compact = false }: { compact?: boolean }) {
  const [mode, setMode] = useState<ThemeMode>("system");

  useEffect(() => {
    setMode(readMode());
  }, []);

  function choose(next: ThemeMode) {
    setMode(next);
    try {
      if (next === "system") window.localStorage.removeItem(THEME_KEY);
      else window.localStorage.setItem(THEME_KEY, next);
    } catch {
      // Storage can be blocked. The theme still applies for this visit.
    }
    applyMode(next);
  }

  return (
    <div role="radiogroup" aria-label="Appearance" className="grid grid-cols-3 gap-1 rounded-pill bg-surface-strong p-1">
      {OPTIONS.map(({ value, label, icon: Icon }) => {
        const active = mode === value;
        return (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => choose(value)}
            className={
              active
                ? "tap-scale flex items-center justify-center gap-2 rounded-pill bg-surface px-3 py-2 text-[14px] font-semibold text-ink shadow-card"
                : "tap-scale flex items-center justify-center gap-2 rounded-pill px-3 py-2 text-[14px] font-medium text-ink-muted hover:text-ink"
            }
          >
            <Icon size={16} />
            <span className={compact ? "sr-only" : undefined}>{label}</span>
          </button>
        );
      })}
    </div>
  );
}

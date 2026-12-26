"use client";

import { useEffect, useState } from "react";
import { Monitor, Moon, Sun, type LucideIcon } from "lucide-react";
import { THEME_COOKIE, parseThemeMode, type ThemeMode } from "@/lib/theme/constants";

const OPTIONS: { value: ThemeMode; label: string; icon: LucideIcon }[] = [
  { value: "system", label: "System", icon: Monitor },
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
];

function readMode(): ThemeMode {
  const match = document.cookie.match(new RegExp(`(?:^|; )${THEME_COOKIE}=([^;]*)`));
  return parseThemeMode(match?.[1]);
}

function applyToPage(mode: ThemeMode) {
  if (mode === "system") document.documentElement.removeAttribute("data-theme");
  else document.documentElement.setAttribute("data-theme", mode);
}

/**
 * Segmented control for System, Light and Dark. The choice is stored in a cookie, so the server renders
 * the same theme on the next page load, and it applies at once here.
 */
export function ThemeToggle({ compact = false }: { compact?: boolean }) {
  const [mode, setMode] = useState<ThemeMode>("system");

  useEffect(() => {
    setMode(readMode());
  }, []);

  function choose(next: ThemeMode) {
    setMode(next);
    // One year. "system" is stored too, so the choice survives a reload.
    document.cookie = `${THEME_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`;
    applyToPage(next);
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

import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: { sans: ["var(--font-sans)", "ui-sans-serif", "system-ui", "-apple-system", "sans-serif"] },
      boxShadow: { card: "var(--shadow-card)", float: "var(--shadow-float)" },
      colors: {
        bg: "var(--bg)",
        "bg-elevated": "var(--bg-elevated)",
        surface: "var(--surface)",
        "surface-strong": "var(--surface-strong)",
        border: "var(--border)",
        "border-strong": "var(--border-strong)",
        ink: "var(--text)",
        "ink-muted": "var(--text-muted)",
        "ink-faint": "var(--text-faint)",
        accent: "var(--accent)",
        "accent-soft": "var(--accent-soft)",
        warn: "var(--warn)",
        "warn-soft": "var(--warn-soft)",
        tint: {
          blue: "var(--tint-blue)", violet: "var(--tint-violet)", mint: "var(--tint-mint)",
          amber: "var(--tint-amber)", rose: "var(--tint-rose)", sky: "var(--tint-sky)",
        },
        emerald: "var(--emerald)",
        "emerald-soft": "var(--emerald-soft)",
        danger: "var(--danger)",
        "danger-soft": "var(--danger-soft)",
      },
      borderRadius: {
        card: "var(--radius-card)",
        tile: "var(--radius-tile)",
        pill: "var(--radius-pill)",
      },
    },
  },
  plugins: [],
};

export default config;

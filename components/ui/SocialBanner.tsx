"use client";

import { useEffect, useState } from "react";
import { ArrowUpRight, Megaphone, X } from "lucide-react";
import { safeFetch } from "@/lib/errors/client";

type Key = "instagram" | "whatsapp" | "facebook" | "x";
type Links = Partial<Record<Key, string | null>>;

const AUTO_ADVANCE_MS = 5000;
const PLATFORMS: { key: Key; label: string; color: string }[] = [
  { key: "instagram", label: "Instagram", color: "#E1306C" },
  { key: "whatsapp", label: "WhatsApp", color: "#25D366" },
  { key: "facebook", label: "Facebook", color: "#1877F2" },
  { key: "x", label: "X", color: "#111111" },
];

/** "Follow us" banner: one platform at a time, switching every 5 seconds. Each has its own hide button. */
export function SocialBanner() {
  const [links, setLinks] = useState<Links>({});
  const [dismissed, setDismissed] = useState<Set<Key>>(() => new Set());
  const [offset, setOffset] = useState(0);

  useEffect(() => {
    safeFetch("/api/social-links")
      .then(async (r) => {
        if (!r.ok) return;
        const body = await r.json();
        setLinks(body.data ?? {});
      })
      .catch(() => setLinks({}));
  }, []);

  const visible = PLATFORMS.filter((p) => !!links[p.key] && !dismissed.has(p.key));
  const current = visible.length > 0 ? visible[offset % visible.length] : undefined;

  useEffect(() => {
    if (visible.length < 2) return;
    const timer = setInterval(() => setOffset((o) => o + 1), AUTO_ADVANCE_MS);
    return () => clearInterval(timer);
  }, [visible.length]);

  if (!current) return null;
  const url = links[current.key] ?? "";

  const active = visible.indexOf(current);

  return (
    <div className="flex flex-col gap-2">
    <div
      key={current.key}
      className="glass-card relative flex h-[72px] items-center gap-3 overflow-hidden px-3"
      style={{ borderColor: `${current.color}40` }}
    >
      <div aria-hidden="true" className="pointer-events-none absolute inset-0" style={{ backgroundColor: `${current.color}14` }} />
      <span className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full" style={{ backgroundColor: `${current.color}26`, color: current.color }}>
        <Megaphone size={20} />
      </span>
      <p className="relative min-w-0 flex-1 text-[13px] font-semibold leading-snug text-ink">Follow SC Data on {current.label} for updates and offers.</p>
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`Follow us on ${current.label}`}
        className="tap-scale relative flex shrink-0 items-center gap-1 rounded-pill px-3.5 py-1.5 text-[13px] font-bold text-white"
        style={{ backgroundColor: current.color }}
      >
        Follow
        <ArrowUpRight size={14} />
      </a>
      <button
        type="button"
        aria-label={`Hide follow us on ${current.label}`}
        onClick={() => setDismissed((prev) => new Set(prev).add(current.key))}
        className="tap-scale relative flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-surface-strong text-ink-muted"
      >
        <X size={14} />
      </button>
    </div>
      {visible.length > 1 ? (
        <div className="flex justify-center gap-1.5" aria-hidden="true">
          {visible.map((p, i) => (
            <span
              key={p.key}
              className={
                i === active
                  ? "h-1.5 w-[18px] rounded-full bg-accent transition-all duration-300"
                  : "h-1.5 w-1.5 rounded-full bg-accent/35 transition-all duration-300"
              }
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}

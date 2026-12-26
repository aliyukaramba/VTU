"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, ChevronLeft, ChevronRight, ShieldCheck, Sparkles, X } from "lucide-react";
import { safeFetch } from "@/lib/errors/client";

type Promo = {
  id: string;
  title: string;
  body: string;
  imageUrl: string | null;
  actionType: "SCREEN" | "URL";
  actionTarget: string;
  createdAt: string;
};

type Slide = { key: string; kind: "verify" } | { key: string; kind: "promo"; promo: Promo };

const isNew = (iso: string) => Date.now() - new Date(iso).getTime() < 7 * 24 * 60 * 60 * 1000;

const CARD =
  "relative flex w-[88%] shrink-0 snap-center flex-col justify-between gap-3 overflow-hidden rounded-card p-5 text-left shadow-float sm:w-[60%] lg:w-full lg:min-h-[150px]";
const NAVY = { backgroundImage: "linear-gradient(150deg, #1d5ca3 0%, #123f78 65%)" };

/**
 * Home slider: the verify-email prompt (when the email isn't verified) followed by the admin promotions,
 * with pill dots. Matches the mobile home screen. The verify card has an X that hides it for this visit.
 */
export function PromoSlider({ showVerify = false }: { showVerify?: boolean }) {
  const [promos, setPromos] = useState<Promo[]>([]);
  const [dismissed, setDismissed] = useState<Set<string>>(() => new Set());
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const indexRef = useRef(0);

  useEffect(() => {
    safeFetch("/api/promotions")
      .then(async (r) => {
        if (!r.ok) return;
        const body = await r.json();
        setPromos(body.data ?? []);
      })
      .catch(() => setPromos([]));
  }, []);

  const slides: Slide[] = [];
  if (showVerify) slides.push({ key: "verify", kind: "verify" });
  for (const promo of promos) slides.push({ key: `promo-${promo.id}`, kind: "promo", promo });
  const items = slides.filter((s) => !dismissed.has(s.key));

  const count = items.length;

  // Width of one slide plus the 12px gap between slides (gap-3).
  function step() {
    const first = listRef.current?.children[0] as HTMLElement | undefined;
    return first ? first.offsetWidth + 12 : 0;
  }

  function goTo(i: number) {
    const el = listRef.current;
    if (!el || count === 0) return;
    const next = ((i % count) + count) % count;
    indexRef.current = next;
    setIndex(next);
    el.scrollTo({ left: next * step(), behavior: "smooth" });
  }

  function onScroll() {
    const el = listRef.current;
    const s = step();
    if (!el || s === 0) return;
    const next = Math.round(el.scrollLeft / s);
    indexRef.current = next;
    setIndex(next);
  }

  // Auto-advance every 5s, like the follow banner. Pauses on hover.
  useEffect(() => {
    if (paused || count < 2) return;
    const timer = setInterval(() => goTo(indexRef.current + 1), 5000);
    return () => clearInterval(timer);
    // Re-arm when pause state or slide count changes. goTo only uses refs and the stable list element.
  }, [paused, count]);

  if (items.length === 0) return null;
  const active = Math.min(index, items.length - 1);

  return (
    <section
      className="flex flex-col gap-2"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div
        ref={listRef}
        onScroll={onScroll}
        className="-mx-5 flex snap-x snap-mandatory gap-3 overflow-x-auto px-5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden lg:mx-0 lg:px-0"
      >
        {items.map((s) => {
          if (s.kind === "verify") {
            return (
              <div key={s.key} className={CARD} style={NAVY}>
                <div className="flex items-center gap-2">
                  <ShieldCheck size={16} className="text-white/80" />
                  <span className="text-[12px] font-semibold uppercase tracking-wider text-white/80">Account</span>
                  <button
                    type="button"
                    aria-label="Hide verify your email"
                    onClick={() => setDismissed((prev) => new Set(prev).add(s.key))}
                    className="tap-scale ml-auto flex h-7 w-7 items-center justify-center rounded-full bg-black/30 text-white"
                  >
                    <X size={14} />
                  </button>
                </div>
                <div className="flex flex-col gap-1">
                  <p className="font-display text-[20px] font-extrabold leading-tight text-white">Verify your email</p>
                  <p className="line-clamp-2 text-[13px] text-white/85">It takes a minute and keeps your account secure.</p>
                </div>
                <Link
                  href="/profile?verify=1#verify"
                  className="inline-flex items-center gap-1 self-start rounded-pill bg-white px-3.5 py-1.5 text-[13px] font-bold text-accent"
                >
                  Verify now <ArrowUpRight size={14} />
                </Link>
              </div>
            );
          }

          const p = s.promo;
          const cta = (
            <span className="inline-flex items-center gap-1 self-start rounded-pill bg-white px-3.5 py-1.5 text-[13px] font-bold text-accent">
              Open <ArrowUpRight size={14} />
            </span>
          );
          const body = (
            <>
              <div className="flex items-center gap-2">
                {isNew(p.createdAt) ? (
                  <span className="rounded-pill bg-[#FBBF24] px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-[#1F2937]">New</span>
                ) : null}
                <Sparkles size={14} className="text-white/70" />
              </div>
              <div className="flex flex-col gap-1">
                <p className="font-display text-[20px] font-extrabold leading-tight text-white">{p.title}</p>
                {p.body ? <p className="line-clamp-2 text-[13px] text-white/85">{p.body}</p> : null}
              </div>
              {cta}
            </>
          );
          const style = p.imageUrl
            ? { backgroundImage: `linear-gradient(150deg, rgba(18,63,120,0.35), rgba(18,63,120,0.9)), url(${p.imageUrl})`, backgroundSize: "cover", backgroundPosition: "center" }
            : NAVY;
          return p.actionType === "URL" ? (
            <a key={s.key} href={p.actionTarget} target="_blank" rel="noopener noreferrer" className={CARD} style={style}>
              {body}
            </a>
          ) : (
            <Link key={s.key} href={p.actionTarget} className={CARD} style={style}>
              {body}
            </Link>
          );
        })}
      </div>

      {items.length > 1 ? (
        <div className="flex items-center justify-center gap-3">
          <button
            type="button"
            aria-label="Previous promotion"
            onClick={() => goTo(active - 1)}
            className="tap-scale hidden h-8 w-8 items-center justify-center rounded-full bg-surface text-ink-muted shadow-card hover:text-ink lg:flex"
          >
            <ChevronLeft size={16} />
          </button>
          <div className="flex items-center gap-1.5">
            {items.map((s, i) => (
              <button
                key={s.key}
                type="button"
                aria-label={`Show slide ${i + 1}`}
                aria-current={i === active}
                onClick={() => goTo(i)}
                className="flex h-4 items-center"
              >
                <span
                  className={
                    i === active
                      ? "block h-1.5 w-[18px] rounded-full bg-accent transition-all duration-300"
                      : "block h-1.5 w-1.5 rounded-full bg-accent/35 transition-all duration-300"
                  }
                />
              </button>
            ))}
          </div>
          <button
            type="button"
            aria-label="Next promotion"
            onClick={() => goTo(active + 1)}
            className="tap-scale hidden h-8 w-8 items-center justify-center rounded-full bg-surface text-ink-muted shadow-card hover:text-ink lg:flex"
          >
            <ChevronRight size={16} />
          </button>
        </div>
      ) : null}
    </section>
  );
}

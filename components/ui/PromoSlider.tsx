"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Sparkles } from "lucide-react";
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

const isNew = (iso: string) => Date.now() - new Date(iso).getTime() < 7 * 24 * 60 * 60 * 1000;

/** Promotions slider with pill dots, matching the mobile home screen. */
export function PromoSlider() {
  const [items, setItems] = useState<Promo[]>([]);
  const [index, setIndex] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    safeFetch("/api/promotions")
      .then(async (r) => {
        if (!r.ok) return;
        const body = await r.json();
        setItems(body.data ?? []);
      })
      .catch(() => setItems([]));
  }, []);

  function onScroll() {
    const el = listRef.current;
    if (!el || el.clientWidth === 0) return;
    setIndex(Math.round(el.scrollLeft / el.clientWidth));
  }

  if (items.length === 0) return null;
  const active = Math.min(index, items.length - 1);

  return (
    <section className="flex flex-col gap-2">
      <div
        ref={listRef}
        onScroll={onScroll}
        className="-mx-5 flex snap-x snap-mandatory gap-3 overflow-x-auto px-5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {items.map((p) => {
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
          const cardClass = "relative flex w-[88%] shrink-0 snap-start flex-col justify-between gap-3 overflow-hidden rounded-card p-5 text-left shadow-float sm:w-[60%]";
          const style = p.imageUrl
            ? { backgroundImage: `linear-gradient(150deg, rgba(18,63,120,0.35), rgba(18,63,120,0.9)), url(${p.imageUrl})`, backgroundSize: "cover", backgroundPosition: "center" }
            : { backgroundImage: "linear-gradient(150deg, #1d5ca3 0%, #123f78 65%)" };
          return p.actionType === "URL" ? (
            <a key={p.id} href={p.actionTarget} target="_blank" rel="noopener noreferrer" className={cardClass} style={style}>
              {body}
            </a>
          ) : (
            <Link key={p.id} href={p.actionTarget} className={cardClass} style={style}>
              {body}
            </Link>
          );
        })}
      </div>

      {items.length > 1 ? (
        <div className="flex justify-center gap-1.5" aria-hidden="true">
          {items.map((p, i) => (
            <span
              key={p.id}
              className={
                i === active
                  ? "h-1.5 w-[18px] rounded-full bg-accent transition-all duration-300"
                  : "h-1.5 w-1.5 rounded-full bg-accent/35 transition-all duration-300"
              }
            />
          ))}
        </div>
      ) : null}
    </section>
  );
}

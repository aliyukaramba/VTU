"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Bell } from "lucide-react";

const POLL_MS = 30_000;

/**
 * Top-bar bell with a live unread badge. `initial` comes from the server render; after that the
 * count refreshes every 30s while the tab is visible, and immediately when the tab regains focus.
 * If a refresh fails the last known count stays on screen.
 */
export function NotificationBell({ initial }: { initial: number }) {
  const [unread, setUnread] = useState(initial);

  // Server re-render (e.g. after "Mark all read" → router.refresh()) hands us a fresh count.
  useEffect(() => setUnread(initial), [initial]);

  useEffect(() => {
    let stopped = false;

    async function refresh() {
      if (document.visibilityState !== "visible") return;
      try {
        const res = await fetch("/api/notifications/unread-count", { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as { unread?: number };
        if (!stopped && typeof data.unread === "number") setUnread(data.unread);
      } catch {
        /* keep the last known count */
      }
    }

    const timer = setInterval(refresh, POLL_MS);
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      stopped = true;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, []);

  return (
    <Link
      href="/notifications"
      aria-label={unread > 0 ? `Notifications (${unread} unread)` : "Notifications"}
      className="tap-scale relative flex h-10 w-10 items-center justify-center rounded-full bg-surface text-ink shadow-sm"
    >
      <Bell size={20} strokeWidth={1.9} />
      {unread > 0 && (
        <span className="absolute right-0.5 top-0.5 flex h-[17px] min-w-[17px] items-center justify-center rounded-full bg-accent px-1 text-[10px] font-bold leading-none text-white">
          {unread > 9 ? "9+" : unread}
        </span>
      )}
    </Link>
  );
}

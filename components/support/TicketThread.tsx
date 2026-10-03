"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { clsx } from "clsx";
import { GlassCard } from "@/components/ui/GlassCard";
import { Button } from "@/components/ui/Button";
import { safeFetch, friendlyError } from "@/lib/errors/client";

interface Message {
  id: string;
  authorType: string;
  body: string;
  createdAt: string;
}

/** Shared by the customer thread (/support/[id]) and the admin thread (/admin/support/[id]) — only apiBase and currentUserType differ. */
export function TicketThread({
  apiBase,
  initialMessages,
  currentUserType,
  disabled,
}: {
  apiBase: string;
  initialMessages: Message[];
  currentUserType: "CUSTOMER" | "ADMIN";
  disabled?: boolean;
}) {
  const router = useRouter();
  const [messages, setMessages] = useState(initialMessages);
  const [reply, setReply] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSend() {
    if (!reply.trim()) return;
    setLoading(true);
    setError(null);

    const res = await safeFetch(`${apiBase}/messages`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ body: reply }),
    });
    const data = await res.json();
    setLoading(false);

    if (!res.ok) {
      setError(friendlyError(res.status, data, "Couldn't send this message"));
      return;
    }
    setMessages((prev) => [...prev, data]);
    setReply("");
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-3">
      {messages.map((m) => {
        const isMine = m.authorType === currentUserType;
        return (
          <div
            key={m.id}
            className={clsx(
              "glass-card max-w-[85%] px-4 py-3 text-[14px]",
              isMine ? "self-end border-accent/30" : "self-start"
            )}
          >
            <p>{m.body}</p>
            <p className="mt-1 text-[11px] text-ink-faint">
              {m.authorType === "ADMIN" ? "Support" : "You"} ·{" "}
              {new Date(m.createdAt).toLocaleString("en-NG", { dateStyle: "short", timeStyle: "short" })}
            </p>
          </div>
        );
      })}
      {messages.length === 0 && <p className="text-center text-[13px] text-ink-muted">No messages yet.</p>}

      {!disabled && (
        <GlassCard className="mt-2 flex flex-col gap-3">
          <textarea
            value={reply}
            onChange={(e) => setReply(e.target.value)}
            placeholder="Write a reply…"
            rows={3}
            className="resize-none bg-transparent text-[14px] text-ink outline-none placeholder:text-ink-faint"
          />
          {error && <p className="text-[13px] text-danger">{error}</p>}
          <Button onClick={handleSend} disabled={loading || !reply.trim()}>
            {loading ? "Sending…" : "Send reply"}
          </Button>
        </GlassCard>
      )}
    </div>
  );
}

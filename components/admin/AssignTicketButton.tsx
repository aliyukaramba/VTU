"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { UserCheck, UserMinus } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { friendlyError, safeFetch } from "@/lib/errors/client";
import { ErrorText } from "./ui";

export function AssignTicketButton({ ticketId, assignedToMe, assigned }: { ticketId: string; assignedToMe: boolean; assigned: boolean }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function send(assign: "me" | "none") {
    setLoading(true);
    setError(null);
    const res = await safeFetch(`/api/admin/support/${ticketId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ assign }),
    });
    const data = await res.json();
    setLoading(false);
    if (!res.ok) {
      setError(friendlyError(res.status, data, "We couldn't change who this ticket is assigned to"));
      return;
    }
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-2">
      {assignedToMe ? (
        <Button variant="secondary" fullWidth className="!py-2.5 !text-[14px]" onClick={() => send("none")} disabled={loading}>
          <UserMinus size={15} />
          {loading ? "Updating…" : "Unassign me"}
        </Button>
      ) : (
        <Button variant="primary" fullWidth className="!py-2.5 !text-[14px]" onClick={() => send("me")} disabled={loading}>
          <UserCheck size={15} />
          {loading ? "Updating…" : assigned ? "Take over this ticket" : "Assign to me"}
        </Button>
      )}
      {error && <ErrorText>{error}</ErrorText>}
    </div>
  );
}

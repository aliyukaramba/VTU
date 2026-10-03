"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { SelectField } from "./ui";
import { safeFetch } from "@/lib/errors/client";

const STATUSES = [
  ["OPEN", "Open"],
  ["IN_PROGRESS", "In progress"],
  ["AWAITING_CUSTOMER", "Awaiting customer"],
  ["RESOLVED", "Resolved"],
  ["CLOSED", "Closed"],
] as const;

export function TicketStatusSelect({ ticketId, status }: { ticketId: string; status: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function handleChange(next: string) {
    setLoading(true);
    await safeFetch(`/api/admin/support/${ticketId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: next }),
    });
    router.refresh();
    setLoading(false);
  }

  return (
    <SelectField
      aria-label="Ticket status"
      value={status}
      disabled={loading}
      onChange={(e) => handleChange(e.target.value)}
      className="!w-auto !rounded-pill !py-2 !text-[13px] font-medium"
    >
      {STATUSES.map(([value, label]) => (
        <option key={value} value={value}>
          {label}
        </option>
      ))}
    </SelectField>
  );
}

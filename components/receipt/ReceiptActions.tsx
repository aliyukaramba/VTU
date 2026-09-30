"use client";

import { Button } from "@/components/ui/Button";

export function ReceiptActions({ summary }: { summary: string }) {
  async function handleShare() {
    if (navigator.share) {
      try {
        await navigator.share({ title: "Receipt", text: summary });
      } catch {
        // user cancelled the share sheet — nothing to do
      }
    } else {
      await navigator.clipboard.writeText(summary);
    }
  }

  return (
    <div className="flex gap-3">
      <Button variant="secondary" fullWidth onClick={handleShare}>
        Share
      </Button>
      <Button variant="secondary" fullWidth onClick={() => window.print()}>
        Download
      </Button>
    </div>
  );
}

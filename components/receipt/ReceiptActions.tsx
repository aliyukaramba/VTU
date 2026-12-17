"use client";

import { Button } from "@/components/ui/Button";

export type ReceiptRow = { label: string; value: string };

type Props = {
  /** Plain-text version, used only if an image cannot be made. */
  summary: string;
  title: string;
  amount: string;
  amountCaption: string;
  statusLabel: string;
  status: string;
  rows: ReceiptRow[];
  fileName: string;
};

const W = 720;
const PAD = 40;
const SCALE = 2;
const NAVY = "#0B2E59";
const MUTED = "#6B7785";
const LINE = "#E3E8EE";
const FONT = "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Breaks text into lines by character so long IDs wrap instead of running off the card.
function wrap(ctx: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const ch of text) {
    const next = line + ch;
    if (line && ctx.measureText(next).width > maxW) {
      lines.push(line);
      line = ch;
    } else {
      line = next;
    }
  }
  if (line || lines.length === 0) lines.push(line);
  return lines;
}

async function renderReceiptPng(p: Props): Promise<Blob | null> {
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const valueFont = `500 28px ${FONT}`;
  const labelFont = `400 26px ${FONT}`;
  const lineH = 38;
  const rowPad = 22;
  const innerPad = 32;
  const valueMaxW = (W - PAD * 2 - innerPad * 2) * 0.6;

  ctx.font = valueFont;
  const laid = p.rows.map((r) => ({ label: r.label, lines: wrap(ctx, r.value, valueMaxW) }));
  const rowsH = laid.reduce((sum, r) => sum + Math.max(lineH, r.lines.length * lineH) + rowPad * 2, 0);

  const headerH = 250;
  const footerH = 90;
  const H = PAD + 70 + headerH + 30 + rowsH + footerH;

  canvas.width = W * SCALE;
  canvas.height = H * SCALE;
  ctx.scale(SCALE, SCALE);

  // page background
  ctx.fillStyle = "#E3E7EC";
  ctx.fillRect(0, 0, W, H);

  // brand
  ctx.fillStyle = NAVY;
  ctx.font = `700 40px ${FONT}`;
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillText("SC Flow", PAD, PAD + 44);
  ctx.font = `400 22px ${FONT}`;
  ctx.fillStyle = MUTED;
  ctx.fillText("by SentinelCore", PAD, PAD + 72);

  // amount card
  const cardY = PAD + 110;
  ctx.fillStyle = "#FFFFFF";
  roundRect(ctx, PAD, cardY, W - PAD * 2, headerH, 32);
  ctx.fill();

  ctx.textAlign = "center";
  ctx.fillStyle = MUTED;
  ctx.font = `400 26px ${FONT}`;
  ctx.fillText(p.amountCaption, W / 2, cardY + 56);

  ctx.fillStyle = NAVY;
  ctx.font = `600 64px ${FONT}`;
  ctx.fillText(p.amount, W / 2, cardY + 135);

  const good = p.status === "SUCCESS";
  const failed = p.status === "FAILED";
  const badgeBg = good ? "#E3F6EC" : failed ? "#FDE8E8" : "#EEF1F5";
  const badgeFg = good ? "#15803D" : failed ? "#B91C1C" : MUTED;
  ctx.font = `600 24px ${FONT}`;
  const badgeW = ctx.measureText(p.statusLabel).width + 48;
  const badgeX = W / 2 - badgeW / 2;
  const badgeY = cardY + 170;
  ctx.fillStyle = badgeBg;
  roundRect(ctx, badgeX, badgeY, badgeW, 48, 24);
  ctx.fill();
  ctx.fillStyle = badgeFg;
  ctx.fillText(p.statusLabel, W / 2, badgeY + 33);

  // details card
  const detailsY = cardY + headerH + 30;
  ctx.fillStyle = "#FFFFFF";
  roundRect(ctx, PAD, detailsY, W - PAD * 2, rowsH + 16, 32);
  ctx.fill();

  let y = detailsY + 8;
  laid.forEach((r, i) => {
    const rowH = Math.max(lineH, r.lines.length * lineH) + rowPad * 2;
    const baseY = y + rowPad + 26;

    ctx.textAlign = "left";
    ctx.fillStyle = MUTED;
    ctx.font = labelFont;
    ctx.fillText(r.label, PAD + innerPad, baseY);

    ctx.textAlign = "right";
    ctx.fillStyle = NAVY;
    ctx.font = valueFont;
    r.lines.forEach((line, li) => {
      ctx.fillText(line, W - PAD - innerPad, baseY + li * lineH);
    });

    if (i < laid.length - 1) {
      ctx.fillStyle = LINE;
      ctx.fillRect(PAD + innerPad, y + rowH, W - (PAD + innerPad) * 2, 2);
    }
    y += rowH;
  });

  ctx.textAlign = "center";
  ctx.fillStyle = MUTED;
  ctx.font = `400 22px ${FONT}`;
  ctx.fillText("Thank you for using SC Flow", W / 2, H - 40);

  return new Promise((resolve) => canvas.toBlob((b) => resolve(b), "image/png"));
}

export function ReceiptActions(props: Props) {
  async function handleShare() {
    let blob: Blob | null = null;
    try {
      blob = await renderReceiptPng(props);
    } catch {
      blob = null;
    }

    if (blob) {
      const file = new File([blob], props.fileName, { type: "image/png" });
      if (navigator.canShare?.({ files: [file] })) {
        try {
          await navigator.share({ title: "Receipt", files: [file] });
        } catch {
          // user cancelled the share sheet — nothing to do
        }
        return;
      }
      // Browser cannot share files: save the image instead.
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = props.fileName;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      return;
    }

    // Fallback: plain text.
    try {
      if (navigator.share) {
        await navigator.share({ title: "Receipt", text: props.summary });
      } else {
        await navigator.clipboard.writeText(props.summary);
      }
    } catch {
      // user cancelled or clipboard blocked — nothing to do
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

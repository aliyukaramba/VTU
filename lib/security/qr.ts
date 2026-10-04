import QRCode from "qrcode";

/**
 * A QR code as a PNG data URL, drawn on our own server. The two-factor secret
 * inside it never goes to a third-party "QR service", and the browser can show
 * it with a plain <img>, with no HTML injection involved.
 * Black on white with a quiet zone and medium error correction: the
 * combination scanners read most reliably, even off a dim laptop screen.
 */
export async function qrPngDataUrl(text: string): Promise<string> {
  return QRCode.toDataURL(text, {
    errorCorrectionLevel: "M",
    margin: 2,
    width: 240,
    color: { dark: "#000000", light: "#FFFFFF" },
  });
}

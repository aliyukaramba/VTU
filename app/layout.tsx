import type { Metadata, Viewport } from "next";
import "./globals.css";


export const metadata: Metadata = {
  title: "Data, airtime & bills, sorted",
  description: "Buy data, airtime, electricity and cable — and send airtime or data to everyone at once with Giveaway.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#0b0c1d",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="font-display">
      <body className="font-body">{children}</body>
    </html>
  );
}

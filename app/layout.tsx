import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const sans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Data, airtime & bills, sorted",
  description: "Buy data, airtime, electricity and cable — and send airtime or data to everyone at once with Send to many.",
  applicationName: "SC Data",
  appleWebApp: { capable: true, title: "SC Data", statusBarStyle: "default" },
  // Explicit PNG icons. Browsers show these in the tab; an SVG favicon can shrink to nothing or be unsupported (Safari).
  icons: {
    icon: [
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    shortcut: "/icon-192.png",
    apple: "/apple-touch-icon.png",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#f2f4f8",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} font-sans`}>
      <body className="font-sans">{children}</body>
    </html>
  );
}

import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { THEME_COOKIE, parseThemeMode } from "@/lib/theme/constants";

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
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f2f4f8" },
    { media: "(prefers-color-scheme: dark)", color: "#0b1220" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  // "system" leaves data-theme off, so the CSS media query decides. "light" and "dark" are set explicitly.
  const mode = parseThemeMode(cookies().get(THEME_COOKIE)?.value);
  return (
    <html lang="en" className={`${sans.variable} font-sans`} data-theme={mode === "system" ? undefined : mode}>
      <body className="font-sans">{children}</body>
    </html>
  );
}

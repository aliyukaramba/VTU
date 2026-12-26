import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { THEME_INIT_SCRIPT } from "@/lib/theme/constants";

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
  // The Content-Security-Policy blocks inline scripts without this request's nonce (see middleware.ts).
  const nonce = headers().get("x-nonce") ?? undefined;
  return (
    <html lang="en" className={`${sans.variable} font-sans`}>
      <head>
        <script nonce={nonce} dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="font-sans">{children}</body>
    </html>
  );
}

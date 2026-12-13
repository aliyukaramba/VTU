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
  description: "Buy data, airtime, electricity and cable — and send airtime or data to everyone at once with Giveaway.",
  applicationName: "SC Data",
  appleWebApp: { capable: true, title: "SC Data", statusBarStyle: "default" },
  icons: { apple: "/apple-touch-icon.png" },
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

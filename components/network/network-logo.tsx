const LOGO_FILES: Record<"MTN" | "GLO" | "AIRTEL" | "9MOBILE", { file: string; alt: string }> = {
  MTN: { file: "mtn.jpg", alt: "MTN" },
  GLO: { file: "glo.png", alt: "Glo" },
  AIRTEL: { file: "airtel.png", alt: "Airtel" },
  "9MOBILE": { file: "9mobile.png", alt: "9mobile" },
};

/** The network's real logo, shown inside a circular badge. Files live in public/brand/networks. */
export function NetworkLogo({ network, className }: { network: keyof typeof LOGO_FILES; className?: string }) {
  const logo = LOGO_FILES[network];
  return (
    <img
      src={`/brand/networks/${logo.file}`}
      alt={logo.alt}
      className={className ?? "h-full w-full object-cover"}
      loading="lazy"
    />
  );
}

import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Data, airtime & bills",
    short_name: "Bills",
    description: "Buy data, airtime, electricity and cable — and send to everyone at once with Giveaway.",
    start_url: "/dashboard",
    display: "standalone",
    background_color: "#0b0c1d",
    theme_color: "#0b0c1d",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
    ],
  };
}

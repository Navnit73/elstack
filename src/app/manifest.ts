import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Quoteasily",
    short_name: "Quoteasily",
    description: "Electrical quoting and estimating software for electricians",
    start_url: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#10243d",
    icons: [
      { src: "/icon.png", sizes: "512x512", type: "image/png" },
      { src: "/logo.png", sizes: "512x512", type: "image/png" },
    ],
  };
}

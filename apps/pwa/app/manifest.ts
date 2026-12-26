import type { MetadataRoute } from "next";

/** The id, scope and start address identify apps that are already installed. Changing one of them creates a second app. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/app/",
    name: "ImajiLearn",
    short_name: "ImajiLearn",
    lang: "id",
    start_url: "/app/beranda",
    scope: "/app/",
    display: "standalone",
    background_color: "#fdfaf3",
    theme_color: "#fdfaf3",
    icons: [
      { src: "/app/icons/imajilearn-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/app/icons/imajilearn-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/app/icons/imajilearn-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}

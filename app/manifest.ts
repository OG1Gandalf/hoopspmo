import type { MetadataRoute } from "next";

/** Makes Hoops installable from Chrome ("Install Hoops" in the address bar / ⋮ menu). */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/home",
    name: "Hoops",
    short_name: "Hoops",
    description: "Project management for a small digital marketing agency.",
    start_url: "/home",
    scope: "/",
    display: "standalone",
    orientation: "any",
    background_color: "#E9ECF0",
    theme_color: "#E9ECF0",
    categories: ["productivity", "business"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "My Day", url: "/home", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Board", url: "/board", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Calendar", url: "/calendar", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
    ],
  };
}

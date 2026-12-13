import type { MetadataRoute } from "next";
import { PALETTE } from "@shada/ui";
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Shada Maker Studio",
    short_name: "Shada",
    start_url: "/admin?orders=1",
    scope: "/admin",
    display: "standalone",
    theme_color: PALETTE.ink,
    background_color: PALETTE.canvas,
    icons: [192, 512].map((size) => ({
      src: "/admin/icon/" + size,
      sizes: size + "x" + size,
      type: "image/png",
    })),
  };
}

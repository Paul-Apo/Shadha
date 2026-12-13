import { readdir } from "node:fs/promises";
import { build } from "esbuild";

// Bundle after Turbopack emits its hashed chunks, including inline product art.
const dist = process.env.NEXT_DIST_DIR ?? ".next";
const staticFiles = await readdir(dist + "/static", { recursive: true });
const entries = [
  ...staticFiles
    .filter((f) => /\.(js|css|woff2?|svg|png|webp)$/.test(f))
    .map((f) => ({ url: "/_next/static/" + f, revision: null })),
];
await build({
  entryPoints: ["src/offline/worker.js"],
  outfile: dist === ".next-e2e" ? "public/sw-e2e.js" : "public/sw.js",
  bundle: true,
  minify: true,
  define: { "self.__SW_MANIFEST": JSON.stringify(entries) },
});

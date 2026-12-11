// Writes assets/camel-layered.svg from the React artwork (run after building).
import { writeFileSync } from "node:fs";
import { renderCamelSvg } from "../dist/svg-export.js";

const out = new URL("../assets/camel-layered.svg", import.meta.url);
writeFileSync(out, renderCamelSvg());
console.log(`Wrote ${out.pathname}`);

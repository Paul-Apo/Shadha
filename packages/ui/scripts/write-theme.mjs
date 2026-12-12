// Writes theme.css from the built tokens. Run with `pnpm --filter @shada/ui gen:css`.
import { writeFileSync } from "node:fs";
import { themeCss } from "../dist/theme-css.js";

writeFileSync(new URL("../theme.css", import.meta.url), themeCss());
console.log("theme.css written");

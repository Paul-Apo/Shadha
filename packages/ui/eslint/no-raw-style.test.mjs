import { RuleTester } from "eslint";
import { afterAll, describe, it } from "vitest";
import rule from "./no-raw-style.mjs";

RuleTester.describe = describe;
RuleTester.it = it;
RuleTester.afterAll = afterAll;

const tester = new RuleTester({
  languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } },
});

tester.run("no-raw-style", rule, {
  valid: [
    'const a = <p className="type-body text-ink" />;',
    'const a = <p className="type-label text-bronze-ink text-center hover:text-bronze" />;',
    'const a = <div className="w-[390px] p-3 bg-surface border-line hairline" />;',
    'const a = <div style={{ color: "var(--ui-ink)" }} />;',
    'const label = "Order No. 0412";',
    'const a = <path stroke="currentColor" />;',
  ],
  invalid: [
    { code: 'const a = <p className="text-[28px]" />;', errors: 1 },
    { code: 'const a = <p className="text-xl" />;', errors: 1 },
    { code: 'const a = <p className="font-bold" />;', errors: 1 },
    { code: 'const a = <p className="leading-tight" />;', errors: 1 },
    { code: 'const a = <p className="bg-[#E9DFC9]" />;', errors: 1 },
    { code: 'const a = <path fill="#D4AF37" />;', errors: 1 },
    { code: "const a = <p style={{ fontSize: 28 }} />;", errors: 1 },
    { code: 'const a = <p style={{ color: "rgb(0 0 0)" }} />;', errors: 1 },
    { code: 'const a = <p style={{ color: "brown" }} />;', errors: 1 },
    { code: "const c = `md:text-[2rem] ${x}`;", errors: 1 },
    { code: "const a = <text fontSize={28} />;", errors: 1 },
  ],
});

import { describe, expect, it } from "vitest";
import { proxyFix } from "./checks";

describe("proxyFix", () => {
  it.each([
    [401, "not paired"],
    [403, "not paired"],
    [404, "does not forward"],
    [502, "API is not running"],
  ])("explains HTTP %i in plain words", (status, words) => {
    expect(proxyFix(status)).toContain(words);
  });
});

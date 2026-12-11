import { describe, expect, it } from "vitest";
import { parseServerEnv } from "./env";

const valid = {
  API_URL: "http://localhost:4000",
  KIOSK_TOKEN: "t".repeat(32),
  KIOSK_PIN: "482913",
  KIOSK_COOKIE_SECRET: "s".repeat(32),
};

describe("parseServerEnv", () => {
  it("accepts a complete environment and defaults the kiosk id", () => {
    expect(parseServerEnv(valid)).toMatchObject({ KIOSK_ID: "kiosk-1" });
  });

  it("lists every missing or weak variable", () => {
    expect(() => parseServerEnv({ KIOSK_PIN: "12" })).toThrow(
      /API_URL[\s\S]*KIOSK_TOKEN[\s\S]*KIOSK_PIN[\s\S]*KIOSK_COOKIE_SECRET/,
    );
  });
});

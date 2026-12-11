import { describe, expect, it } from "vitest";
import { reorderMessage } from "./messages.js";
import { whatsappLink } from "./whatsapp.js";

describe("reorderMessage", () => {
  it("names the product", () => {
    expect(reorderMessage("en", "Sample Attar")).toBe(
      "Salam! I bought Sample Attar at Al Dhafra Festival through Shada and would like to reorder.",
    );
    expect(reorderMessage("ar", "عطر تجريبي")).toContain("عطر تجريبي");
  });

  it("uses a generic line without a product", () => {
    expect(reorderMessage("en")).toBe(
      "Salam! I found you at Al Dhafra Festival through Shada and would like to order.",
    );
    expect(reorderMessage("ar", "  ")).not.toContain("{product}");
  });
});

describe("whatsappLink", () => {
  it("builds a wa.me link with digits only and an encoded message", () => {
    expect(whatsappLink("+971 50 000 0000", "Salam! A & B?")).toBe(
      "https://wa.me/971500000000?text=Salam!%20A%20%26%20B%3F",
    );
  });

  it("rejects numbers that aren't plausible international numbers", () => {
    expect(whatsappLink("012345678", "x")).toBeNull();
    expect(whatsappLink("123", "x")).toBeNull();
    expect(whatsappLink("@sample_maker", "x")).toBeNull();
  });

  it("can't be turned into a link to another site", () => {
    for (const value of ["https://evil.example/971500000000", "971500000000@evil.example"]) {
      const link = whatsappLink(value, "x");
      expect(link === null || link.startsWith("https://wa.me/")).toBe(true);
    }
  });
});

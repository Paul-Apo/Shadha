import { describe, expect, it } from "vitest";
import { contactHref, excerpt, headlineProduct, issueDate } from "./recap-view";

const product = (name: string, orderedQuantity: number) =>
  ({ name, orderedQuantity }) as Parameters<typeof headlineProduct>[0]["products"][number];
const recap = (products: ReturnType<typeof product>[]) =>
  ({ visitDate: "2026-12-18", language: "en", products, makers: [] }) as Parameters<
    typeof headlineProduct
  >[0];

describe("recap view helpers", () => {
  it("headlines the first ordered product, else the first one seen", () => {
    expect(headlineProduct(recap([product("A", 0), product("B", 2)]))).toBe("B");
    expect(headlineProduct(recap([product("A", 0)]))).toBe("A");
    expect(headlineProduct(recap([]))).toBeNull();
  });

  it("prints the visit date as the issue date in either language", () => {
    expect(issueDate("2026-12-18", "en")).toMatch(/^Friday,? 18 December 2026$/);
    expect(issueDate("2026-12-18", "ar")).toMatch(/ديسمبر/);
  });

  it("cuts long stories on a word boundary", () => {
    expect(excerpt("short story")).toBe("short story");
    const cut = excerpt("word ".repeat(60), 40);
    expect(cut.endsWith("…")).toBe(true);
    expect(cut.length).toBeLessThanOrEqual(41);
  });

  it("links only well-formed contacts", () => {
    const c = (channel: "phone" | "website" | "instagram" | "pickup_note", value: string) => ({
      channel,
      value,
      label: "",
    });
    expect(contactHref(c("phone", "+971 50 000 0000"))).toBe("tel:+971500000000");
    expect(contactHref(c("website", "https://example.com"))).toBe("https://example.com");
    expect(contactHref(c("website", "javascript:alert(1)"))).toBeNull();
    expect(contactHref(c("instagram", "@sample.maker"))).toBe(
      "https://www.instagram.com/sample.maker/",
    );
    expect(contactHref(c("pickup_note", "Stall 4"))).toBeNull();
  });
});

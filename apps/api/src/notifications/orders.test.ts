import { expect, it } from "vitest";
import { endpoint, orderMessage } from "./orders.js";
it("sends only the order number, quantity and total", () => {
  const order = {
    maker_id: "private",
    session_id: "private",
    visitor: "private",
    order_no: "A-012",
    items: [{ product_id: "private", quantity: 2, price_aed: 120 }],
    total_aed: 240,
  };
  expect(orderMessage(order)).toBe(
    "New order A-012 · 2 items · AED 240. Visitor coming to your counter.",
  );
});
it("accepts only HTTPS push providers", () => {
  expect(endpoint.safeParse("https://web.push.apple.com/id").success).toBe(true);
  for (const url of [
    "https://example.org",
    "http://fcm.googleapis.com",
    "https://fcm.googleapis.com.example.org/",
    "https://localhost/",
  ])
    expect(endpoint.safeParse(url).success).toBe(false);
});

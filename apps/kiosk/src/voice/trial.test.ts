import { expect, it, vi } from "vitest";
import { createKioskStore } from "@/lib/store";
import { createVisitController } from "@/lib/visit";
import { createApi } from "@/lib/api";
import { product } from "@/test/render";
import { directTrial } from "./trial";

function setup() {
  const store = createKioskStore();
  const api = createApi();
  const visit = createVisitController(store, api);
  const item = product();
  store.setState({
    sessionId: "session",
    catalog: { en: [item] },
    view: { name: "product", productId: item.id, from: { name: "grid" } },
  });
  const post = vi.spyOn(api, "requestTrial").mockResolvedValue({ ok: true, data: undefined });
  return { store, api, visit, item, post };
}
it.each([
  "Can you notify the maker?",
  "Please notify them",
  "I want to test this one",
  "Can I try Sample Attar?",
  "أبغي أجربه",
  "بلغ الصانعة",
])("submits a direct trial on %s", async (text) => {
  const k = setup();
  expect(await directTrial(text, k)).toContain("Request sent");
  expect(await directTrial(text, k)).toContain("already sent");
  expect(k.post).toHaveBeenCalledExactlyOnceWith("session", k.item.id);
});
it.each([
  "Don't notify the maker",
  "I don't want to try this",
  "What does this smell like?",
  "Notify the maker about my refund",
  "Can I try a different one?",
  "Did you notify her?",
  "لا اريد اجربه",
])("doesn't submit on %s", (text) => {
  const k = setup();
  expect(directTrial(text, k)).toBeNull();
  expect(k.post).not.toHaveBeenCalled();
});
it("asks before choosing between two products", async () => {
  const k = setup();
  k.store.setState({ view: { name: "conversation" }, picks: [k.item.id, "other"] });
  expect(await directTrial("Please notify her", k)).toContain("Which product");
  expect(k.post).not.toHaveBeenCalled();
});
it("does not claim delivery on failure", async () => {
  const k = setup();
  k.post.mockResolvedValueOnce({ ok: false, error: { kind: "offline" } });
  expect(await directTrial("Notify the maker", k)).toContain("Couldn’t send");
});

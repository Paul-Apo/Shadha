import { describe, expect, it } from "vitest";
import { makerContactSchema, publicMakerContacts, type MakerContact } from "./maker.js";

const MAKER_ID = "6f1c2b9e-3d4a-4f5b-8c7d-9e0f1a2b3c4d";
const CONSENTED_AT = "2026-12-11T09:00:00+00:00";

function contact(overrides: Partial<MakerContact> = {}): MakerContact {
  return makerContactSchema.parse({
    id: crypto.randomUUID(),
    maker_id: MAKER_ID,
    channel: "whatsapp",
    value: "+971500000000",
    label: "WhatsApp",
    ...overrides,
  });
}

describe("makerContactSchema", () => {
  it("hides a new contact by default", () => {
    const c = contact();
    expect(c.show_on_screen).toBe(false);
    expect(c.show_on_recap).toBe(false);
    expect(c.consent_at).toBeNull();
    expect(publicMakerContacts([c], "screen")).toEqual([]);
    expect(publicMakerContacts([c], "recap")).toEqual([]);
  });

  it("rejects an unknown channel", () => {
    expect(() => contact({ channel: "fax" as MakerContact["channel"] })).toThrow();
  });
});

describe("publicMakerContacts", () => {
  const screenOnly = contact({ show_on_screen: true, consent_at: CONSENTED_AT });
  const recapOnly = contact({
    channel: "instagram",
    value: "@sample_maker",
    show_on_recap: true,
    consent_at: CONSENTED_AT,
  });
  const bothNoConsent = contact({ show_on_screen: true, show_on_recap: true });
  const all = [screenOnly, recapOnly, bothNoConsent];

  it("returns only contacts switched on for the screen", () => {
    expect(publicMakerContacts(all, "screen")).toEqual([screenOnly]);
  });

  it("returns only contacts switched on for the recap", () => {
    expect(publicMakerContacts(all, "recap")).toEqual([recapOnly]);
  });

  it("never returns a contact without consent, even when switched on", () => {
    expect(publicMakerContacts([bothNoConsent], "screen")).toEqual([]);
    expect(publicMakerContacts([bothNoConsent], "recap")).toEqual([]);
  });
});

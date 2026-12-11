// @vitest-environment jsdom
import type { MakerProfile } from "@shada/shared";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { renderKiosk } from "@/test/render";
import { MeetTheMaker } from "./MeetTheMaker";

const MAKER: MakerProfile = {
  id: "00000000-0000-4000-a000-00000000000a",
  slug: "sample-maker-a",
  display_name: "Sample Maker A",
  display_names: { en: "Sample Maker A", ar: "صانع تجريبي أ" },
  bio: "SAMPLE",
  story: "SAMPLE — placeholder story.",
  stall_label: "Stall 1",
  photo_url: null,
  is_sample: true,
  contacts: [{ channel: "whatsapp", value: "+971500000000", label: "" }],
};

function setup(maker: MakerProfile, props: Partial<Parameters<typeof MeetTheMaker>[0]> = {}) {
  const onOpen = vi.fn();
  const r = renderKiosk(<MeetTheMaker makerId={maker.id} onOpen={onOpen} {...props} />, {
    mockApi: (api) => api.maker.mockResolvedValue({ ok: true, data: maker } as never),
  });
  return { ...r, onOpen };
}

describe("MeetTheMaker", () => {
  it("opens from its button, reports it, and shows the story and screen contacts", async () => {
    const k = setup(MAKER);
    expect(k.api.maker).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Meet the maker" }));
    expect(k.onOpen).toHaveBeenCalledWith(MAKER.id);
    expect(await screen.findByText(/placeholder story/)).toBeTruthy();
    expect(screen.getByText("+971500000000")).toBeTruthy();
    expect(screen.getByText("Sample")).toBeTruthy();
    expect(screen.queryByRole("img")).toBeNull();
    expect(k.api.maker).toHaveBeenCalledWith(MAKER.id, "en");
  });

  it("shows a photo only when the maker gave one", async () => {
    setup({ ...MAKER, photo_url: "https://example.com/p.jpg" }, { collapsible: false });
    expect(await screen.findByRole("img", { name: "Photo of Sample Maker A" })).toBeTruthy();
  });

  it("can be opened from outside (for the voice guide)", async () => {
    const k = setup(MAKER, { open: true });
    await waitFor(() => expect(k.onOpen).toHaveBeenCalledWith(MAKER.id));
    expect(await screen.findByText(/placeholder story/)).toBeTruthy();
  });

  it("falls back to asking the maker when the profile can't load", async () => {
    const k = renderKiosk(<MeetTheMaker makerId={MAKER.id} collapsible={false} />);
    expect(await screen.findByText("Ask the maker at the counter.")).toBeTruthy();
    expect(k.api.maker).toHaveBeenCalled();
  });
});

// @vitest-environment jsdom
import { act, fireEvent, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { renderKiosk } from "@/test/render";
import { useKioskStore } from "./KioskProvider";
import { MusicButton, VisitMusic } from "./VisitMusic";
const player = vi.hoisted(() => ({ volume: vi.fn(), stop: vi.fn() }));
vi.mock("./waltz", () => ({ playWaltz: () => player }));
const guide = { phase: "ready", mode: "push_to_talk", status: "connected" };
vi.mock("@/voice/VoiceGuide", () => ({ useVoiceGuide: () => guide }));
afterEach(() => vi.unstubAllGlobals());

function Frame() {
  useKioskStore((s) => s.pending);
  return (
    <VisitMusic>
      <MusicButton />
    </VisitMusic>
  );
}
it("lowers the waltz under speech and silences it for microphone capture", () => {
  vi.stubGlobal("AudioContext", class {});
  const { store } = renderKiosk(<Frame />, {
    setup: (store) => store.getState().setView({ name: "conversation" }),
  });
  fireEvent.click(screen.getByRole("button", { name: "Background music" }));
  const volume = () => player.volume.mock.lastCall?.[0];
  const normal = volume();
  expect(normal).toBeGreaterThan(0);
  function change(phase: string, mode = "push_to_talk") {
    guide.phase = phase;
    guide.mode = mode;
    act(() => store.setState((s) => ({ pending: s.pending + 1 })));
  }
  change("speaking");
  expect(volume()).toBeLessThan(normal);
  change("listening");
  expect(volume()).toBe(0);
  change("ready");
  expect(volume()).toBe(normal);
  change("ready", "quiet");
  expect(volume()).toBe(0);
  act(() => store.getState().resetVisit());
  expect(player.stop).toHaveBeenCalledOnce();
});

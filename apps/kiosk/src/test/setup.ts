import { cleanup } from "@testing-library/react";
import { afterEach, vi } from "vitest";

// The kiosk only uses the router to send an unpaired screen to /pair.
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn(), refresh: vi.fn() }),
}));

afterEach(() => {
  if (typeof document !== "undefined") cleanup();
});

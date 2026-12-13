import { it, expect, vi } from "vitest";
import { reactToRequest } from "./reaction";
it.each([
  ["Can you be happy?", "happy"],
  ["Smile!", "happy"],
  ["laugh", "laugh"],
  ["be excited", "excited"],
  ["ابتسم", "happy"],
  ["فرحان؟", "happy"],
  ["اضحك", "laugh"],
])("acts on %s immediately", (line, emotion) => {
  const act = vi.fn();
  reactToRequest(line, act);
  expect(act).toHaveBeenCalledWith(emotion);
});
it("moves for a dance and ignores negation and incidental words", () => {
  const act = vi.fn();
  for (const line of ["don't laugh", "happy scent", "لا تضحك", "a dance perfume"])
    reactToRequest(line, act);
  expect(act).not.toHaveBeenCalled();
  for (const line of ["dance", "ارقص"]) reactToRequest(line, act);
  expect(act).toHaveBeenCalledTimes(2);
  expect(act).toHaveBeenCalledWith("excited", "hop");
});

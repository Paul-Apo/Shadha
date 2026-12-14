import { it, expect, vi, afterEach } from "vitest";
import { createReturnCodes } from "./return-codes";
afterEach(() => {
  vi.useRealTimers();
});
it("keeps returns separate and expires each single-use code", () => {
  vi.useFakeTimers();
  const codes = createReturnCodes();
  const a = codes.issue("first", "ar"),
    b = codes.issue("second", "en");
  expect(a).toMatch(/^\d{6}$/);
  expect(codes.redeem(b)).toEqual({ url: "second", language: "en" });
  expect(codes.redeem(b)).toBeNull();
  vi.advanceTimersByTime(600000);
  expect(codes.redeem(a)).toBeNull();
});
it("slows repeated guesses and invalidates a code once the visitor confirms directly", () => {
  vi.useFakeTimers();
  const codes = createReturnCodes();
  const code = codes.issue("first", "ar");
  for (let i = 0; i < 5; i++) expect(codes.redeem("000000")).toBeNull();
  expect(codes.redeem(code)).toBeNull();
  vi.advanceTimersByTime(30000);
  expect(codes.redeem(code)).toEqual({ url: "first", language: "ar" });
  const second = codes.issue("another", "en");
  codes.discard(second);
  expect(codes.redeem(second)).toBeNull();
});

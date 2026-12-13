// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { PhotoByline } from "./PhotoByline";

const credit = {
  image_credit_author: "Sample photographer",
  image_credit_source: "Wikimedia Commons",
  image_credit_url: "https://commons.wikimedia.org/wiki/File:Attar(2).jpg",
  image_license: "CC BY-SA 4.0",
} as const;

it("keeps the kiosk attribution visible and non-interactive", () => {
  const { container } = render(<PhotoByline credit={credit} maker="Maker" lang="en" />);
  expect(container.textContent).toContain("Photo: Sample photographer / Wikimedia Commons");
  expect(screen.queryByRole("link")).toBeNull();
});
it("links the original and its license without sending the recap URL", () => {
  render(<PhotoByline credit={credit} maker="Maker" lang="ar" linked />);
  const [source, license] = screen.getAllByRole("link");
  expect(source?.getAttribute("href")).toBe(credit.image_credit_url);
  expect(source?.getAttribute("rel")).toBe("noreferrer");
  expect(license?.getAttribute("href")).toBe("https://creativecommons.org/licenses/by-sa/4.0/");
});
it("uses a maker byline without a stock source for a maker upload", () => {
  const { container } = render(<PhotoByline credit={{}} maker="Sample Maker" lang="en" linked />);
  expect(container.textContent).toBe("Photo: Sample Maker");
});

// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ChatBubble } from "./ChatBubble.js";
import { Modal } from "./Modal.js";
import { Price, formatAmount } from "./Price.js";
import { Toggle } from "./Toggle.js";

afterEach(cleanup);

describe("ChatBubble", () => {
  it("gives the camel and the visitor the same body size", () => {
    render(
      <>
        <ChatBubble from="camel" label="Shada">
          Ahlan
        </ChatBubble>
        <ChatBubble from="visitor" label="You">
          Hello
        </ChatBubble>
      </>,
    );
    const camel = screen.getByText("Ahlan");
    const visitor = screen.getByText("Hello");
    expect(camel.className).toContain("type-body");
    expect(visitor.className).toContain("type-body");
    expect(camel.parentElement?.className).toContain("self-start");
    expect(visitor.parentElement?.className).toContain("self-end");
  });
});

describe("Price", () => {
  it("shows the amount exactly, with the currency in the reading order of each language", () => {
    expect(formatAmount(85, "en")).toBe("85");
    expect(formatAmount(1240.5, "ar")).toBe("1,240.5");
    expect(formatAmount(85, "ar", true)).toBe("٨٥");
    expect(render(<Price amount={85} lang="ar" />).container.textContent).toBe("85 درهم");
    expect(render(<Price amount={240} />).container.textContent).toBe("AED 240");
  });
});

describe("Toggle", () => {
  it("is a switch that reports the new state", () => {
    const onChange = vi.fn();
    render(<Toggle checked={false} onChange={onChange} label="Voice" />);
    const toggle = screen.getByRole("switch", { name: "Voice" });
    expect(toggle.getAttribute("aria-checked")).toBe("false");
    fireEvent.click(toggle);
    expect(onChange).toHaveBeenCalledWith(true);
  });
});

describe("Modal", () => {
  it("renders nothing when closed and closes on Escape", () => {
    const onClose = vi.fn();
    const { rerender } = render(<Modal open={false} title="Reset" onClose={onClose} />);
    expect(screen.queryByRole("dialog")).toBeNull();
    rerender(<Modal open title="Reset" onClose={onClose} />);
    expect(screen.getByRole("dialog", { name: "Reset" })).toBeTruthy();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(onClose).toHaveBeenCalled();
  });
});

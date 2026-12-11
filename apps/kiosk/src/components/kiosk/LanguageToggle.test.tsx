// @vitest-environment jsdom
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { useT } from "@/i18n/use-t";
import { SESSION_ID, renderKiosk } from "@/test/render";
import { LanguageToggle } from "./LanguageToggle";

function Heading() {
  return <h1>{useT()("grid.title")}</h1>;
}

beforeEach(() => {
  document.documentElement.lang = "en";
  document.documentElement.dir = "ltr";
});

describe("LanguageToggle", () => {
  it("flips <html lang dir>, the text, and patches the open session", async () => {
    const { store, api } = renderKiosk(
      <>
        <Heading />
        <LanguageToggle />
      </>,
      { setup: (s) => s.getState().setSessionId(SESSION_ID) },
    );
    expect(screen.getByRole("heading").textContent).toBe("Today's selection");

    fireEvent.click(screen.getByRole("button", { name: /Switch to Arabic/ }));

    await waitFor(() => expect(document.documentElement.dir).toBe("rtl"));
    expect(document.documentElement.lang).toBe("ar");
    expect(screen.getByRole("heading").textContent).toBe("تشكيلة اليوم");
    expect(store.getState().language).toBe("ar");
    expect(api.updateSession).toHaveBeenCalledWith(SESSION_ID, "ar");
    expect(document.cookie).toContain("shada-locale=ar");

    fireEvent.click(screen.getByRole("button", { name: /التبديل إلى الإنجليزية/ }));
    await waitFor(() => expect(document.documentElement.dir).toBe("ltr"));
  });
});

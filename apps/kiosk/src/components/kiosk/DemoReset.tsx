"use client";

import { LANGUAGES } from "@shada/shared";
import { useCallback, useEffect, useRef, useState } from "react";
import { useKiosk } from "./KioskProvider";

/** How long the operator holds the hidden corner before the reset runs. */
export const DEMO_RESET_HOLD_MS = 3000;

type Step = { name: string; ok: boolean };

/**
 * Operator-only "demo reset": ends the visit, returns to attract, reloads the catalog in
 * every language and wakes the API and the voice check, so the next demo starts warm.
 * Hidden on purpose: hold the top-left corner for three seconds, or press Ctrl+Alt+R.
 * The kiosk only runs on a paired screen, so the reset is too.
 */
export function DemoReset() {
  const { api, store, visit } = useKiosk();
  const [report, setReport] = useState<Step[] | null>(null);
  const [busy, setBusy] = useState(false);
  const hold = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const reset = useCallback(async () => {
    if (busy) return;
    setBusy(true);
    setReport(null);
    visit.end();
    const catalog = LANGUAGES.map(async (lang): Promise<Step> => {
      const result = await api.searchProducts({ lang });
      if (result.ok) store.getState().setCatalog(lang, result.data);
      return {
        name: `Catalog (${lang}): ${result.ok ? result.data.length : 0} products`,
        ok: result.ok,
      };
    });
    const voice = fetch("/api/k/realtime/health", { cache: "no-store" })
      .then(async (r): Promise<Step> => {
        const body: unknown = await r.json().catch(() => null);
        const ok =
          r.ok && typeof body === "object" && body !== null && "ok" in body && body.ok === true;
        return {
          name: ok ? "API and voice ready" : "API up, voice not ready (see /lab/voice)",
          ok,
        };
      })
      .catch((): Step => ({ name: "API unreachable", ok: false }));
    setReport(await Promise.all([...catalog, voice]));
    setBusy(false);
  }, [api, store, visit, busy]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey && event.altKey && event.key.toLowerCase() === "r") {
        event.preventDefault();
        void reset();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [reset]);

  useEffect(() => {
    if (!report) return;
    const timer = setTimeout(() => setReport(null), 6000);
    return () => clearTimeout(timer);
  }, [report]);

  const release = () => clearTimeout(hold.current);

  return (
    <>
      <div
        aria-hidden
        data-testid="demo-reset-corner"
        className="layer-toast fixed top-0 left-0 size-12"
        onPointerDown={() => {
          release();
          hold.current = setTimeout(() => void reset(), DEMO_RESET_HOLD_MS);
        }}
        onPointerUp={release}
        onPointerLeave={release}
        onPointerCancel={release}
      />
      {(busy || report) && (
        <div
          role="status"
          data-testid="demo-reset-report"
          className="layer-toast fixed bottom-4 left-4 rounded-card bg-ink px-3 py-2 type-caption text-on-bronze shadow-lift"
        >
          <p className="type-body-strong">{busy ? "Resetting for the next demo…" : "Demo reset"}</p>
          {report?.map((step) => (
            <p key={step.name}>
              {step.ok ? "✓" : "✗"} {step.name}
            </p>
          ))}
        </div>
      )}
    </>
  );
}

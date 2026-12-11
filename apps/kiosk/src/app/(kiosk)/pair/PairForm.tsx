"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button, Clipping, Masthead } from "@/components/ui";
import type { MessageKey } from "@/i18n";
import { useT } from "@/i18n/use-t";

type Status =
  | { kind: "idle" }
  | { kind: "busy" }
  | { kind: "paired" }
  | { kind: "error"; message: MessageKey; minutes?: number };

/** The operator enters the stall PIN once; the server then sets the pairing cookie. */
export function PairForm({ alreadyPaired }: { alreadyPaired: boolean }) {
  const t = useT();
  const router = useRouter();
  const [pin, setPin] = useState("");
  const [status, setStatus] = useState<Status>(
    alreadyPaired ? { kind: "paired" } : { kind: "idle" },
  );

  async function submit(event: FormEvent) {
    event.preventDefault();
    setStatus({ kind: "busy" });
    try {
      const response = await fetch("/api/pair", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ pin }),
      });
      setPin("");
      if (response.ok) return setStatus({ kind: "paired" });
      if (response.status === 429) {
        const seconds = Number(response.headers.get("retry-after") ?? 600);
        return setStatus({
          kind: "error",
          message: "pair.tooMany",
          minutes: Math.ceil(seconds / 60),
        });
      }
      setStatus({
        kind: "error",
        message: response.status === 401 ? "pair.wrongPin" : "pair.failed",
      });
    } catch {
      setStatus({ kind: "error", message: "pair.failed" });
    }
  }

  return (
    <div className="flex min-h-screen flex-col">
      <Masthead size="compact" />
      <main className="flex flex-1 items-center justify-center p-12">
        <Clipping className="flex w-[720px] flex-col gap-8">
          <h2 className="text-h2 font-bold">{t("pair.title")}</h2>
          {status.kind === "paired" ? (
            <>
              <p className="text-lead text-palm-green">{t("pair.done")}</p>
              <Button onClick={() => router.replace("/")}>{t("pair.open")}</Button>
            </>
          ) : (
            <form onSubmit={submit} className="flex flex-col gap-6">
              <p className="text-lead">{t("pair.instructions")}</p>
              <label className="flex flex-col gap-2">
                <span className="text-faded-ink">{t("pair.pin")}</span>
                <input
                  type="password"
                  inputMode="numeric"
                  autoComplete="off"
                  pattern="[0-9]*"
                  maxLength={12}
                  required
                  value={pin}
                  onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))}
                  className="min-h-touch border-2 border-ink bg-newsprint px-6 text-h3 tracking-[0.4em] tabular-nums"
                  dir="ltr"
                />
              </label>
              {status.kind === "error" ? (
                <p role="alert" className="text-sadu-red">
                  {t(status.message, { minutes: status.minutes ?? 10 })}
                </p>
              ) : null}
              <Button type="submit" disabled={status.kind === "busy" || pin.length === 0}>
                {t("pair.submit")}
              </Button>
            </form>
          )}
        </Clipping>
      </main>
    </div>
  );
}

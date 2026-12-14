"use client";
import Script from "next/script";
import { useEffect, useRef, useState } from "react";
import type { AuthClient } from "@supabase/auth-js";
import { z } from "zod";
import { Divider } from "@shada/ui";

import { translate, type MessageKey } from "@/i18n";
import type { Locale } from "@/lib/locale";

type Identity = {
  initialize(config: {
    client_id: string;
    nonce: string;
    auto_select: false;
    callback: (result: { credential: string }) => void;
  }): void;
  renderButton(
    node: HTMLElement,
    options: {
      type: "standard";
      theme: "outline";
      size: "large";
      text: "signin_with";
      locale: string;
    },
  ): void;
};

type Props = { clientId: string; auth?: InstanceType<typeof AuthClient>; locale?: Locale };
export function OperatorLogin({ clientId, auth, locale = "en" }: Props) {
  const t = (key: MessageKey) => translate(locale, key);
  const studio = !!auth;
  const mount = useRef<HTMLDivElement>(null);
  const [loaded, setLoaded] = useState(false);
  const [status, setStatus] = useState<"loading" | "ready" | "busy" | "denied" | "error">(
    "loading",
  );
  useEffect(() => {
    if (!loaded) return;
    let active = true;
    let pending = false;
    async function finish(credential: string) {
      if (!active || pending) return;
      pending = true;
      setStatus("busy");
      try {
        const res = await fetch("/api/pair/google", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ credential, destination: studio ? "studio" : "kiosk" }),
        });
        if (!res.ok) {
          setStatus(res.status === 403 ? "denied" : "error");
          return;
        }
        const data = await res.json();
        if (auth) {
          const tokens = z
            .object({ access_token: z.string(), refresh_token: z.string() })
            .parse(data);
          const { error } = await auth.setSession(tokens);
          if (error) throw error;
        } else {
          z.object({ paired: z.literal(true) }).parse(data);
          sessionStorage.removeItem("shada-maker");
          location.replace("/");
        }
      } catch {
        if (active) setStatus("error");
      }
    }
    async function showButton() {
      const res = await fetch("/api/pair/google", { cache: "no-store" });
      if (!res.ok) throw Error();
      const { nonce } = z.object({ nonce: z.string() }).parse(await res.json());
      if (!active || !mount.current) return;
      const id = (window as Window & { google?: { accounts: { id: Identity } } }).google?.accounts
        .id;
      if (!id) throw Error();
      id.initialize({
        client_id: clientId,
        nonce,
        auto_select: false,
        callback: ({ credential }) => void finish(credential),
      });
      id.renderButton(mount.current, {
        type: "standard",
        size: "large",
        theme: "outline",
        text: "signin_with",
        locale: document.documentElement.lang,
      });
      setStatus("ready");
    }
    void showButton().catch(() => {
      if (active) setStatus("error");
    });
    return () => {
      active = false;
    };
  }, [loaded, clientId, studio, auth]);
  const failure = status === "denied" || status === "error";
  return (
    <main
      data-preset="desktop"
      className="flex flex-1 items-center justify-center px-2 py-4"
      style={{ minHeight: "100svh" }}
    >
      <section
        className="flex flex-col items-center gap-5 bg-surface text-center text-ink hairline border-line"
        style={{ width: "min(100%, 520px)", padding: "clamp(20px, 4vw, 44px)" }}
      >
        <div dir="ltr" className="type-h3">
          <span lang="en">Shada</span> <span className="text-gold">·</span>{" "}
          <span lang="ar">شذى</span>
        </div>
        <p className="type-label text-bronze-ink">{t("operatorLogin.label")}</p>
        <h1 className="type-h2">{t(studio ? "operatorLogin.studio" : "operatorLogin.kiosk")}</h1>
        <Divider variant="sadu" />
        <p className="type-body">
          {t(studio ? "operatorLogin.studioHint" : "operatorLogin.kioskHint")}
        </p>
        <Script
          src="https://accounts.google.com/gsi/client"
          onReady={() => setLoaded(true)}
          onError={() => setStatus("error")}
        />
        <div ref={mount} hidden={status !== "ready"} />
        {(status === "loading" || status === "busy") && (
          <p role="status">{t("operatorLogin.wait")}</p>
        )}
        {failure && (
          <>
            <p role="alert">{t(status === "denied" ? "operatorLogin.denied" : "pair.failed")}</p>
            <button type="button" onClick={() => location.reload()}>
              {t("operatorLogin.retry")}
            </button>
          </>
        )}
        <a className="type-body underline text-bronze-ink" href={studio ? "/" : "/admin"}>
          {t(studio ? "operatorLogin.kiosk" : "operatorLogin.studio")}
        </a>
      </section>
    </main>
  );
}

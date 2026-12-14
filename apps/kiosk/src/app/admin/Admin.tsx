"use client";
import { Button } from "@shada/ui";
import { AuthClient } from "@supabase/auth-js";
import { adminCatalogSchema, type AdminCatalog } from "@shada/shared";
import { useEffect, useState, useCallback } from "react";
import { z } from "zod";
import { OperatorLogin } from "@/components/kiosk/OperatorLogin";
import { Studio } from "./Studio";

const configSchema = z.object({ url: z.url(), anonKey: z.string().min(1) });
export type Send = (
  path: string,
  body: unknown,
  method?: "POST" | "PATCH" | "GET",
) => Promise<unknown>;

export function Admin({ base, demo, google }: { base: string; demo: boolean; google?: string }) {
  const [local, setLocal] = useState(false);
  const [auth, setAuth] = useState<InstanceType<typeof AuthClient>>();
  const [token, setToken] = useState("");
  const [catalog, setCatalog] = useState<AdminCatalog>();
  const [notice, setNotice] = useState("");
  const [waiting, setWaiting] = useState(false);
  useEffect(() => {
    let disposed = false;
    let release = () => {};
    async function connect() {
      const config = configSchema.parse(await (await fetch(base + "/auth")).json());
      if (disposed) return;
      const host = new URL(config.url);
      setLocal(
        ["localhost", "127.0.0.1"].includes(location.hostname) &&
          ["localhost", "127.0.0.1"].includes(host.hostname) &&
          host.port === "54321",
      );
      const client = new AuthClient({
        url: config.url + "/auth/v1",
        headers: { apikey: config.anonKey, Authorization: "Bearer " + config.anonKey },
        storage: sessionStorage,
        storageKey: "shada-maker",
        flowType: "implicit",
        detectSessionInUrl: !google,
      });
      const { data } = client.onAuthStateChange((_event, session) => {
        if (disposed) return;
        setToken(session?.access_token ?? "");
        if (!session) setCatalog(undefined);
      });
      release = () => {
        data.subscription.unsubscribe();
        client.stopAutoRefresh();
      };
      const { error } = await client.initialize();
      if (!disposed) setAuth(client);
      if (error && !disposed) setNotice("That link expired. Request a fresh one.");
    }
    void connect().catch(() => setNotice("Sign-in unavailable. Reload to retry."));
    return () => {
      disposed = true;
      release();
    };
  }, [base, google]);

  useEffect(() => {
    if (!token) return;
    const abort = new AbortController();
    fetch(base + "/catalog", {
      headers: { Authorization: "Bearer " + token },
      signal: abort.signal,
      cache: "no-store",
    })
      .then(async (r) => {
        if (!r.ok) throw new Error();
        const data = adminCatalogSchema.parse(await r.json());
        if (!abort.signal.aborted) {
          setCatalog(data);
          setNotice("");
        }
      })
      .catch(() => {
        if (!abort.signal.aborted)
          setNotice("Could not load your studio. Reload or sign in again.");
      });
    return () => abort.abort();
  }, [token, base]);

  async function login(data: FormData) {
    setWaiting(true);
    try {
      const response = await fetch(base + "/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: data.get("email") }),
      });
      setNotice(
        response.ok
          ? local
            ? "Check your inbox in Mailpit below. Open the newest email and click Log In."
            : "Check your inbox and spam folder. Only invited makers receive a sign-in link."
          : response.status === 429
            ? "Too many requests. Please wait before trying again."
            : "Could not send a link. Please try again.",
      );
    } catch {
      setNotice("Check your connection and try again.");
    } finally {
      setWaiting(false);
    }
  }
  const send = useCallback<Send>(
    async (path, body, method = "PATCH") => {
      const response = await fetch(base + path, {
        method,
        headers: {
          authorization: "Bearer " + token,
          "content-type": body instanceof File ? body.type : "application/json",
        },
        body: body instanceof File ? body : JSON.stringify(body),
      });
      if (!response.ok)
        throw new Error(
          response.status === 401
            ? "Sign in again."
            : response.status === 429
              ? "Too many changes. Try again shortly."
              : "Could not save. Check the fields or file and try again.",
        );
      return response.json();
    },
    [base, token],
  );
  return (
    <>
      {(!google || token) && (
        <header className="studio-bar">
          <strong>
            Shada <span lang="ar">شذى</span>
          </strong>
          <span>Maker studio</span>
          {token && (
            <button
              type="button"
              onClick={async () => {
                try {
                  if ("serviceWorker" in navigator) {
                    const reg = await navigator.serviceWorker.getRegistration("/admin");
                    if (reg?.scope.endsWith("/admin"))
                      await (await reg.pushManager.getSubscription())?.unsubscribe();
                  }
                } finally {
                  await auth?.signOut({ scope: "local" });
                }
              }}
            >
              Sign out
            </button>
          )}
        </header>
      )}
      {!token && google && auth ? (
        <OperatorLogin clientId={google} auth={auth} />
      ) : !token && google ? (
        <main className="studio-login" role="status">
          {notice || "Opening operator sign-in…"}
        </main>
      ) : !token ? (
        <main className="studio-login">
          <small>Maker access</small>
          <h1>Welcome back</h1>
          {local ? (
            <p>
              This demo delivers links to Mailpit on this computer. Your personal inbox won’t
              receive an email.{" "}
              {demo
                ? "Use the sample address below or another invited address."
                : "Ask the stall operator for an invitation first."}
            </p>
          ) : (
            <p>
              Use the email address invited by your stall operator. Ask them to invite you first if
              you haven’t received a link.
            </p>
          )}
          <form key={String(local)} action={login}>
            <label>
              Email address
              <input
                defaultValue={demo && local ? "demo-stage11@example.test" : ""}
                name="email"
                autoComplete="email"
                required
                type="email"
              />
            </label>
            <Button size="compact" type="submit" className="shared" disabled={!auth || waiting}>
              Send sign-in link
            </Button>
          </form>
          <p role="status">{notice}</p>
          {local && (
            <a
              className="studio-mail"
              href="http://127.0.0.1:54324/"
              target="_blank"
              rel="noreferrer"
            >
              Open local inbox (Mailpit) ↗
            </a>
          )}
        </main>
      ) : !catalog?.makers.length ? (
        <main className="studio-login" role="status">
          {notice ||
            (catalog
              ? "No stall is linked to this account. Contact the operator."
              : "Loading your stall…")}
        </main>
      ) : (
        <Studio initial={catalog} send={send} />
      )}
    </>
  );
}

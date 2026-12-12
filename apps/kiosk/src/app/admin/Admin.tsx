"use client";
import { AuthClient } from "@supabase/auth-js";
import { adminCatalogSchema, type AdminCatalog } from "@shada/shared";
import { useEffect, useState } from "react";
import { z } from "zod";
import { Studio } from "./Studio";

const configSchema = z.object({ url: z.url(), anonKey: z.string().min(1) });
export type Send = (path: string, body: unknown, method?: "POST" | "PATCH") => Promise<unknown>;

export function Admin({ base }: { base: string }) {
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
      const client = new AuthClient({
        url: config.url + "/auth/v1",
        headers: { apikey: config.anonKey, Authorization: "Bearer " + config.anonKey },
        storage: sessionStorage,
        storageKey: "shada-maker",
        flowType: "implicit",
        detectSessionInUrl: true,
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
      setAuth(client);
      const { error } = await client.initialize();
      if (error && !disposed) setNotice("That link expired. Request a fresh one.");
    }
    void connect().catch(() => setNotice("Sign-in unavailable. Reload to retry."));
    return () => {
      disposed = true;
      release();
    };
  }, [base]);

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
          ? "Check your inbox. Invited makers receive a one-time sign-in link."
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
  const send: Send = async (path, body, method = "PATCH") => {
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
  };
  return (
    <>
      <header className="studio-bar">
        <strong>
          Shada <span lang="ar">شذى</span>
        </strong>
        <span>Maker studio</span>
        {token && (
          <button type="button" onClick={() => void auth?.signOut({ scope: "local" })}>
            Sign out
          </button>
        )}
      </header>
      {!token ? (
        <main className="studio-login">
          <small>Maker access</small>
          <h1>Welcome back</h1>
          <p>Use your invited email to manage your stall.</p>
          <form action={login}>
            <label>
              Email address
              <input name="email" autoComplete="email" required type="email" />
            </label>
            <button disabled={!auth || waiting}>Send sign-in link</button>
          </form>
          <p role="status">{notice}</p>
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

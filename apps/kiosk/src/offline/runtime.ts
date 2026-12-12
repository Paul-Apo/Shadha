import { snapshotSchema, syncOrderSchema } from "@shada/shared";
import { z } from "zod";
import type { KioskStore } from "@/lib/store";
import { database } from "./storage";

const receipt = z.object({ orderId: z.uuid() });
const interval = 15 * 60_000;

export function startOffline(store: KioskStore) {
  if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
    void navigator.serviceWorker
      .register(process.env.NEXT_PUBLIC_E2E_WORKER === "1" ? "/sw-e2e.js" : "/sw.js")
      .catch(() => undefined);
  }
  let stopped = false,
    refreshing = false,
    syncing = false,
    delay = 1000;
  let retry: number | undefined;
  const offline = () => store.getState().setOnline(false);
  async function refresh() {
    if (!navigator.onLine) {
      offline();
      return;
    }
    if (refreshing) return;
    refreshing = true;
    try {
      const snapshots = await Promise.all(
        (["en", "ar"] as const).map(async (lang) => {
          const response = await fetch("/api/k/offline/catalog?lang=" + lang, {
            cache: "no-store",
            signal: AbortSignal.timeout(15000),
          });
          if (response.status === 401) store.getState().markUnpaired();
          if ([502, 503, 504].includes(response.status)) offline();
          if (!response.ok) throw new Error("Snapshot unavailable");
          return { lang, data: snapshotSchema.parse(await response.json()) };
        }),
      );
      if (stopped || !navigator.onLine) return;
      store.getState().setOnline(true);
      const tx = (await database()).transaction("catalog", "readwrite");
      for (const { lang, data } of snapshots) await tx.store.put(data, lang);
      await tx.done;
      for (const { lang, data } of snapshots) store.getState().setCatalog(lang, data.products);
      document.documentElement.dataset.offlineReady = "true";
    } catch (error) {
      if (
        error instanceof TypeError ||
        (error instanceof DOMException && error.name === "TimeoutError")
      )
        offline();
    } finally {
      refreshing = false;
    }
  }
  async function sync() {
    if (syncing || stopped) return;
    syncing = true;
    clearTimeout(retry);
    try {
      const db = await database();
      const keys = await db.getAllKeys("queue");
      store.setState({ pending: keys.length });
      for (const key of keys) {
        if (stopped || !navigator.onLine) break;
        const entry = syncOrderSchema.safeParse(await db.get("queue", key));
        if (!entry.success) continue;
        const response = await fetch("/api/k/orders/sync", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(entry.data),
          signal: AbortSignal.timeout(15000),
        });
        if (response.status === 401) store.getState().markUnpaired();
        if (response.ok && receipt.safeParse(await response.json()).success)
          await db.delete("queue", key);
      }
    } catch {
      // Lost acknowledgements are safe to replay with the original key.
    } finally {
      syncing = false;
      const remaining = await database()
        .then((db) => db.count("queue"))
        .catch(() => 0);
      store.setState({ pending: remaining });
      if (!stopped && remaining && navigator.onLine) {
        retry = window.setTimeout(sync, delay);
        delay = Math.min(delay * 2, 60000);
      } else delay = 1000;
    }
  }
  const resume = () => {
    void refresh();
    void sync();
  };
  const poll = window.setInterval(refresh, interval);
  const probe = window.setInterval(() => {
    if (!store.getState().online && navigator.onLine) resume();
  }, 30000);
  window.addEventListener("online", resume);
  window.addEventListener("offline", offline);
  window.addEventListener("shada-queued", sync);
  resume();
  return () => {
    stopped = true;
    clearInterval(poll);
    clearInterval(probe);
    clearTimeout(retry);
    window.removeEventListener("online", resume);
    window.removeEventListener("offline", offline);
    window.removeEventListener("shada-queued", sync);
  };
}

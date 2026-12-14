import { useCallback, useEffect, useRef, useState } from "react";
import { makerOrderFeed, type Product } from "@shada/shared";
import type { z } from "zod";
import type { Send } from "./Admin";

type Feed = z.infer<typeof makerOrderFeed>;
function chime(context: AudioContext | null) {
  navigator.vibrate?.([150, 80, 150]);
  if (context?.state !== "running") return;
  const tone = context.createOscillator(),
    volume = context.createGain(),
    now = context.currentTime;
  tone.frequency.setValueAtTime(660, now);
  tone.frequency.setValueAtTime(880, now + 0.13);
  volume.gain.setValueAtTime(0.15, now);
  volume.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
  tone.connect(volume).connect(context.destination);
  tone.start();
  tone.stop(now + 0.55);
}

export function Orders({
  makerId,
  send,
  products,
  audio,
}: {
  makerId: string;
  send: Send;
  products: Product[];
  audio: AudioContext | null;
}) {
  const [feed, setFeed] = useState<Feed>();
  const [notice, setNotice] = useState("");
  const [offline, setOffline] = useState(false);
  const [busy, setBusy] = useState(false);
  const known = useRef<Set<string> | null>(null);
  const generation = useRef(0);
  const path = "/orders/" + makerId;
  const refresh = useCallback(async () => {
    const seq = ++generation.current;
    try {
      const next = makerOrderFeed.parse(await send(path, undefined, "GET"));
      if (seq !== generation.current) return;
      const seen = known.current;
      if (
        seen &&
        (next.orders.some((o) => o.status === "pending" && !seen.has(o.id)) ||
          next.trials.some((t) => !seen.has(t.id)))
      )
        chime(audio);
      known.current = new Set([...next.orders, ...next.trials].map((o) => o.id));
      setFeed(next);
      setOffline(false);
    } catch {
      if (seq === generation.current) setOffline(true);
    }
  }, [send, path, audio]);
  useEffect(() => {
    const invalidate = () => {
      generation.current += 1;
    };
    const first = setTimeout(() => void refresh(), 0);
    const timer = setInterval(() => void refresh(), 5000);
    return () => {
      clearInterval(timer);
      clearTimeout(first);
      invalidate();
    };
  }, [refresh]);
  async function update(id: string, status: "ready" | "fulfilled") {
    setBusy(true);
    try {
      await send(path, { id, status });
      setNotice("");
    } catch {
      setNotice("Could not change this order. Check its current status.");
    } finally {
      await refresh();
      setBusy(false);
    }
  }
  async function alerts(enable: boolean) {
    setBusy(true);
    try {
      if (
        !("serviceWorker" in navigator) ||
        !("Notification" in window) ||
        !("PushManager" in window)
      )
        throw new Error();
      if (enable && (await Notification.requestPermission()) !== "granted") throw new Error();
      const reg = await navigator.serviceWorker.register("/maker-alerts.js", { scope: "/admin" });
      if (!reg.active) await navigator.serviceWorker.ready;
      const current = await reg.pushManager.getSubscription();
      if (enable && feed?.publicKey) {
        const sub =
          current ??
          (await reg.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: feed.publicKey,
          }));
        await send("/alerts/" + makerId, sub.toJSON(), "POST");
      } else if (current) {
        await send("/alerts/" + makerId, { remove: current.endpoint }, "POST");
      }
      setNotice(
        enable ? "Order alerts enabled for this stall." : "Order alerts off for this stall.",
      );
    } catch {
      setNotice("Check notification permissions and open the installed studio over HTTPS.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <p>Turn on alerts for product trials and orders on each device.</p>
      <p>Today in the UAE · Updates every 5 seconds</p>
      <p>
        On iPhone with iOS 16.4 or later, use Share → Add to Home Screen. Open the installed studio
        before enabling alerts.
      </p>
      <div className="studio-line">
        <button disabled={busy || !feed?.publicKey} onClick={() => void alerts(true)}>
          Turn on order alerts
        </button>
        <button
          className="muted"
          disabled={busy || !feed?.publicKey}
          onClick={() => void alerts(false)}
        >
          Turn off alerts
        </button>
      </div>
      {feed && !feed.publicKey && <p>Push is unavailable. Keep Orders open for live updates.</p>}
      <p aria-live="polite">{notice}</p>
      {feed && feed.trials.length > 0 && (
        <section aria-live="polite">
          <h2>Trial requests · Last 10 minutes</h2>
          {feed.trials.map((trial) => (
            <article className="studio-card" key={trial.id}>
              <h3>
                {products.find((p) => p.id === trial.product_id)?.name_en ?? "Unavailable product"}
              </h3>
              <p>
                {new Date(trial.created_at).toLocaleTimeString("en-GB", {
                  timeZone: "Asia/Dubai",
                  hour: "2-digit",
                  minute: "2-digit",
                })}{" "}
                · A visitor would like to try this at the counter.
              </p>
            </article>
          ))}
        </section>
      )}
      {offline ? (
        <p role="alert">Updates interrupted. Retrying…</p>
      ) : !feed ? (
        <p>Loading orders…</p>
      ) : feed.orders.length === 0 ? (
        <p>No orders yet today.</p>
      ) : null}
      {feed?.orders.map((o) => (
        <article key={o.id} className="studio-card">
          <h3>
            {o.local_order_no && o.local_order_no + " / "}
            {o.order_no} · AED {o.total_aed}
          </h3>
          <p>
            {new Date(o.created_at).toLocaleTimeString("en-GB", {
              timeZone: "Asia/Dubai",
              hour: "2-digit",
              minute: "2-digit",
            })}{" "}
            · {o.status}
          </p>
          <ul>
            {o.items.map((i) => (
              <li key={i.product_id}>
                {i.quantity} ×{" "}
                {products.find((p) => p.id === i.product_id)?.name_en ?? "Unavailable product"}
              </li>
            ))}
          </ul>
          <div className="studio-line">
            {o.status === "pending" && (
              <button disabled={busy || offline} onClick={() => void update(o.id, "ready")}>
                Ready
              </button>
            )}
            {["pending", "ready"].includes(o.status) && (
              <button disabled={busy || offline} onClick={() => void update(o.id, "fulfilled")}>
                Fulfilled
              </button>
            )}
          </div>
        </article>
      ))}
    </>
  );
}

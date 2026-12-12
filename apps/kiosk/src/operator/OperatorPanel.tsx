"use client";
import {
  operatorAction,
  operatorIdleMs,
  operatorOrders,
  type OperatorOrder,
  voiceModeSchema,
} from "@shada/shared";
import { useCallback, useEffect, useEffectEvent, useRef, useState } from "react";
import { z } from "zod";
import { useKiosk, useKioskStore } from "@/components/kiosk/KioskProvider";
import { isLocale } from "@/lib/locale";
import { snapshot } from "@/offline/storage";
import { useVoiceGuide } from "@/voice/VoiceGuide";
import styles from "./operator.module.css";

// Apply the operator's default on each new visit, without overriding visitor changes.
export function VoicePreset() {
  const guide = useVoiceGuide();
  const mode = useKioskStore((s) => s.operatorMode);
  const attract = useKioskStore((s) => s.view.name === "attract");
  const apply = useEffectEvent(() => guide?.selectMode(mode));
  useEffect(() => {
    apply();
  }, [attract, mode]);
  return null;
}
async function request(body: z.infer<typeof operatorAction>, token = "") {
  const r = await fetch("/api/operator", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: "Bearer " + token },
    body: JSON.stringify(body),
    cache: "no-store",
    signal: AbortSignal.timeout(10000),
  });
  const data: unknown = await r.json();
  if (!r.ok) throw new Error(z.object({ error: z.string() }).parse(data).error);
  return data;
}
type PanelProps = { open: boolean; setOpen: (open: boolean) => void };
export function OperatorPanel({ open, setOpen }: PanelProps) {
  const timer = useRef<number | undefined>(undefined);
  const cancel = () => clearTimeout(timer.current);
  useEffect(() => cancel, []);
  return (
    <>
      <button
        className={styles.corner}
        aria-label="Hold for operator panel"
        onContextMenu={(e) => e.preventDefault()}
        onPointerDown={(e) => {
          if (!e.isPrimary || e.button !== 0) return;
          cancel();
          timer.current = window.setTimeout(() => setOpen(true), 3000);
        }}
        onPointerUp={cancel}
        onPointerCancel={cancel}
        onPointerLeave={cancel}
        onKeyDown={(e) => {
          if (!e.repeat && e.key === "Enter")
            timer.current = window.setTimeout(() => setOpen(true), 3000);
        }}
        onKeyUp={cancel}
        onBlur={cancel}
      />
      {open && <Panel setOpen={setOpen} />}
    </>
  );
}

function Panel({ setOpen }: Pick<PanelProps, "setOpen">) {
  const [token, setToken] = useState("");
  const [error, setError] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const close = useCallback(() => {
    if (token) void request({ action: "close" }, token).catch(() => undefined);
    setOpen(false);
  }, [setOpen, token]);
  useEffect(() => {
    const el = dialog.current;
    el?.showModal();
    return () => el?.close();
  }, []);
  useEffect(() => {
    let timer: number,
      last = Date.now();
    function touch() {
      clearTimeout(timer);
      timer = window.setTimeout(close, operatorIdleMs);
      if (token && Date.now() - last > 1500) {
        last = Date.now();
        void request({ action: "touch" }, token).catch(close);
      }
    }
    touch();
    const el = dialog.current;
    const events = ["pointerdown", "keydown", "wheel", "input"];
    for (const event of events) el?.addEventListener(event, touch);
    return () => {
      clearTimeout(timer);
      for (const event of events) el?.removeEventListener(event, touch);
    };
  }, [close, token]);
  async function unlock(data: FormData) {
    try {
      const reply = await request({ action: "unlock", pin: String(data.get("pin")) });
      setToken(z.object({ token: z.uuid() }).parse(reply).token);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unlock failed");
    }
  }
  return (
    <dialog
      ref={dialog}
      dir="ltr"
      lang="en"
      aria-labelledby="panel-title"
      className={styles.panel}
      onCancel={close}
    >
      <header>
        <h2 id="panel-title">Operator panel</h2>
        <button onClick={close}>Close</button>
      </header>
      {token ? (
        <Dashboard token={token} />
      ) : (
        <form action={unlock}>
          <label>
            Operator PIN
            <input
              autoComplete="off"
              type="password"
              name="pin"
              inputMode="numeric"
              required
              maxLength={12}
            />
          </label>
          <button>Unlock</button>
          {error && <p role="alert">{error}</p>}
        </form>
      )}
    </dialog>
  );
}

function Light({ name, ok }: { name: string; ok: boolean | null }) {
  return (
    <span>
      <b style={{ color: ok === null ? "#74510a" : ok ? "#385c2a" : "#8e2a22" }}>●</b> {name} ·{" "}
      {ok === null ? "Checking" : ok ? "Ready" : "Unavailable"}
    </span>
  );
}

function Dashboard({ token }: { token: string }) {
  const { store, visit } = useKiosk();
  const { pending, voiceEnabled, operatorMode, languageLock } = useKioskStore((s) => s);
  const [orders, setOrders] = useState<OperatorOrder[]>([]);
  const [message, setMessage] = useState("");
  const [api, setApi] = useState<boolean | null>(null);
  const [voice, setVoice] = useState<boolean | null>(null);
  const [cache, setCache] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const load = useCallback(
    async (decision?: { id: string; status: "fulfilled" | "cancelled" }) => {
      setBusy(true);
      setMessage("");
      try {
        const result = await request(
          decision ? { action: "decide", ...decision } : { action: "refresh" },
          token,
        );
        setOrders(operatorOrders.parse(result));
        setApi(true);
      } catch (e) {
        setApi(false);
        setMessage(e instanceof Error ? e.message : "Orders unavailable");
      } finally {
        setBusy(false);
      }
    },
    [token],
  );
  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    void Promise.all([snapshot("en"), snapshot("ar")])
      .then(() => setCache(!!navigator.serviceWorker?.controller))
      .catch(() => setCache(false));
    void fetch("/api/k/realtime/health", { cache: "no-store", signal: AbortSignal.timeout(11000) })
      .then((r) => r.json())
      .then((data) => setVoice(z.object({ ok: z.boolean() }).parse(data).ok))
      .catch(() => setVoice(false));
    return () => clearTimeout(timer);
  }, [load]);
  return (
    <>
      <section>
        <Light name="API" ok={api} />
        <Light name="Voice" ok={voice} />
        <Light name="Offline cache" ok={cache} />
        <strong>Waiting to sync · {pending}</strong>
      </section>
      <section>
        <button
          onClick={() => {
            visit.end();
            setMessage("Visit reset.");
          }}
        >
          Reset session
        </button>
        <label>
          Language lock
          <select
            value={languageLock ?? "auto"}
            onChange={(e) => {
              const value = e.target.value;
              const lock = isLocale(value) ? value : null;
              store.setState({ languageLock: lock });
              if (lock) void visit.switchLanguage(lock);
            }}
          >
            <option value="auto">Auto</option>
            <option value="en">EN</option>
            <option value="ar">AR</option>
          </select>
        </label>
        <label>
          <input
            type="checkbox"
            checked={voiceEnabled}
            onChange={(e) => store.setState({ voiceEnabled: e.target.checked })}
          />{" "}
          Voice enabled
        </label>
        <label>
          Sound mode
          <select
            value={operatorMode}
            onChange={(e) =>
              store.setState({ operatorMode: voiceModeSchema.parse(e.target.value) })
            }
          >
            <option value="push_to_talk">Souq</option>
            <option value="quiet">Quiet</option>
          </select>
        </label>
      </section>
      <header>
        <h3>Today’s orders · UAE</h3>
        <button disabled={busy} onClick={() => void load()}>
          Refresh
        </button>
      </header>
      <p role="status">{message}</p>
      {api && orders.length === 0 && <p>No orders yet on this screen.</p>}
      {orders.map((o) => (
        <article key={o.id}>
          <div>
            <strong>
              {o.local_order_no ? o.local_order_no + " / " : ""}
              {o.order_no} · {o.makers.display_name_en}
            </strong>
            <p>
              {o.items.reduce((sum, i) => sum + i.quantity, 0)} items · AED {o.total_aed} ·{" "}
              {o.status}
            </p>
          </div>
          {o.status === "pending" && (
            <>
              <button disabled={busy} onClick={() => void load({ id: o.id, status: "fulfilled" })}>
                Fulfil
              </button>
              <button
                disabled={busy}
                onClick={() => {
                  if (window.confirm("Cancel " + o.order_no + "?"))
                    void load({ id: o.id, status: "cancelled" });
                }}
              >
                Cancel
              </button>
            </>
          )}
        </article>
      ))}
    </>
  );
}

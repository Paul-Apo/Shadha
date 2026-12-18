"use client";

import { CamelRandom, ThreeCamelEngine, seededRandom, type CamelHandle } from "@shada/camel";
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { startPresenceCamera, type CameraStatus } from "@/presence/detector";
import { closest, type Face } from "@/presence/geometry";
import { welcome } from "@/presence/welcome";
import { createPresenceMachine, type PresenceState } from "@/presence/machine";
import {
  DEFAULT_PRESENCE,
  parsePresenceSettings,
  savePresenceSettings,
  savedPresenceSettings,
  type PresenceSettings,
} from "@/presence/settings";

type NumberKey = Exclude<keyof PresenceSettings, "mirror">;

const SLIDERS: Array<{ key: NumberKey; label: string; min: number; max: number; step: number }> = [
  { key: "nearSize", label: "Near: face width (share of frame)", min: 0.05, max: 0.4, step: 0.01 },
  {
    key: "facingMax",
    label: "Facing: max nose offset (eye widths)",
    min: 0.1,
    max: 0.8,
    step: 0.05,
  },
  { key: "dwellMs", label: "Stop for (ms) before inviting", min: 500, max: 5000, step: 100 },
  { key: "maxDrift", label: "Walking past: max drift (share)", min: 0.05, max: 0.5, step: 0.01 },
  { key: "graceMs", label: "Forgive gaps up to (ms)", min: 0, max: 2000, step: 100 },
  { key: "leaveMs", label: "Goodbye after gone for (ms)", min: 2000, max: 30_000, step: 500 },
  { key: "cooldownMs", label: "Cooldown after a visit (ms)", min: 0, max: 60_000, step: 1000 },
  { key: "fps", label: "Detections per second", min: 1, max: 15, step: 1 },
  { key: "minConfidence", label: "Detector confidence", min: 0.3, max: 0.9, step: 0.05 },
];

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex justify-between gap-4 type-body">
      <span className="text-ink-muted">{label}</span>
      <strong data-testid={"eyes-" + label.toLowerCase().replace(/\W+/g, "-")}>{children}</strong>
    </div>
  );
}

/** Draws this frame's faces over the camera picture: the closest in bronze. Never saved. */
function draw(canvas: HTMLCanvasElement | null, faces: readonly Face[]) {
  const ctx = canvas?.getContext("2d");
  if (!canvas || !ctx) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const near = closest(faces);
  for (const f of faces) {
    const style = getComputedStyle(canvas);
    ctx.strokeStyle = style.getPropertyValue(f === near ? "--color-bronze" : "--color-ink-muted");
    ctx.lineWidth = 3;
    const { left, top, width, height } = f.box;
    ctx.strokeRect(
      left * canvas.width,
      top * canvas.height,
      width * canvas.width,
      height * canvas.height,
    );
    ctx.fillStyle = ctx.strokeStyle;
    ctx.font = "14px sans-serif";
    ctx.fillText(
      `size ${f.size.toFixed(2)} · turn ${f.turn.toFixed(2)}`,
      left * canvas.width,
      Math.max(14, top * canvas.height - 4),
    );
  }
}

const noSubscribe = () => () => {};

/** Camera presence, live: the detections, the state machine and the camel following along. */
export function EyesLab() {
  // Tuning saved on this screen, until the sliders change it.
  const stored = useSyncExternalStore(noSubscribe, savedPresenceSettings, () => null);
  // ?camel=off leaves the 3D camel out (headless browser tests draw WebGL very slowly).
  const showCamel = useSyncExternalStore(
    noSubscribe,
    () => new URLSearchParams(window.location.search).get("camel") !== "off",
    () => true,
  );
  const [edited, setSettings] = useState<PresenceSettings | null>(null);
  const settings = edited ?? parsePresenceSettings(stored);
  const [running, setRunning] = useState(false);
  const [status, setStatus] = useState<CameraStatus>("off");
  const [state, setState] = useState<PresenceState | null>(null);
  const [log, setLog] = useState<string[]>([]);
  const [cost, setCost] = useState<number | null>(null);
  const [visiting, setVisiting] = useState(false);
  const [saved, setSaved] = useState(false);
  const [random] = useState(() => seededRandom(1));
  const live = useRef({ settings, visiting });
  const holder = useRef<HTMLDivElement>(null);
  const overlay = useRef<HTMLCanvasElement>(null);
  const camel = useRef<CamelHandle>(null);

  useEffect(() => {
    live.current = { settings, visiting };
  });

  useEffect(() => {
    if (!running) return;
    const video = holder.current;
    const canvas = overlay.current;
    const machine = createPresenceMachine(live.current.settings);
    const started = performance.now();
    const recent: number[] = [];
    let cancelWelcome = () => {};
    const stop = startPresenceCamera({
      settings: () => live.current.settings,
      onStatus: setStatus,
      onVideo: (video) => {
        video.className = "block h-full w-full object-contain";
        holder.current?.replaceChildren(video);
      },
      onFaces: (faces, now, ms) => {
        recent.push(ms);
        if (recent.length > 30) recent.shift();
        setCost([...recent].sort((a, b) => a - b)[Math.floor(recent.length / 2)] ?? null);
        machine.setSettings(live.current.settings);
        const next = machine.step({
          now,
          faces,
          visiting: live.current.visiting,
          listening: false,
        });
        draw(overlay.current, faces);
        setState(next);
        for (const event of next.events) {
          const at = ((now - started) / 1000).toFixed(1) + " s";
          setLog((l) => [`${at} · ${event}`, ...l].slice(0, 8));
          if (event === "notice") {
            // Same welcome as the kiosk: notice, bow, then the visit opens.
            cancelWelcome();
            cancelWelcome = welcome({
              notice: () => camel.current?.notice(),
              bow: () => camel.current?.bow(),
              start: () => setVisiting(true),
              stillWaiting: () => !live.current.visiting,
            });
          }
        }
      },
    });
    return () => {
      stop();
      cancelWelcome();
      video?.replaceChildren();
      draw(canvas, []);
      setState(null);
    };
  }, [running]);

  const set = (key: keyof PresenceSettings, value: number | boolean) => {
    setSaved(false);
    setSettings({ ...settings, [key]: value });
  };

  return (
    <CamelRandom.Provider value={random}>
      <div className="grid grid-cols-[minmax(0,3fr)_minmax(0,2fr)] gap-6">
        <section className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              className="min-h-8 rounded-round bg-ink px-4 type-body text-on-bronze"
              onClick={() => setRunning((r) => !r)}
            >
              {running ? "Stop camera" : "Start camera"}
            </button>
            <label className="flex items-center gap-2 type-body">
              <input
                type="checkbox"
                checked={visiting}
                onChange={(e) => setVisiting(e.target.checked)}
              />
              Visit open (opens on notice; untick to end it and start the cooldown)
            </label>
          </div>
          <div className="relative aspect-[4/3] w-full overflow-hidden bg-sunken">
            <div ref={holder} className="absolute inset-0" />
            <canvas
              ref={overlay}
              width={640}
              height={480}
              className="pointer-events-none absolute inset-0 h-full w-full"
            />
            {!running && (
              <p className="absolute inset-0 grid place-items-center type-body text-ink-muted">
                Camera off
              </p>
            )}
          </div>
          <div className="grid grid-cols-2 gap-x-8 gap-y-1">
            <Row label="Camera">{status}</Row>
            <Row label="Detection cost">
              {cost === null ? "—" : `${cost.toFixed(1)} ms/frame (median)`}
            </Row>
            <Row label="Phase">{state?.phase ?? "—"}</Row>
            <Row label="Present">{state ? (state.present ? "yes" : "no") : "—"}</Row>
            <Row label="Distance (face width)">{state?.tracked?.size.toFixed(2) ?? "—"}</Row>
            <Row label="Turn">{state?.tracked?.turn.toFixed(2) ?? "—"}</Row>
            <Row label="Dwell">{state ? `${Math.round(state.dwellMs)} ms` : "—"}</Row>
            <Row label="Look at">
              {state?.lookAt
                ? `${state.lookAt.x.toFixed(2)}, ${state.lookAt.y.toFixed(2)}`
                : "ahead"}
            </Row>
          </div>
          <ol className="type-body text-ink-muted" aria-label="Events">
            {log.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ol>
        </section>
        <section className="flex flex-col gap-3">
          <div className="relative h-90 overflow-hidden bg-surface hairline border-line">
            {showCamel && (
              <ThreeCamelEngine
                ref={camel}
                emotion="idle"
                isListening={false}
                isTalking={false}
                mouthOpen={0}
                lookAt={state?.lookAt ?? undefined}
                size="100%"
              />
            )}
          </div>
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 type-label text-ink-muted">Thresholds</legend>
            {SLIDERS.map(({ key, label, min, max, step }) => (
              <label key={key} className="flex flex-col type-body">
                <span className="flex justify-between">
                  {label} <strong>{settings[key]}</strong>
                </span>
                <input
                  type="range"
                  min={min}
                  max={max}
                  step={step}
                  value={settings[key]}
                  onChange={(e) => set(key, Number(e.target.value))}
                />
              </label>
            ))}
            <label className="flex items-center gap-2 type-body">
              <input
                type="checkbox"
                checked={settings.mirror}
                onChange={(e) => set("mirror", e.target.checked)}
              />
              Camera already mirrors its picture
            </label>
          </fieldset>
          <div className="flex gap-3">
            <button
              type="button"
              className="min-h-8 rounded-round bg-ink px-4 type-body text-on-bronze"
              onClick={() => {
                savePresenceSettings(settings);
                setSaved(true);
              }}
            >
              Save for this screen
            </button>
            <button
              type="button"
              className="min-h-8 rounded-round hairline border-ink px-4 type-body"
              onClick={() => {
                setSaved(false);
                setSettings(DEFAULT_PRESENCE);
              }}
            >
              Defaults
            </button>
            {saved && (
              <span className="type-body text-ink-muted">
                Saved. The kiosk uses it after a reload.
              </span>
            )}
          </div>
        </section>
      </div>
    </CamelRandom.Provider>
  );
}

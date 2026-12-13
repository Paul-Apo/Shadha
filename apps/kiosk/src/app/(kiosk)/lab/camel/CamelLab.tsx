"use client";

import { EMOTIONS, type Emotion } from "@shada/shared";
import {
  CAMEL_ENGINE,
  CamelRandom,
  MotionCamel,
  RiveCamelEngine,
  ThreeCamelEngine,
  TRIGGERS,
  createFakeSpeech,
  seededRandom,
  useAudioLevel,
  type CamelHandle,
  type CamelProps,
  type RiveCamelStatus,
} from "@shada/camel";
import { cx } from "@shada/ui";
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";

type MouthSource = "slider" | "fake" | "mic";

const noSubscribe = () => () => {};

function Toggle({
  on,
  onClick,
  children,
}: {
  on: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className="min-h-6 rounded-round hairline border-ink px-2.5 type-body capitalize aria-pressed:bg-ink aria-pressed:text-on-bronze"
    >
      {children}
    </button>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="flex flex-col gap-1.5">
      <legend className="mb-1 type-label text-ink-muted">{title}</legend>
      <div className="flex flex-wrap gap-1.5">{children}</div>
    </fieldset>
  );
}

/** Fake speech: a speech-like loudness pattern, sampled every frame. */
function useFakeSpeech(active: boolean): number {
  const [level, setLevel] = useState(0);
  useEffect(() => {
    if (!active) return;
    const speak = createFakeSpeech(seededRandom(7));
    const start = performance.now();
    let frame = requestAnimationFrame(function tick(now) {
      setLevel(speak(now - start));
      frame = requestAnimationFrame(tick);
    });
    return () => {
      cancelAnimationFrame(frame);
      setLevel(0);
    };
  }, [active]);
  return level;
}

const RIVE_STATUS: Record<RiveCamelStatus, string> = {
  loading: "loading…",
  rive: "live",
  fallback: "unavailable, showing the Motion camel",
};

/** What the Rive camel is showing, read from its data-camel-engine attribute. */
function useRiveStatus(): [(el: HTMLDivElement | null) => void, RiveCamelStatus | null] {
  const [el, setEl] = useState<HTMLDivElement | null>(null);
  const [status, setStatus] = useState<RiveCamelStatus | null>(null);
  useEffect(() => {
    if (!el) return;
    const read = () => {
      const value = el.querySelector("[data-camel-engine]")?.getAttribute("data-camel-engine");
      setStatus(value === "loading" || value === "rive" || value === "fallback" ? value : null);
    };
    read();
    const observer = new MutationObserver(read);
    observer.observe(el, { subtree: true, childList: true, attributes: true });
    return () => observer.disconnect();
  }, [el]);
  return [setEl, status];
}

function Stage({
  label,
  testId,
  status,
  tall,
  children,
}: {
  label: string;
  testId: string;
  status?: string;
  tall?: boolean;
  children: ReactNode;
}) {
  return (
    <figure className="flex flex-col gap-1">
      <figcaption className="type-label text-ink-muted">
        {label}
        {status ? <span className="ms-1.5 type-caption">({status})</span> : null}
      </figcaption>
      <div
        className={cx(
          "relative flex items-end justify-center overflow-hidden bg-surface hairline border-line",
          tall ? "h-150" : "h-95",
        )}
        data-testid={testId}
      >
        {children}
      </div>
    </figure>
  );
}

/** The Motion and Rive camels side by side, driven by the same controls. */
export function CamelLab() {
  const three = useRef<CamelHandle>(null);
  const motion = useRef<CamelHandle>(null);
  const rive = useRef<CamelHandle>(null);
  const [riveBox, riveStatus] = useRiveStatus();
  const [random] = useState(() => seededRandom(1));
  const [emotion, setEmotion] = useState<Emotion>("idle");
  const [listening, setListening] = useState(false);
  const [talking, setTalking] = useState(false);
  const [slider, setSlider] = useState(0);
  const [source, setSource] = useState<MouthSource>("slider");
  const [mic, setMic] = useState<MediaStream | null>(null);
  const [micError, setMicError] = useState<string | null>(null);
  const fake = useFakeSpeech(source === "fake");
  const micLevel = useAudioLevel(source === "mic" ? mic : null);
  const mouthOpen = source === "fake" ? fake : source === "mic" ? micLevel : slider;
  // The 3D camel shows when it is the kiosk's engine, or with ?three; ?slow=8 runs its clock 8x
  // slower, for frame-by-frame review captures.
  const query = useSyncExternalStore(
    noSubscribe,
    () => window.location.search,
    () => "",
  );
  const params = new URLSearchParams(query);
  const showThree = CAMEL_ENGINE === "three" || params.has("three");
  const slow = Number(params.get("slow")) || 1;

  const camelProps: CamelProps = {
    emotion,
    isListening: listening,
    isTalking: talking,
    mouthOpen,
    size: 720,
  };

  useEffect(() => () => mic?.getTracks().forEach((t) => t.stop()), [mic]);

  async function toggleMic() {
    if (source === "mic") {
      setSource("slider");
      setTalking(false);
      return;
    }
    try {
      const stream = mic ?? (await navigator.mediaDevices.getUserMedia({ audio: true }));
      setMic(stream);
      setMicError(null);
      setSource("mic");
      setTalking(true);
    } catch {
      setMicError("Microphone not available");
    }
  }

  return (
    <CamelRandom.Provider value={random}>
      <section className="flex flex-col gap-4">
        {showThree ? (
          <Stage label="3D" testId="three-camel" tall>
            <ThreeCamelEngine ref={three} {...camelProps} size="100%" timeScale={slow} />
          </Stage>
        ) : null}
        <div className="grid grid-cols-2 gap-3">
          <Stage label="Motion" testId="live-camel">
            <MotionCamel ref={motion} {...camelProps} />
          </Stage>
          <Stage
            label="Rive"
            testId="rive-camel"
            status={riveStatus ? RIVE_STATUS[riveStatus] : undefined}
          >
            <div ref={riveBox} className="contents" data-rive-status={riveStatus ?? ""}>
              <RiveCamelEngine ref={rive} {...camelProps} />
            </div>
          </Stage>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <Group title="Emotion">
            {EMOTIONS.map((e) => (
              <Toggle key={e} on={emotion === e} onClick={() => setEmotion(e)}>
                {e}
              </Toggle>
            ))}
          </Group>
          <Group title="Triggers">
            {TRIGGERS.map((t) => (
              <Toggle
                key={t}
                on={false}
                onClick={() => {
                  three.current?.[t]();
                  motion.current?.[t]();
                  rive.current?.[t]();
                }}
              >
                {t}
              </Toggle>
            ))}
          </Group>
          <Group title="State">
            <Toggle on={listening} onClick={() => setListening((x) => !x)}>
              listening
            </Toggle>
            <Toggle on={talking} onClick={() => setTalking((x) => !x)}>
              talking
            </Toggle>
          </Group>
          <Group title="Mouth">
            <label className="flex w-full items-center gap-2 type-body">
              mouthOpen
              <input
                type="range"
                min={0}
                max={100}
                value={mouthOpen}
                disabled={source !== "slider"}
                onChange={(e) => setSlider(Number(e.target.value))}
                className="flex-1 accent-bronze"
              />
              <output className="w-6 text-end lining-nums">{mouthOpen}</output>
            </label>
            <Toggle
              on={source === "fake"}
              onClick={() => {
                const next = source === "fake" ? "slider" : "fake";
                setSource(next);
                setTalking(next === "fake");
              }}
            >
              fake speech
            </Toggle>
            <Toggle on={source === "mic"} onClick={() => void toggleMic()}>
              mic lip-sync test
            </Toggle>
            {micError ? <p role="alert">{micError}</p> : null}
          </Group>
        </div>
      </section>
    </CamelRandom.Provider>
  );
}

"use client";

import type { CamelLookAt } from "@shada/camel";
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { createStore, type StoreApi } from "zustand/vanilla";
import { useVisitMusic } from "@/components/kiosk/VisitMusic";
import { useKiosk, useKioskStore } from "@/components/kiosk/KioskProvider";
import { useCamelDirection } from "@/components/kiosk/use-camel-director";
import { translate } from "@/i18n";
import { useT } from "@/i18n/use-t";
import { useVoiceGuide } from "@/voice/VoiceGuide";
import { startPresenceCamera, type CameraStatus } from "./detector";
import { createPresenceMachine } from "./machine";
import { loadPresenceSettings } from "./settings";

interface PresenceContext {
  status: CameraStatus;
  /** Where the camel should look; updated up to 10 times a second, outside React's state. */
  look: StoreApi<{ lookAt: CamelLookAt | null }>;
}

const Context = createContext<PresenceContext | null>(null);

/**
 * Camera presence, when the operator turns it on: the camel notices someone who stops in front of
 * the stall and invites them in, follows them with its head while they talk, and says goodbye if
 * they leave. Only positions and sizes are used, in memory; nothing is recorded or sent.
 */
export function Presence({ children }: { children: ReactNode }) {
  const { store, visit } = useKiosk();
  const enabled = useKioskStore((s) => s.cameraEnabled);
  const guide = useVoiceGuide();
  const music = useVisitMusic();
  const director = useCamelDirection();
  const [status, setStatus] = useState<CameraStatus>("off");
  const look = useMemo(
    () => createStore<{ lookAt: CamelLookAt | null }>()(() => ({ lookAt: null })),
    [],
  );
  // The camera loop reads these without restarting when they change.
  const live = useRef({ guide, music, director });
  useEffect(() => {
    live.current = { guide, music, director };
  });

  useEffect(() => {
    if (!enabled) return;
    const settings = loadPresenceSettings();
    const machine = createPresenceMachine(settings);
    const stop = startPresenceCamera({
      settings: () => settings,
      onStatus: setStatus,
      onFaces: (faces, now) => {
        const kiosk = store.getState();
        const { guide, music, director } = live.current;
        const state = machine.step({
          now,
          faces,
          visiting: kiosk.view.name !== "attract",
          listening: guide?.phase === "listening",
        });
        const prev = look.getState().lookAt;
        if (prev?.x !== state.lookAt?.x || prev?.y !== state.lookAt?.y)
          look.setState({ lookAt: state.lookAt });
        for (const event of state.events) {
          if (event === "notice" && kiosk.view.name === "attract") {
            // Ears up, a blink and a turn of the head, then the visit starts as a tap would:
            // the camel's opening line is the invitation.
            director?.notice();
            music?.start();
            void visit.start();
          }
          if (event === "goodbye" && guide?.status === "connected") {
            guide.announce(translate(kiosk.language, "camera.goodbye"), false);
          }
        }
      },
    });
    return () => {
      stop();
      look.setState({ lookAt: null });
    };
  }, [enabled, store, visit, look]);

  const value = useMemo(() => ({ status, look }), [status, look]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

const noLook = () => null;
const noSubscribe = () => () => {};

/** Where the camel should look, or undefined when nobody is being followed. */
export function usePresenceLookAt(): CamelLookAt | undefined {
  const presence = useContext(Context);
  const lookAt = useSyncExternalStore(
    presence?.look.subscribe ?? noSubscribe,
    () => presence?.look.getState().lookAt ?? null,
    noLook,
  );
  return lookAt ?? undefined;
}

/** The visible promise, whenever the camera is on. */
export function CameraNote() {
  const presence = useContext(Context);
  const enabled = useKioskStore((s) => s.cameraEnabled);
  const t = useT();
  if (!enabled || !presence || !["starting", "running"].includes(presence.status)) return null;
  return (
    <p
      data-testid="camera-note"
      className="pointer-events-none absolute end-6 bottom-3 z-10 max-w-[44rem] rounded-sm bg-canvas/85 px-3 py-1 text-end type-caption text-ink-muted"
    >
      {t("camera.note")}
    </p>
  );
}

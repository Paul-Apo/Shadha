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
import { useKiosk } from "@/components/kiosk/KioskProvider";
import { useCamelDirection } from "@/components/kiosk/use-camel-director";
import { translate } from "@/i18n";
import { useVoiceGuide } from "@/voice/VoiceGuide";
import { startPresenceCamera, type CameraStatus } from "./detector";
import { welcome } from "./welcome";
import { createPresenceMachine } from "./machine";
import { loadPresenceSettings } from "./settings";

interface PresenceContext {
  status: CameraStatus;
  /** Where the camel should look; updated up to 10 times a second, outside React's state. */
  look: StoreApi<{ lookAt: CamelLookAt | null }>;
}

const Context = createContext<PresenceContext | null>(null);

/**
 * Camera presence, whenever a camera is connected and allowed: the camel notices someone who stops in front of
 * the stall and invites them in, follows them with its head while they talk, and says goodbye if
 * they leave. Only positions and sizes are used, in memory; nothing is recorded or sent.
 */
export function Presence({ children }: { children: ReactNode }) {
  const { store, visit } = useKiosk();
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
    const settings = loadPresenceSettings();
    const machine = createPresenceMachine(settings);
    let cancelWelcome = () => {};
    const stop = startPresenceCamera({
      settings: () => settings,
      onStatus: setStatus,
      onFaces: (faces, now) => {
        const kiosk = store.getState();
        const { guide, director } = live.current;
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
            // Ears up and a turn of the head, a bow in respect, then the visit starts as a tap
            // would: the camel's opening line is the invitation.
            cancelWelcome();
            cancelWelcome = welcome({
              notice: () => director?.notice(),
              bow: () => live.current.director?.bow(),
              start: () => {
                live.current.music?.start();
                void visit.start();
              },
              stillWaiting: () => store.getState().view.name === "attract",
            });
          }
          if (event === "goodbye" && guide?.status === "connected") {
            guide.announce(translate(kiosk.language, "camera.goodbye"), false);
          }
        }
      },
    });
    return () => {
      stop();
      cancelWelcome();
      look.setState({ lookAt: null });
    };
  }, [store, visit, look]);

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

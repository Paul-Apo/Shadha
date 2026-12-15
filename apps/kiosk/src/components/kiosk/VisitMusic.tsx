"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { Chip } from "@shada/ui";
import { useT } from "@/i18n/use-t";
import { useVoiceGuide } from "@/voice/VoiceGuide";
import { useKiosk } from "./KioskProvider";
import { playWaltz } from "./waltz";

const Music = createContext<{ start: () => void; toggle: () => void; playing: boolean } | null>(
  null,
);
export function useVisitMusic() {
  return useContext(Music);
}

export function VisitMusic({ children }: { children: ReactNode }) {
  const { store } = useKiosk();
  const guide = useVoiceGuide();
  const mic =
    guide?.phase === "listening" || (guide?.mode === "quiet" && guide.status === "connected");
  const gain = mic ? 0 : guide?.phase === "speaking" || guide?.phase === "thinking" ? 0.014 : 0.105;
  const player = useRef<ReturnType<typeof playWaltz> | null>(null);
  const [playing, setPlaying] = useState(false);
  function stop() {
    player.current?.stop();
    player.current = null;
    setPlaying(false);
  }
  function start() {
    if (player.current || typeof AudioContext === "undefined") return;
    try {
      player.current = playWaltz();
      setPlaying(true);
    } catch {
      // A browser with audio disabled can still run the kiosk.
    }
  }
  useEffect(() => {
    return store.subscribe(({ view }) => {
      if (player.current && ["attract", "handoff", "keepsake"].includes(view.name)) stop();
    });
  }, [store]);
  useEffect(() => {
    if (!playing) return;
    const update = () => player.current?.volume(document.hidden ? 0 : gain);
    update();
    document.addEventListener("visibilitychange", update);
    return () => document.removeEventListener("visibilitychange", update);
  }, [playing, gain]);
  useEffect(
    () => () => {
      player.current?.stop();
      player.current = null;
    },
    [],
  );
  return (
    <Music.Provider value={{ start, playing, toggle: playing ? stop : start }}>
      {children}
    </Music.Provider>
  );
}

export function MusicButton() {
  const music = useVisitMusic();
  const t = useT();
  if (!music || typeof AudioContext === "undefined") return null;
  return (
    <Chip selected={music.playing} aria-label={t("music.label")} onClick={music.toggle}>
      <span aria-hidden="true">
        {music.playing ? "♫" : "♩"} {t(music.playing ? "music.on" : "music.off")}
      </span>
    </Chip>
  );
}

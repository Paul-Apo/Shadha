"use client";

import {
  clearMatch,
  quietReply,
  catalogAnswer,
  privateRecipeReply,
  budgetRequest,
  startTour,
  budgetReply,
  pairingRequest,
  pairingReply,
  looksLikeGlossaryEcho,
} from "@shada/shared";
import type { Emotion, VoiceMode } from "@shada/shared";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { translate } from "@/i18n";
import { languageChoice } from "@/lib/language-choice";
import { useKiosk } from "@/components/kiosk/KioskProvider";
import { VOICE_ACTIVITY_EVENT } from "./activity";
import { voiceApi, VoiceRequestError } from "./api";
import { reactToRequest } from "./reaction";
import { showSpokenProducts } from "./spoken-products";
import { prepareNarration } from "./narration";
import { createStoryOffer } from "./story-offer";
import { directTrial } from "./trial";
import { confirmsCollection, requestsCheckout } from "./collection";
import { dispatchVoiceTool } from "./dispatcher";
import { createPushToTalk, PTT_KEY, type Phase } from "./push-to-talk";
import { connectRealtime } from "./realtime";

/** Turns kept on screen during a visit. */
const SHOWN_TURNS = 30;
/** Earlier turns sent with a typed question, as before. */
const CONTEXT_TURNS = 3;

export function microphoneAllowed(): boolean {
  return window.isSecureContext && typeof navigator.mediaDevices?.getUserMedia === "function";
}

export interface Exchange {
  id: string;
  heard: string;
  saying: string;
  outputId?: string;
}

type GuideStatus = "off" | "connecting" | "connected" | "text";

interface Guide {
  exchanges: Exchange[];
  phase: Phase;
  status: GuideStatus;
  mode: VoiceMode;
  stream: MediaStream | null;
  /** The visitor's microphone while voice is connected, for the level meter. */
  mic: MediaStream | null;
  notice: "permission" | "unavailable" | "insecure" | "expired" | "textError" | null;
  press(source: string): void;
  release(source: string): void;
  selectMode(mode: VoiceMode): void;
  announce(reply: string, opening: boolean, storyId?: string): void;
  sendText(text: string): Promise<boolean>;
}

const Context = createContext<Guide | null>(null);
const clip = (text: string) => text.slice(0, 1200);

export function VoiceGuide({
  children,
  express,
}: {
  children: ReactNode;
  express: (emotion: Emotion, trigger?: "greet" | "hop" | "bow") => void;
}) {
  const kiosk = useKiosk();
  const { store, visit } = kiosk;
  const [storyOffer] = useState(() => createStoryOffer(store));
  const [ptt] = useState(() => createPushToTalk());
  const [status, setStatus] = useState<GuideStatus>("off");
  const [mode, setMode] = useState<VoiceMode>("push_to_talk");
  const [phase, setPhase] = useState<Phase>("ready");
  const [exchanges, setExchanges] = useState<Exchange[]>([]);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [mic, setMic] = useState<MediaStream | null>(null);
  const [notice, setNotice] = useState<Guide["notice"]>(null);
  const connection = useRef<ReturnType<typeof connectRealtime> | null>(null);
  // A visitor's choice during the greeting should be heard as soon as the camel finishes.
  const requestedLine = useRef<{
    text: string;
    view: ReturnType<typeof store.getState>["view"];
  } | null>(null);
  const work = useRef<AbortController | null>(null);
  const budgetUntil = useRef<number | null>(null);
  const budgetTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const history = useRef<Exchange[]>([]);
  const speech = useRef({ id: "", line: "" });
  const turnPicks = useRef<string[]>([]);
  const publish = useCallback((next: Exchange[]) => {
    // The whole visit stays on screen; only the last few turns go back to the model.
    history.current = next.slice(-SHOWN_TURNS);
    setExchanges(history.current);
  }, []);

  const askAfterStory = useCallback(() => {
    storyOffer.wait((line) => {
      if (ptt.held() || ptt.phase() !== "ready" || work.current) return;
      publish([
        ...history.current,
        { id: "offer-" + crypto.randomUUID(), heard: "", saying: line, outputId: "offer" },
      ]);
      connection.current?.announce(line);
    });
  }, [ptt, publish, storyOffer]);

  const acceptOffer = useCallback(
    async (productId: string, sessionId: string, signal: AbortSignal) => {
      const result = await dispatchVoiceTool(
        kiosk,
        sessionId,
        { name: "add_to_basket", arguments: { id: productId, qty: 1 } },
        signal,
        express,
      );
      const ar = store.getState().language === "ar";
      return result && typeof result === "object" && "added" in result
        ? ar
          ? "تمت الإضافة للسلة."
          : "Added to your basket."
        : ar
          ? "تعذّرت الإضافة."
          : "I couldn’t add that item.";
    },
    [kiosk, store, express],
  );

  const closeConnection = useCallback(() => {
    requestedLine.current = null;
    connection.current?.close();
    connection.current = null;
    ptt.clear();
    ptt.setPhase("ready");
    setPhase("ready");
  }, [ptt]);

  const expire = useCallback(() => {
    closeConnection();
    setStatus("text");
    setNotice("expired");
  }, [closeConnection]);

  useEffect(() => {
    const unsubscribe = store.subscribe((current, previous) => {
      if (
        current.language !== previous.language ||
        current.basketOpen ||
        current.basket !== previous.basket ||
        current.trials !== previous.trials ||
        (current.view !== previous.view && current.view.name !== "conversation")
      )
        storyOffer.clear();
      if (
        current.view.name === "attract" ||
        current.view.name === "handoff" ||
        current.view.name === "keepsake"
      ) {
        if (current.view.name === previous.view.name) return;
        work.current?.abort();
        clearTimeout(budgetTimer.current);
        budgetUntil.current = null;
        if (
          current.view.name === "handoff" &&
          current.view.checkout.recapUrl &&
          connection.current
        ) {
          requestedLine.current = null;
          connection.current.finish(translate(current.language, "counter.spoken"));
          ptt.clear();
          ptt.setPhase("ready");
          setPhase("ready");
        } else closeConnection();
        setStatus("off");
        setMode("push_to_talk");
        setNotice(null);
        storyOffer.reset();
        speech.current = { id: "", line: "" };
        turnPicks.current = [];
        publish([]);
      } else if (current.language !== previous.language && current.languageSource === "manual") {
        // A manual language change starts a new call with the selected language.
        work.current?.abort();
        closeConnection();
        setStatus("off");
        setNotice(null);
      }
    });
    return () => {
      unsubscribe();
      storyOffer.clear();
      work.current?.abort();
      clearTimeout(budgetTimer.current);
      closeConnection();
    };
  }, [store, closeConnection, publish, ptt, storyOffer]);

  const onCaption = useCallback<Parameters<typeof connectRealtime>[0]["onCaption"]>(
    (side, id, raw, final) => {
      if (side === "saying") {
        const previous = speech.current;
        const line = clip(final || id !== previous.id ? raw : previous.line + raw);
        speech.current = { id, line };
        showSpokenProducts(store, line, turnPicks.current);
      }
      const list = history.current;
      // On noise alone the transcriber can read its glossary prompt back. Don't show that
      // as the visitor's words, and don't let it switch the language.
      const echo = side === "heard" && final && looksLikeGlossaryEcho(raw);
      const text = echo ? "…" : raw;
      let at =
        side === "heard"
          ? list.findIndex((turn) => turn.id === id)
          : list.findIndex((turn) => turn.outputId === id);
      // A noisy speech transcript is never permission to change the selected language.
      if (side === "heard" && at === -1) {
        publish([...list, { id, heard: clip(text), saying: "" }]);
        return;
      }
      // A proactive story has its own on-screen caption. Never append it to a completed visitor exchange.
      if (at === -1 && side === "saying" && list.at(-1)?.outputId) return;
      if (at === -1) at = list.length - 1;
      if (at < 0) return;
      publish(
        list.map((turn, index) =>
          index !== at
            ? turn
            : {
                ...turn,
                [side]: clip(final ? text : turn[side] + text),
                ...(side === "saying" && { outputId: id }),
              },
        ),
      );
    },
    [publish, store],
  );

  const speakPending = useCallback(() => {
    const request = requestedLine.current;
    requestedLine.current = null;
    if (request && store.getState().view === request.view && !store.getState().basketOpen) {
      connection.current?.announce(request.text);
      return true;
    }
    return false;
  }, [store]);

  const start = useCallback(
    async (opening?: string) => {
      if (work.current || connection.current || status === "text") return;
      if (budgetUntil.current !== null && performance.now() >= budgetUntil.current) {
        expire();
        return;
      }
      const operation = new AbortController();
      work.current = operation;
      setStatus("connecting");
      setNotice(null);
      try {
        if (store.getState().view.name === "attract") await visit.start();
        const sessionId = await visit.ensureSession();
        if (operation.signal.aborted) return;
        if (!sessionId) throw new Error("Visit unavailable");
        // Browsers only give the microphone to https pages and localhost. The visit still
        // starts, so the visitor can type instead.
        if (!microphoneAllowed()) {
          setStatus("text");
          setNotice("insecure");
          return;
        }
        const language = store.getState().language;
        connection.current = connectRealtime({
          previousTurns: history.current.filter((turn) => turn.heard.trim()).length,
          sessionId,
          welcomeIndex: store.getState().welcomeIndex,
          language,
          mode,
          ptt,
          onPhase: (next) => {
            setPhase(next);
            if (next === "ready") askAfterStory();
            else storyOffer.pause();
            if (next === "listening") requestedLine.current = null;
            if (next === "ready") queueMicrotask(speakPending);
            if (next === "listening" || next === "speaking") {
              window.dispatchEvent(new Event(VOICE_ACTIVITY_EVENT));
            }
          },
          onStream: setStream,
          onMic: setMic,
          onLimit: (seconds) => {
            if (budgetUntil.current !== null) return;
            budgetUntil.current = performance.now() + seconds * 1000;
            budgetTimer.current = setTimeout(expire, seconds * 1000);
          },
          onReady: () => {
            setStatus("connected");
            if (!speakPending() && opening && !store.getState().hostStopped)
              connection.current?.announce(opening);
          },
          onCaption,
          onHeard: (text) => reactToRequest(text, express),
          currentLanguage: () => store.getState().language,
          onTranscript: (text) => {
            const accepted = storyOffer.reply(text);
            if (accepted) return acceptOffer(accepted, sessionId, operation.signal);
            const choice = languageChoice(text, store.getState().languageSource);
            if (choice) void visit.switchLanguage(choice.language, choice.source);
            if (choice?.source === "request")
              return choice.language === "ar"
                ? "أكيد، بنكمل بالعربي."
                : "Of course, we’ll continue in English.";
            const s = store.getState();
            const lang = s.language;
            const collected = confirmsCollection(text);
            if (s.basket.length && (collected || requestsCheckout(text))) {
              void visit.checkout(collected).then((result) => {
                if (result && !result.ok && !operation.signal.aborted) setNotice("textError");
              });
              return lang === "ar" ? "لحظة، أجهز لكم الرمز." : "Let me get your QR code.";
            }
            const trial = directTrial(text, kiosk);
            if (trial) return trial;
            const direct =
              quietReply(text, lang) ??
              privateRecipeReply(text, lang) ??
              catalogAnswer(text, lang, s.catalog[lang] ?? []);
            if (direct) return direct;
            const reply = pairingReply(text, lang, s.catalog[lang] ?? [], s.pairingDiscussed);
            if (reply) store.setState({ pairingDiscussed: true });
            if (!reply && !history.current.some((turn) => turn.heard && turn.saying)) {
              const budget = budgetRequest(text);
              const items = s.catalog[lang] ?? [];
              const offer = budget
                ? budgetReply(budget, lang, items)
                : clearMatch(text, lang, items);
              if (offer) {
                express("excited");
                void dispatchVoiceTool(kiosk, sessionId, offer.show, operation.signal, express);
                storyOffer.shown(offer.show);
                turnPicks.current = store.getState().picks;
                return offer.reply;
              }
            }
            const tour = !reply && startTour(text, lang, s.catalog[lang] ?? []);
            if (tour) {
              void dispatchVoiceTool(kiosk, sessionId, tour.show, operation.signal, express);
              turnPicks.current = store.getState().picks;
              storyOffer.shown(tour.show);
              return tour.reply;
            }
            return reply;
          },
          onTurn: (id) => {
            turnPicks.current = [];
            if (!history.current.some((turn) => turn.id === id)) {
              publish([...history.current, { id, heard: "", saying: "" }]);
            }
          },
          onFailure: (error) => {
            connection.current = null;
            setPhase("ready");
            requestedLine.current = null;
            const disabled = error instanceof VoiceRequestError && error.code === "voice_disabled";
            setStatus(disabled ? "text" : "off");
            if (!disabled)
              setNotice(
                error instanceof DOMException && error.name === "NotAllowedError"
                  ? "permission"
                  : "unavailable",
              );
          },
          onExpire: expire,
          prepareNarration: (heard, draft, calls) =>
            prepareNarration(store, storyOffer, heard, draft, calls),
          onTool: async (call, signal) => {
            const before = store.getState().picks;
            const result = await dispatchVoiceTool(kiosk, sessionId, call, signal, express);
            if (call.name === "show" && before !== store.getState().picks)
              turnPicks.current = store.getState().picks;
            return result;
          },
        });
      } catch {
        if (!operation.signal.aborted) {
          ptt.clear();
          setStatus("off");
          setNotice("unavailable");
        }
      } finally {
        if (work.current === operation) work.current = null;
      }
    },
    [
      status,
      expire,
      store,
      visit,
      mode,
      ptt,
      onCaption,
      publish,
      kiosk,
      express,
      speakPending,
      storyOffer,
      acceptOffer,
      askAfterStory,
    ],
  );

  const press = useCallback(
    (source: string) => {
      storyOffer.pause();
      if (ptt.phase() === "speaking") {
        storyOffer.interrupt();
        requestedLine.current = null;
        connection.current?.interrupt();
      }
      ptt.press(source);
      if (connection.current) connection.current.sync();
      else void start();
    },
    [ptt, start, storyOffer],
  );

  const release = useCallback(
    (source: string) => {
      ptt.release(source);
      connection.current?.sync();
    },
    [ptt],
  );

  useEffect(() => {
    const match = (e: KeyboardEvent) => e.code === "Space" || e.code === PTT_KEY;
    const down = (e: KeyboardEvent) => {
      if (!match(e) || status === "text" || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey)
        return;
      const target = e.target;
      if (
        target instanceof HTMLElement &&
        (target.closest("input,textarea,select,a,[contenteditable]") ||
          (ptt.phase() !== "speaking" && target.closest("button:not([data-talk])")))
      )
        return;
      if (
        store.getState().basketOpen ||
        ["handoff", "keepsake"].includes(store.getState().view.name)
      )
        return;
      e.preventDefault();
      if (!e.repeat) press(`key:${e.code}`);
    };
    const up = (e: KeyboardEvent) => {
      if (match(e)) release(`key:${e.code}`);
    };
    const blur = () => {
      ptt.clear();
      connection.current?.sync();
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", blur);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", blur);
    };
  }, [press, release, ptt, status, store]);

  const selectMode = (next: VoiceMode) => {
    if (next === mode || status === "text") return;
    work.current?.abort();
    closeConnection();
    setMode(next);
    setStatus("off");
  };

  async function sendText(raw: string) {
    const text = clip(raw.trim());
    if (!text) return false;
    reactToRequest(text, express);
    // A typed question takes priority over a pending microphone prompt or welcome.
    if (status === "connecting") {
      work.current?.abort();
      work.current = null;
    }
    if (work.current) return false;
    store.setState({ hostStopped: true });
    const accepted = storyOffer.reply(text);
    const typed = languageChoice(text, store.getState().languageSource);
    if (typed) await visit.switchLanguage(typed.language, typed.source);
    closeConnection();
    setStatus("text");
    setPhase("thinking");
    setNotice(null);
    const operation = new AbortController();
    work.current = operation;
    const id = crypto.randomUUID();
    const previous = history.current
      .flatMap((turn) =>
        turn.heard.trim() && turn.saying.trim() ? [{ heard: turn.heard, reply: turn.saying }] : [],
      )
      .slice(-CONTEXT_TURNS);
    publish([...history.current, { id, heard: text, saying: "" }]);
    try {
      const sessionId = await visit.ensureSession();
      if (!sessionId || operation.signal.aborted) throw new Error("Visit unavailable");
      if (accepted) {
        const saying = await acceptOffer(accepted, sessionId, operation.signal);
        if (operation.signal.aborted) return false;
        publish(history.current.map((turn) => (turn.id === id ? { ...turn, saying } : turn)));
        return true;
      }
      const collected = confirmsCollection(text);
      if (store.getState().basket.length && (collected || requestsCheckout(text))) {
        const result = await visit.checkout(collected);
        if (!result?.ok && !operation.signal.aborted) setNotice("textError");
        return !!result?.ok;
      }
      const trial = directTrial(text, kiosk);
      if (trial) {
        const saying = await trial;
        if (operation.signal.aborted) return false;
        publish(history.current.map((turn) => (turn.id === id ? { ...turn, saying } : turn)));
        return true;
      }
      const pairingDiscussed = store.getState().pairingDiscussed;
      if (pairingRequest(text)) store.setState({ pairingDiscussed: true });
      const response = await voiceApi.text(
        {
          sessionId,
          language: store.getState().language,
          welcomeIndex: store.getState().welcomeIndex,
          text,
          pairingDiscussed,
          history: previous,
        },
        operation.signal,
      );
      if (operation.signal.aborted) return false;
      const line = prepareNarration(
        store,
        storyOffer,
        text,
        response.reply,
        response.clientToolCalls,
      );
      const saying = line ?? response.reply;
      publish(
        history.current.map((turn) => (turn.id === id ? { ...turn, saying: clip(saying) } : turn)),
      );
      if (!line && !response.clientToolCalls.some((call) => call.name === "show"))
        showSpokenProducts(store, saying);
      for (const call of response.clientToolCalls) {
        const outcome = await dispatchVoiceTool(kiosk, sessionId, call, operation.signal, express);
        if (
          !operation.signal.aborted &&
          typeof outcome === "object" &&
          outcome &&
          "error" in outcome
        ) {
          setNotice("textError");
        }
      }
      askAfterStory();
      return true;
    } catch {
      storyOffer.clear();
      if (!operation.signal.aborted) setNotice("textError");
      return false;
    } finally {
      if (work.current === operation) {
        work.current = null;
        if (!operation.signal.aborted) setPhase("ready");
      }
    }
  }

  return (
    <Context.Provider
      value={{
        exchanges,
        phase,
        status,
        mode,
        stream,
        mic,
        notice,
        press,
        release,
        selectMode,
        announce: (reply, opening, storyId) => {
          if (storyId) storyOffer.begin(storyId);
          else storyOffer.clear();
          if (opening) {
            // The start cue already smiles and greets before opening audio.
            void start(reply);
            return;
          }
          if (status === "text" && storyId) askAfterStory();
          if (status === "text" || phase === "listening") return;
          if (status === "connected" && phase === "ready") {
            connection.current?.announce(reply);
            return;
          }
          requestedLine.current = { text: reply, view: store.getState().view };
          if (status === "off") void start();
        },
        sendText,
      }}
    >
      {children}
    </Context.Provider>
  );
}

export function useVoiceGuide() {
  return useContext(Context);
}

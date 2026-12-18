"use client";

import { toFace, type Face } from "./geometry";
import { installNetworkGuard } from "./network-guard";
import { CAPTURE, type PresenceSettings } from "./settings";

/** Both served from this site (see scripts/sync-vision.mjs): no CDN. */
export const VISION_WASM = "/vision/wasm";
export const FACE_MODEL = "/vision/models/blaze_face_short_range.tflite";

export type CameraStatus = "off" | "starting" | "running" | "unavailable";

export interface PresenceCameraOptions {
  /** Read on every frame, so tuning applies at once. */
  settings: () => PresenceSettings;
  /**
   * Called up to `fps` times a second with this frame's face positions, and how long finding them
   * took (ms), so the lab can check the cost on the stall's computer.
   */
  onFaces: (faces: Face[], now: number, costMs: number) => void;
  onStatus: (status: CameraStatus) => void;
  /** The lab's tuning overlay only. The kiosk never shows the camera. */
  onVideo?: (video: HTMLVideoElement) => void;
}

/** While the screen's tab is hidden, look only once a second. */
const HIDDEN_INTERVAL_MS = 1000;

/**
 * Finds faces in the camera's picture, in this browser only. Each frame is looked at and dropped:
 * nothing is drawn, kept, recorded or sent; only positions and sizes leave this function.
 * Returns a stop function; with no camera, a refusal or a load failure, the status is
 * "unavailable" and the kiosk carries on as before.
 */
export function startPresenceCamera(options: PresenceCameraOptions): () => void {
  let stopped = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let stream: MediaStream | null = null;
  let close: (() => void) | null = null;
  const video = document.createElement("video");

  const stop = () => {
    stopped = true;
    clearTimeout(timer);
    stream?.getTracks().forEach((track) => track.stop());
    video.srcObject = null;
    close?.();
    options.onStatus("off");
  };

  void (async () => {
    options.onStatus("starting");
    installNetworkGuard();
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error("No camera API");
      stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          width: { ideal: CAPTURE.width },
          height: { ideal: CAPTURE.height },
          frameRate: { ideal: 15, max: 15 },
        },
      });
      if (stopped) return stream.getTracks().forEach((track) => track.stop());
      video.muted = true;
      video.playsInline = true;
      video.srcObject = stream;
      await video.play();

      const { FaceDetector, FilesetResolver } = await import("@mediapipe/tasks-vision");
      const files = await FilesetResolver.forVisionTasks(VISION_WASM);
      let confidence = options.settings().minConfidence;
      const detector = await quietly(() =>
        FaceDetector.createFromOptions(files, {
          // The CPU, so finding faces never competes with the camel's WebGL.
          baseOptions: { modelAssetPath: FACE_MODEL, delegate: "CPU" },
          runningMode: "VIDEO",
          minDetectionConfidence: confidence,
        }),
      );
      close = () => detector.close();
      if (stopped) return close();
      options.onVideo?.(video);
      options.onStatus("running");

      let lastFrame = -1;
      const tick = async () => {
        if (stopped) return;
        const settings = options.settings();
        if (document.hidden) {
          timer = setTimeout(tick, HIDDEN_INTERVAL_MS);
          return;
        }
        if (settings.minConfidence !== confidence) {
          confidence = settings.minConfidence;
          await detector.setOptions({ minDetectionConfidence: confidence });
        }
        const now = performance.now();
        if (video.readyState >= 2 && video.currentTime !== lastFrame && video.videoWidth) {
          lastFrame = video.currentTime;
          const frame = { width: video.videoWidth, height: video.videoHeight };
          const faces = quietly(() => detector.detectForVideo(video, now)).detections.flatMap(
            (d) => (d.boundingBox ? [toFace(d.boundingBox, d.keypoints, frame)] : []),
          );
          options.onFaces(faces, now, performance.now() - now);
        }
        timer = setTimeout(tick, Math.max(0, 1000 / settings.fps - (performance.now() - now)));
      };
      void tick();
    } catch (error) {
      if (stopped) return;
      console.warn("Camera presence is unavailable; the kiosk works as before.", error);
      stream?.getTracks().forEach((track) => track.stop());
      options.onStatus("unavailable");
    }
  })();

  return stop;
}

/**
 * MediaPipe's runtime prints its own start-up notes ("INFO: Created TensorFlow Lite XNNPACK
 * delegate for CPU.") through console.error, which the development overlay shows as an error.
 * While its code runs, only those info lines are dropped; real errors still get through.
 */
export function quietly<T>(run: () => T): T {
  const error = console.error;
  console.error = (...args: unknown[]) => {
    if (typeof args[0] === "string" && isRuntimeInfo(args[0])) return;
    error(...args);
  };
  const restore = () => {
    console.error = error;
  };
  try {
    const result = run();
    if (result instanceof Promise) {
      return result.finally(restore) as T;
    }
    restore();
    return result;
  } catch (e) {
    restore();
    throw e;
  }
}

export function isRuntimeInfo(message: string): boolean {
  return /^(INFO: |I\d{4} )/.test(message);
}

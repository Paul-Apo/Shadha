import { z } from "zod";

export const EMOTIONS = [
  "idle",
  "happy",
  "laugh",
  "excited",
  "curious",
  "serious",
  "thinking",
] as const;

export const emotionSchema = z.enum(EMOTIONS);
export type Emotion = z.infer<typeof emotionSchema>;

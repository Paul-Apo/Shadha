import { requestedEmotion, type Emotion } from "@shada/shared";
export function reactToRequest(text: string, express: (emotion: Emotion, trigger?: "hop") => void) {
  const action = requestedEmotion(text);
  if (action?.hop) express(action.emotion, "hop");
  else if (action) express(action.emotion);
}

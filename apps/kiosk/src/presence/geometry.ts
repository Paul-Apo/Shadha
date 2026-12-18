/**
 * The only facts kept about a face: where it is and how big it is in the frame, and how far it
 * is turned. Positions are shares of the frame (0–1); no image, no identity, nothing else.
 */
export interface Face {
  /** The centre of the face box. */
  x: number;
  y: number;
  /** The box's width as a share of the frame's width: bigger means closer. */
  size: number;
  /** How far the nose sits off the eyes' midpoint, in eye-widths: 0 is facing the screen. */
  turn: number;
  /** The box, for the lab's tuning overlay only. */
  box: { left: number; top: number; width: number; height: number };
}

interface Point {
  x: number;
  y: number;
}

/**
 * Builds a Face from a detector's box (in pixels) and keypoints (normalised; MediaPipe's order is
 * right eye, left eye, nose tip, ...). Missing keypoints count as turned away.
 */
export function toFace(
  box: { originX: number; originY: number; width: number; height: number },
  keypoints: readonly Point[],
  frame: { width: number; height: number },
): Face {
  const left = box.originX / frame.width;
  const top = box.originY / frame.height;
  const width = box.width / frame.width;
  const height = box.height / frame.height;
  const [eyeA, eyeB, nose] = keypoints;
  let turn = 1;
  if (eyeA && eyeB && nose) {
    const span = Math.hypot(eyeA.x - eyeB.x, eyeA.y - eyeB.y);
    if (span > 0) turn = Math.abs(nose.x - (eyeA.x + eyeB.x) / 2) / span;
  }
  return {
    x: left + width / 2,
    y: top + height / 2,
    size: width,
    turn,
    box: { left, top, width, height },
  };
}

/** The closest face is the largest one: the camel only ever pays attention to that one. */
export function closest(faces: readonly Face[]): Face | null {
  let best: Face | null = null;
  for (const f of faces) if (!best || f.size > best.size) best = f;
  return best;
}

/**
 * Where a face is as the screen sees it, -1 to 1 (x: left to right, y: bottom to top). A camera
 * facing the visitor sees them reversed, so a visitor on the screen's left is on the picture's
 * right; `mirror` is for cameras that already flip their picture. Vertical is kept subtle.
 */
export function toLookAt(face: Pick<Face, "x" | "y">, mirror: boolean): { x: number; y: number } {
  const x = mirror ? face.x * 2 - 1 : 1 - face.x * 2;
  const y = (1 - face.y * 2) * 0.6;
  return { x: clamp(x), y: clamp(y) };
}

const clamp = (v: number) => Math.max(-1, Math.min(1, v));

import "server-only";
import { isPaired } from "./is-paired";

/** Lab pages are for building the kiosk: open in development, otherwise only on a paired screen. */
export async function canOpenLab(): Promise<boolean> {
  if (process.env.NODE_ENV === "development") return true;
  return isPaired();
}

import "server-only";
import { cookies } from "next/headers";
import { serverEnv } from "./env";
import { PAIR_COOKIE, verifyPairing } from "./pairing";

/** For server components: does this browser carry a valid pairing cookie? */
export async function isPaired(): Promise<boolean> {
  const token = (await cookies()).get(PAIR_COOKIE)?.value;
  return verifyPairing(token, serverEnv().KIOSK_COOKIE_SECRET);
}

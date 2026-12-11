import {
  makerContactSchema,
  publicMakerContacts,
  type ContactPlace,
  type PublicContact,
} from "@shada/shared";
import type { Db } from "../client.js";
import { assertNoError, parseRows } from "../parse.js";

const TABLE = "maker_contacts";

/**
 * The contacts a maker has switched on and consented to for one place.
 * Raw contact rows never leave this module: everything goes through
 * publicMakerContacts().
 */
export async function getPublicContacts(
  db: Db,
  makerId: string,
  place: ContactPlace,
): Promise<PublicContact[]> {
  const { data, error } = await db.from(TABLE).select("*").eq("maker_id", makerId).order("channel");
  assertNoError(TABLE, error);
  const contacts = parseRows(TABLE, makerContactSchema, data);
  return publicMakerContacts(contacts, place).map(({ channel, value, label }) => ({
    channel,
    value,
    label,
  }));
}

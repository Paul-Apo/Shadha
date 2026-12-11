import { sessionSchema, type Language, type Session } from "@shada/shared";
import type { Db } from "../client.js";
import { assertNoError, parseRow } from "../parse.js";

const TABLE = "sessions";
const DAY_MS = 24 * 60 * 60 * 1000;
const RECAP_TOKEN = /^[0-9a-f]{32}$/;

export interface NewSession {
  language: Language;
  kiosk_id: string;
}

/** Starts a kiosk visit. The database generates the id and the recap token. */
export async function createSession(db: Db, input: NewSession): Promise<Session> {
  const { data, error } = await db
    .from(TABLE)
    .insert({ language: input.language, kiosk_id: input.kiosk_id })
    .select("*")
    .single();
  assertNoError(TABLE, error);
  return parseRow(TABLE, sessionSchema, data);
}

export async function getSession(db: Db, id: string): Promise<Session | null> {
  const { data, error } = await db.from(TABLE).select("*").eq("id", id).maybeSingle();
  assertNoError(TABLE, error);
  return data === null ? null : parseRow(TABLE, sessionSchema, data);
}

export interface SessionChanges {
  language?: Language;
  /** Ends the visit. */
  end?: boolean;
}

export type SessionWriteResult =
  { status: "ok"; session: Session } | { status: "not_found" } | { status: "ended" };

/**
 * Applies changes to a visit that is still active: not ended, and written to
 * within the inactivity limit. It's one conditional update, so two requests
 * can't both slip past the check. The database stamps last_active_at (and
 * ended_at) itself.
 */
export async function writeToActiveSession(
  db: Db,
  id: string,
  changes: SessionChanges,
  inactivityLimitMs: number,
  now: Date = new Date(),
): Promise<SessionWriteResult> {
  const cutoff = new Date(now.getTime() - inactivityLimitMs).toISOString();
  const patch: Record<string, string> = { last_active_at: now.toISOString() };
  if (changes.language) patch.language = changes.language;
  if (changes.end) patch.ended_at = now.toISOString();

  const { data, error } = await db
    .from(TABLE)
    .update(patch)
    .eq("id", id)
    .is("ended_at", null)
    .gt("last_active_at", cutoff)
    .select("*");
  assertNoError(TABLE, error);

  const [row] = data ?? [];
  if (row !== undefined) return { status: "ok", session: parseRow(TABLE, sessionSchema, row) };
  return (await getSession(db, id)) ? { status: "ended" } : { status: "not_found" };
}

export type RecapLookup =
  { status: "ok"; session: Session } | { status: "not_found" } | { status: "expired" };

/**
 * The session behind a recap link. "not_found" for a malformed or unknown
 * token, "expired" once the visit is older than the recap lifetime.
 */
export async function findRecapSession(
  db: Db,
  token: string,
  ttlDays: number,
  now: Date = new Date(),
): Promise<RecapLookup> {
  if (!RECAP_TOKEN.test(token)) return { status: "not_found" };
  const { data, error } = await db.from(TABLE).select("*").eq("recap_token", token).maybeSingle();
  assertNoError(TABLE, error);
  if (data === null) return { status: "not_found" };
  const session = parseRow(TABLE, sessionSchema, data);
  const expiresAt = Date.parse(session.started_at) + ttlDays * DAY_MS;
  return now.getTime() < expiresAt ? { status: "ok", session } : { status: "expired" };
}

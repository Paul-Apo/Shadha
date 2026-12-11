import { z } from "zod";

export const id = z.uuid();

/** A timestamp as Postgres (timestamptz) and Supabase return it. */
export const timestamp = z.iso.datetime({ offset: true });

export const aed = z.number().nonnegative();

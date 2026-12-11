import type { PostgrestError } from "@supabase/supabase-js";
import type { z } from "zod";
import { DataError } from "./errors.js";

/** Throws a DataError if a query failed. */
export function assertNoError(table: string, error: PostgrestError | null): void {
  if (error) {
    throw new DataError("query_failed", table, error.message, { cause: error });
  }
}

/** Parses one row with a shared schema; throws a DataError if it doesn't match. */
export function parseRow<S extends z.ZodType>(table: string, schema: S, row: unknown): z.output<S> {
  const result = schema.safeParse(row);
  if (!result.success) {
    throw new DataError("invalid_data", table, "row doesn't match the expected shape", {
      issues: result.error.issues,
    });
  }
  return result.data;
}

export function parseRows<S extends z.ZodType>(
  table: string,
  schema: S,
  rows: readonly unknown[] | null,
): z.output<S>[] {
  return (rows ?? []).map((row) => parseRow(table, schema, row));
}

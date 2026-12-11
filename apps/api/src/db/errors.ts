import type { z } from "zod";

export type DataErrorKind = "query_failed" | "invalid_data";

/** Something went wrong reading or writing the database. Never shown to visitors as-is. */
export class DataError extends Error {
  readonly kind: DataErrorKind;
  readonly table: string;
  readonly issues: readonly z.core.$ZodIssue[];

  constructor(
    kind: DataErrorKind,
    table: string,
    message: string,
    options: { cause?: unknown; issues?: readonly z.core.$ZodIssue[] } = {},
  ) {
    super(`${table}: ${message}`, { cause: options.cause });
    this.name = "DataError";
    this.kind = kind;
    this.table = table;
    this.issues = options.issues ?? [];
  }
}

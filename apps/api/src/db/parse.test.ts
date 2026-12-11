import { productSchema } from "@shada/shared";
import { PostgrestError } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import { DataError } from "./errors.js";
import { assertNoError, parseRow, parseRows } from "./parse.js";

describe("parseRow", () => {
  it("throws a DataError with the zod issues when a row doesn't match", () => {
    let thrown: unknown;
    try {
      parseRow("products", productSchema, { id: "not-a-uuid" });
    } catch (error) {
      thrown = error;
    }
    expect(thrown).toBeInstanceOf(DataError);
    const dataError = thrown as DataError;
    expect(dataError.kind).toBe("invalid_data");
    expect(dataError.table).toBe("products");
    expect(dataError.issues.length).toBeGreaterThan(0);
  });

  it("treats a null result as no rows", () => {
    expect(parseRows("products", productSchema, null)).toEqual([]);
  });
});

describe("assertNoError", () => {
  it("throws a DataError for a query error", () => {
    expect(() =>
      assertNoError(
        "products",
        new PostgrestError({ message: "boom", details: "", hint: "", code: "XX000" }),
      ),
    ).toThrow(DataError);
  });

  it("does nothing without an error", () => {
    expect(() => assertNoError("products", null)).not.toThrow();
  });
});

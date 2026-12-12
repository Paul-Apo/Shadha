import type { ReactNode } from "react";
import { cx } from "../cx.js";

export interface Column<Row> {
  key: string;
  label: string;
  align?: "start" | "end";
  render: (row: Row) => ReactNode;
}

export interface TableProps<Row> {
  columns: Column<Row>[];
  rows: Row[];
  rowKey: (row: Row) => string;
  caption?: string;
  className?: string;
}

/** An admin table: small-capital headings, hairline rows, numbers aligned to the end. */
export function Table<Row>({ columns, rows, rowKey, caption, className }: TableProps<Row>) {
  return (
    <table className={cx("w-full border-collapse", className)}>
      {caption && <caption className="pb-2 text-start type-h3 text-ink">{caption}</caption>}
      <thead>
        <tr className="hairline-b border-gold">
          {columns.map((column) => (
            <th
              key={column.key}
              scope="col"
              className={cx(
                "px-2 py-1.5 type-label text-ink-muted",
                column.align === "end" ? "text-end" : "text-start",
              )}
            >
              {column.label}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr
            key={rowKey(row)}
            className="hairline-b border-line transition motion-quick hover:bg-surface"
          >
            {columns.map((column) => (
              <td
                key={column.key}
                className={cx(
                  "px-2 py-2 type-body text-ink",
                  column.align === "end" ? "text-end" : "text-start",
                )}
              >
                {column.render(row)}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

"use client";

import { createContext, useContext } from "react";

/**
 * Prefix for every id in one camel, so several camels can share a page.
 * The default (empty) gives the plain part ids used by the exported SVG.
 */
export const IdPrefix = createContext("");

export function useIds(): (name: string) => string {
  const prefix = useContext(IdPrefix);
  return (name) => `${prefix}${name}`;
}

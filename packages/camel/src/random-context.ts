"use client";

import { createContext } from "react";
import { seededRandom, type Random } from "./random.js";

/** The camel's random source; tests and the lab provide a fixed seed. */
export const CamelRandom = createContext<Random>(seededRandom(Date.now() & 0xffff));

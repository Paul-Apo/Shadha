"use client";

import type { SVGProps } from "react";
import { Body, Shadow } from "./art/Body.js";
import { Defs } from "./art/Defs.js";
import { Head } from "./art/Head.js";
import { IdPrefix } from "./art/ids.js";
import { Neck } from "./art/Neck.js";
import { CAMEL_VIEWBOX } from "./parts.js";

export interface CamelArtProps extends Omit<SVGProps<SVGSVGElement>, "viewBox" | "children"> {
  /** Prefix for every id inside, so several camels can share a page. Default: none. */
  idPrefix?: string;
  /** Accessible name; leave empty when the camel is decoration. */
  title?: string;
}

/**
 * The camel as layered SVG. Every animatable part is a <g> with the part's name as id,
 * `data-part`, `data-pivot` and a matching CSS transform-origin.
 */
export function CamelArt({ idPrefix = "", title, ...svg }: CamelArtProps) {
  return (
    <IdPrefix.Provider value={idPrefix}>
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox={`0 0 ${CAMEL_VIEWBOX.width} ${CAMEL_VIEWBOX.height}`}
        role={title ? "img" : undefined}
        aria-label={title}
        aria-hidden={title ? undefined : true}
        {...svg}
      >
        <Defs />
        <Shadow />
        <Body>
          <Neck>
            <Head />
          </Neck>
        </Body>
      </svg>
    </IdPrefix.Provider>
  );
}

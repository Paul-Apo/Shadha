import type { ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, expectTypeOf, it } from "vitest";
import { RiveCamelEngine } from "../Camel.js";
import type { CamelEngineProps } from "../camel-props.js";
import { MotionCamel } from "../motion/MotionCamel.js";
import { RiveCamel } from "./RiveCamel.js";

const props: CamelEngineProps = {
  emotion: "happy",
  isListening: false,
  isTalking: true,
  mouthOpen: 40,
  size: 300,
};

describe("camel engines", () => {
  it("take exactly the same props and ref", () => {
    expectTypeOf<ComponentProps<typeof MotionCamel>>().toEqualTypeOf<CamelEngineProps>();
    expectTypeOf<ComponentProps<typeof RiveCamel>>().toEqualTypeOf<CamelEngineProps>();
    expectTypeOf<ComponentProps<typeof RiveCamelEngine>>().toEqualTypeOf<CamelEngineProps>();
  });

  it("both render the camel from the same props", () => {
    const motion = renderToStaticMarkup(<MotionCamel {...props} />);
    const rive = renderToStaticMarkup(<RiveCamel {...props} />);
    expect(motion).toContain("The camel guide");
    expect(rive).toContain("The camel guide");
  });

  it("shows the Motion camel while the Rive camel is still loading", () => {
    const rive = renderToStaticMarkup(<RiveCamel {...props} />);
    expect(rive).toContain('data-camel-engine="loading"');
    expect(rive).toContain('data-part="head"');
  });

  it("stands the Motion camel in while the Rive runtime downloads", () => {
    const lazy = renderToStaticMarkup(<RiveCamelEngine {...props} />);
    expect(lazy).toContain("The camel guide");
  });
});

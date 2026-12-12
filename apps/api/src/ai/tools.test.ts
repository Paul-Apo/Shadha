import { clientVoiceTools } from "@shada/shared";
import { describe, expect, it } from "vitest";
import { voiceTools } from "./tools.js";

const ID = "00000000-0000-4000-a000-000000000001";

describe("voice tool definitions", () => {
  // OpenAI rejects the whole request if any function's parameters are not one plain
  // object at the top level, which takes down both voice and text chat.
  it.each(voiceTools.map((tool) => [tool.name, tool.parameters] as const))(
    "%s has a plain object at the top level",
    (_name, parameters) => {
      expect(parameters.type).toBe("object");
      for (const key of ["anyOf", "oneOf", "allOf", "enum", "const", "not"]) {
        expect(parameters).not.toHaveProperty(key);
      }
    },
  );

  it("show still requires an id for a product or a maker", () => {
    expect(clientVoiceTools.show.safeParse({ view: "grid" }).success).toBe(true);
    expect(clientVoiceTools.show.safeParse({ view: "product", id: ID }).success).toBe(true);
    expect(clientVoiceTools.show.safeParse({ view: "product" }).success).toBe(false);
    expect(clientVoiceTools.show.safeParse({ view: "maker" }).success).toBe(false);
    expect(clientVoiceTools.show.safeParse({ view: "grid", id: ID }).success).toBe(false);
  });
});

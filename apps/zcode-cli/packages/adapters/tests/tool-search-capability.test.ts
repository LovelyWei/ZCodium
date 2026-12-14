import { describe, expect, it } from "vitest";
import { resolveToolSearchCapability } from "../src/model/tool-search.js";

describe("ToolSearch provider capability", () => {
  it.each([
    ["anthropic-messages", true],
    ["openai-chat-completions", false],
  ] as const)(
    "derives capability from api type %s without an access-plan gate",
    (apiType, supported) => {
      expect(resolveToolSearchCapability(apiType)).toEqual({
        protocolSupported: supported,
        defaultEnabled: supported,
      });
    },
  );
});

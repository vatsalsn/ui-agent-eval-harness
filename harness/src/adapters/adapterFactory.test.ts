import { describe, it, expect } from "vitest";
import { createAdapter } from "./adapterFactory.js";
import { MockLLMAdapter } from "./mockLlm.js";
import { OpenAIAdapter } from "./openaiAdapter.js";

describe("adapterFactory", () => {
  it("creates a mock adapter", () => {
    const adapter = createAdapter({ provider: "mock", model: "mock-test" });
    expect(adapter).toBeInstanceOf(MockLLMAdapter);
    expect(adapter.modelName).toBe("mock-test");
  });

  it("creates a do-nothing adapter", () => {
    const adapter = createAdapter({ provider: "mock-do-nothing", model: "whatever" });
    expect(adapter).toBeInstanceOf(MockLLMAdapter);
    expect(adapter.modelName).toBe("mock-do-nothing-v1");
  });

  it("creates an OpenAI adapter when apiKey is given", () => {
    const adapter = createAdapter({
      provider: "openai",
      model: "gpt-4o-mini",
      apiKey: "test-key",
      maxCostUsd: 0.10,
    });
    expect(adapter).toBeInstanceOf(OpenAIAdapter);
    expect(adapter.modelName).toBe("gpt-4o-mini");
  });

  it("throws when openai provider has no apiKey", () => {
    expect(() =>
      createAdapter({ provider: "openai", model: "gpt-4o" })
    ).toThrow(/API key/);
  });
});

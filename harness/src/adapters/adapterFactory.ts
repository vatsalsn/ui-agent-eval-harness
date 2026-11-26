/**
 * adapterFactory.ts — Creates the right LLM adapter from experiment config.
 */
import type { ILLMAdapter } from "./llmAdapter.js";
import { MockLLMAdapter, createDoNothingMockLLM, type MockScriptMap } from "./mockLlm.js";
import { OpenAIAdapter, type OpenAIAdapterConfig } from "./openaiAdapter.js";

export interface AdapterConfig {
  provider: "mock" | "mock-do-nothing" | "openai";
  model: string;
  apiKey?: string;
  baseUrl?: string;
  temperature?: number;
  maxTokens?: number;
  maxCostUsd?: number;
  seed?: number;
  /** Only used for provider=mock */
  mockScripts?: MockScriptMap;
}

export function createAdapter(config: AdapterConfig): ILLMAdapter {
  switch (config.provider) {
    case "mock":
      return new MockLLMAdapter(config.mockScripts ?? {}, config.model);
    case "mock-do-nothing":
      return createDoNothingMockLLM();
    case "openai":
      if (!config.apiKey) {
        throw new Error(
          "OpenAI adapter requires an API key. Set OPENAI_API_KEY in .env or pass --api-key."
        );
      }
      return new OpenAIAdapter({
        modelName: config.model,
        apiKey: config.apiKey,
        baseUrl: config.baseUrl,
        temperature: config.temperature ?? 0,
        maxTokens: config.maxTokens ?? 1024,
        maxCostUsd: config.maxCostUsd ?? 0.50, // Default $0.50 safety cap
        seed: config.seed,
      } as OpenAIAdapterConfig);
    default:
      throw new Error(`Unknown LLM provider: ${config.provider}`);
  }
}

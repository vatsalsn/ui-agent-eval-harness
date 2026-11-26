/**
 * mockLlm.ts — Scripted MockLLM adapter for deterministic tests and CI.
 *
 * WHY: Real LLM APIs cost money and are nondeterministic. MockLLM replays a
 * pre-recorded script of actions per taskId (or a "do nothing" script that
 * immediately returns `done`) so we can test the full harness in CI for free.
 */
import type { AgentAction } from "../types.js";
import type { ILLMAdapter, LLMRequest, LLMResponse } from "./llmAdapter.js";

export type MockScriptMap = Record<string, AgentAction[]>;

export class MockLLMAdapter implements ILLMAdapter {
  readonly modelName: string;
  private readonly scripts: MockScriptMap;

  constructor(scripts: MockScriptMap, modelName = "mock-llm-v1") {
    this.scripts = scripts;
    this.modelName = modelName;
  }

  async decideNextAction(req: LLMRequest): Promise<LLMResponse> {
    const script = this.scripts[req.taskId] ?? [];
    // Step is 1-indexed; fallback to `done` if script is exhausted
    const action: AgentAction = script[req.step - 1] ?? {
      type: "done",
      answer: "No more scripted actions.",
    };

    return {
      raw: JSON.stringify(action),
      action,
      tokensIn: 0,
      tokensOut: 0,
      costUsd: 0,
    };
  }
}

/**
 * Convenience helper: a "do nothing" MockLLM that immediately says `done`.
 * Used for negative-control E2E tests (must fail 5/5 tasks).
 */
export function createDoNothingMockLLM(): MockLLMAdapter {
  return new MockLLMAdapter({}, "mock-do-nothing-v1");
}

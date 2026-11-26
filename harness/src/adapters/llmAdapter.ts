/**
 * llmAdapter.ts — Provider-agnostic interface for LLM adapters.
 *
 * WHY: All models (OpenAI, Anthropic, Gemini, or MockLLM) look identical to
 * the agent loop. This lets us swap models via config without touching runner code.
 */
import type { AgentAction, Observation } from "../types.js";

export interface LLMRequest {
  taskId: string;
  goal: string;
  step: number;
  observation: Observation;
  history: Array<{ step: number; action: AgentAction | null; error?: string }>;
}

export interface LLMResponse {
  /** Raw text or JSON returned by the model; validated by the agent loop */
  raw: string;
  /** Parsed action if the adapter produces structured output directly */
  action?: AgentAction;
  tokensIn: number;
  tokensOut: number;
  costUsd: number;
}

export interface ILLMAdapter {
  readonly modelName: string;
  decideNextAction(req: LLMRequest): Promise<LLMResponse>;
}

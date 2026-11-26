/**
 * openaiAdapter.ts — Provider-agnostic LLM adapter using the OpenAI Chat
 * Completions API format, which many providers support (OpenAI, Azure,
 * Anthropic via proxy, Gemini via proxy, local models via vLLM/Ollama).
 *
 * WHY provider-agnostic: The brief says "never hardcode model names; read them
 * from config." By using the common Chat Completions format, we support
 * multiple providers through config (baseURL + apiKey + modelName).
 *
 * COST CAP: Every call checks cumulative cost against `maxCostUsd`. If a run
 * would exceed the cap, the adapter throws a CostCapExceededError, and the
 * agent loop terminates the run as "token_budget".
 */
import type { AgentAction, Observation } from "../types.js";
import type { ILLMAdapter, LLMRequest, LLMResponse } from "./llmAdapter.js";
import { computeCost } from "../pricing.js";

export class CostCapExceededError extends Error {
  constructor(
    public accumulated: number,
    public cap: number
  ) {
    super(
      `Cost cap exceeded: accumulated $${accumulated.toFixed(4)} >= cap $${cap.toFixed(4)}`
    );
    this.name = "CostCapExceededError";
  }
}

export interface OpenAIAdapterConfig {
  /** Model identifier sent to the API, e.g. "gpt-4o" */
  modelName: string;
  /** API key (read from env or config; never committed) */
  apiKey: string;
  /** Base URL for the Chat Completions endpoint */
  baseUrl?: string;
  /** Temperature (default 0 for determinism) */
  temperature?: number;
  /** Max tokens to generate per call */
  maxTokens?: number;
  /** Per-run cost cap in USD. Throws CostCapExceededError if exceeded. */
  maxCostUsd?: number;
  /** Optional seed for reproducibility where the provider supports it */
  seed?: number;
}

interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string | Array<{ type: string; text?: string; image_url?: { url: string } }>;
}

interface ChatCompletionResponse {
  id: string;
  choices: Array<{
    message: { role: string; content: string | null };
    finish_reason: string;
  }>;
  usage?: {
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
  };
  model?: string;
}

function buildSystemPrompt(goal: string): string {
  return `You are a browser automation agent. Your goal is to complete a task on a web page.

TASK: ${goal}

You can see the page through an accessibility tree (text outline of interactive elements) and/or a screenshot.

Respond with EXACTLY one JSON action object (no markdown, no explanation). Valid actions:
  {"type":"click","selector":"<CSS selector>"}
  {"type":"type","selector":"<CSS selector>","text":"<text to type>"}
  {"type":"select","selector":"<CSS selector>","value":"<option value>"}
  {"type":"press_key","key":"<key name, e.g. Enter, ArrowDown>"}
  {"type":"scroll","deltaY":<pixels, positive=down>}
  {"type":"wait","ms":<milliseconds, max 10000>}
  {"type":"navigate","url":"<URL>"}
  {"type":"done","answer":"<brief summary of what you did>"}

Rules:
- Use CSS selectors that match elements in the accessibility tree or DOM.
- For shadow DOM components, use "component-name >> inner-selector".
- Use "text=<visible text>" selectors when CSS selectors are ambiguous.
- When you have completed the task, respond with the "done" action.
- If you are stuck or the task seems impossible, respond with "done" and explain why.
- Respond with ONLY the JSON object. No markdown fences, no explanation text.`;
}

function buildUserMessage(
  req: LLMRequest,
  observation: Observation
): ChatMessage {
  const parts: Array<{ type: string; text?: string; image_url?: { url: string } }> = [];

  // Step and history context
  let context = `Step ${req.step}. Current URL: ${observation.url}\n`;
  if (req.history.length > 0) {
    context += "\nPrevious actions:\n";
    for (const h of req.history.slice(-5)) {
      context += `  Step ${h.step}: ${JSON.stringify(h.action)}`;
      if (h.error) context += ` (error: ${h.error})`;
      context += "\n";
    }
  }

  // Accessibility tree text
  if (observation.text) {
    context += `\nAccessibility tree:\n${observation.text}\n`;
  }

  parts.push({ type: "text", text: context });

  // Screenshot if available
  if (observation.screenshotBase64) {
    parts.push({
      type: "image_url",
      image_url: { url: `data:image/png;base64,${observation.screenshotBase64}` },
    });
  }

  // If only text (no screenshot), use simple string content
  if (!observation.screenshotBase64) {
    return { role: "user", content: context };
  }

  return { role: "user", content: parts };
}

export class OpenAIAdapter implements ILLMAdapter {
  readonly modelName: string;
  private config: OpenAIAdapterConfig;
  private cumulativeCost = 0;

  constructor(config: OpenAIAdapterConfig) {
    this.config = config;
    this.modelName = config.modelName;
  }

  async decideNextAction(req: LLMRequest): Promise<LLMResponse> {
    // Check cost cap BEFORE making the API call
    if (
      this.config.maxCostUsd !== undefined &&
      this.cumulativeCost >= this.config.maxCostUsd
    ) {
      throw new CostCapExceededError(
        this.cumulativeCost,
        this.config.maxCostUsd
      );
    }

    const messages: ChatMessage[] = [
      { role: "system", content: buildSystemPrompt(req.goal) },
      buildUserMessage(req, req.observation),
    ];

    const baseUrl = this.config.baseUrl ?? "https://api.openai.com/v1";
    const url = `${baseUrl}/chat/completions`;

    const body: Record<string, unknown> = {
      model: this.config.modelName,
      messages,
      temperature: this.config.temperature ?? 0,
      max_tokens: this.config.maxTokens ?? 1024,
    };
    if (this.config.seed !== undefined) {
      body.seed = this.config.seed;
    }

    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${this.config.apiKey}`,
      },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`LLM API error (${res.status}): ${errText}`);
    }

    const data = (await res.json()) as ChatCompletionResponse;
    const raw = data.choices?.[0]?.message?.content ?? "";
    const tokensIn = data.usage?.prompt_tokens ?? 0;
    const tokensOut = data.usage?.completion_tokens ?? 0;
    const costUsd = computeCost(this.modelName, tokensIn, tokensOut);
    this.cumulativeCost += costUsd;

    // Try to parse the raw response as a JSON action
    let action: AgentAction | undefined;
    try {
      // Strip markdown code fences if the model wrapped its response
      let cleaned = raw.trim();
      if (cleaned.startsWith("```")) {
        cleaned = cleaned.replace(/^```(?:json)?\n?/, "").replace(/\n?```$/, "");
      }
      action = JSON.parse(cleaned);
    } catch {
      // Invalid JSON — the agent loop will count it as an invalid action
    }

    return {
      raw,
      action,
      tokensIn,
      tokensOut,
      costUsd,
    };
  }

  /** Reset cumulative cost (call between independent experiment runs) */
  resetCost(): void {
    this.cumulativeCost = 0;
  }
}

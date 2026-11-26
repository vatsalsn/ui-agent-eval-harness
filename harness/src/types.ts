/**
 * types.ts — Core data models and Zod validation schemas for the harness.
 *
 * WHY Zod schemas alongside TypeScript types: TypeScript types disappear at
 * runtime, whereas Zod validates external YAML task files and LLM JSON
 * actions at runtime so bad data fails loudly with clear error messages.
 */
import { z } from "zod";

export const SuccessCheckSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("dom_state"),
    params: z.object({
      selector: z.string().min(1),
      attribute: z.string().min(1),
      equals: z.string(),
    }),
  }),
  z.object({
    type: z.literal("url_matches"),
    params: z.object({
      pattern: z.string().min(1),
    }),
  }),
  z.object({
    type: z.literal("storage_equals"),
    params: z.object({
      key: z.string().min(1),
      equals: z.string(),
    }),
  }),
  z.object({
    type: z.literal("backend_log"),
    params: z.object({
      endpoint: z.string().min(1),
      body_contains: z.record(z.unknown()),
    }),
  }),
]);

export type SuccessCheckSpec = z.infer<typeof SuccessCheckSchema>;

export const TaskSchema = z.object({
  id: z.string().min(1),
  goal: z.string().min(1),
  start_url: z.string().min(1),
  max_steps: z.number().int().positive(),
  difficulty: z.enum(["easy", "medium", "hard"]),
  component_type: z.string().min(1),
  optimal_steps: z.number().int().positive(),
  tags: z.array(z.string()).default([]),
  held_out: z.boolean().optional().default(false),
  success_check: SuccessCheckSchema,
});

export type TaskSpec = z.infer<typeof TaskSchema>;

/**
 * Action space available to any browser agent.
 * Every action returned by an LLM adapter is validated against this schema
 * before execution; invalid actions are counted rather than silently ignored.
 */
export const AgentActionSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("click"),
    selector: z.string().min(1),
  }),
  z.object({
    type: z.literal("type"),
    selector: z.string().min(1),
    text: z.string(),
  }),
  z.object({
    type: z.literal("select"),
    selector: z.string().min(1),
    value: z.string(),
  }),
  z.object({
    type: z.literal("press_key"),
    key: z.string().min(1),
  }),
  z.object({
    type: z.literal("scroll"),
    deltaY: z.number(),
  }),
  z.object({
    type: z.literal("wait"),
    ms: z.number().int().nonnegative().max(10_000),
  }),
  z.object({
    type: z.literal("navigate"),
    url: z.string().min(1),
  }),
  z.object({
    type: z.literal("done"),
    answer: z.string().optional().default(""),
  }),
]);

export type AgentAction = z.infer<typeof AgentActionSchema>;

export type ObservationMode =
  | "none" // M1 MockLLM mode
  | "a11y_tree"
  | "simplified_dom"
  | "screenshot"
  | "screenshot_and_tree";

export interface Observation {
  mode: ObservationMode;
  url: string;
  title: string;
  /** Text representation (accessibility tree or simplified DOM) when applicable */
  text?: string;
  /** Base64 PNG screenshot when applicable */
  screenshotBase64?: string;
}

export interface StepRecord {
  step: number;
  timestamp: string;
  observationSummary: string;
  action: AgentAction | null;
  rawResponse?: string;
  validAction: boolean;
  error?: string;
  latencyMs: number;
  tokensIn: number;
  tokensOut: number;
  costUsd: number;
  screenshotPath?: string;
}

export interface RunSummary {
  runId: string;
  taskId: string;
  model: string;
  observationMode: ObservationMode;
  success: boolean;
  reason: "done" | "max_steps" | "timeout" | "token_budget" | "error";
  steps: number;
  invalidActions: number;
  tokensIn: number;
  tokensOut: number;
  costUsd: number;
  totalLatencyMs: number;
  startedAt: string;
  finishedAt: string;
  checkerDetails?: string;
}

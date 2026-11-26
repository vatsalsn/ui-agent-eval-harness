/**
 * agentLoop.ts — The core observe -> decide -> validate -> execute loop.
 *
 * WHY kept separate from runner.ts: the loop itself only knows about a
 * Playwright Page, an IObserver, an ILLMAdapter, and a TraceLogger. It does
 * not know how servers or browsers are started, making it easy to test.
 */
import type { Page } from "playwright";
import {
  AgentActionSchema,
  type AgentAction,
  type StepRecord,
  type TaskSpec,
} from "../types.js";
import type { ILLMAdapter } from "../adapters/llmAdapter.js";
import type { IObserver } from "../observation/observer.js";
import type { TraceLogger } from "../traceLogger.js";

export interface LoopOptions {
  stepTimeoutMs?: number;
  captureScreenshots?: boolean;
  maxCostUsd?: number;
}

export interface LoopResult {
  reason: "done" | "max_steps" | "timeout" | "token_budget" | "error";
  steps: number;
  invalidActions: number;
  tokensIn: number;
  tokensOut: number;
  costUsd: number;
  totalLatencyMs: number;
}

async function executeAction(
  page: Page,
  action: AgentAction,
  timeoutMs: number
): Promise<void> {
  switch (action.type) {
    case "click":
      await page.locator(action.selector).first().click({ timeout: timeoutMs });
      break;
    case "type":
      await page.locator(action.selector).first().fill(action.text, { timeout: timeoutMs });
      break;
    case "select":
      await page
        .locator(action.selector)
        .first()
        .selectOption(action.value, { timeout: timeoutMs });
      break;
    case "press_key":
      await page.keyboard.press(action.key);
      break;
    case "scroll":
      await page.mouse.wheel(0, action.deltaY);
      break;
    case "wait":
      await page.waitForTimeout(action.ms);
      break;
    case "navigate":
      await page.goto(action.url, { timeout: timeoutMs });
      break;
    case "done":
      break;
  }
}

export async function runAgentLoop(
  page: Page,
  task: TaskSpec,
  adapter: ILLMAdapter,
  observer: IObserver,
  logger: TraceLogger,
  options: LoopOptions = {}
): Promise<LoopResult> {
  const timeoutMs = options.stepTimeoutMs ?? 10_000;
  const history: Array<{ step: number; action: AgentAction | null; error?: string }> = [];

  let invalidActions = 0;
  let tokensIn = 0;
  let tokensOut = 0;
  let costUsd = 0;
  let totalLatencyMs = 0;
  let reason: LoopResult["reason"] = "max_steps";
  let stepsTaken = 0;

  for (let step = 1; step <= task.max_steps; step++) {
    stepsTaken = step;
    const stepStart = Date.now();
    const observation = await observer.observe(page);

    const llmRes = await adapter.decideNextAction({
      taskId: task.id,
      goal: task.goal,
      step,
      observation,
      history,
    });

    tokensIn += llmRes.tokensIn;
    tokensOut += llmRes.tokensOut;
    costUsd += llmRes.costUsd;

    // Enforce per-run cost cap (from brief: "add a per-run cost cap")
    if (options.maxCostUsd !== undefined && costUsd >= options.maxCostUsd) {
      const overRecord: StepRecord = {
        step,
        timestamp: new Date().toISOString(),
        observationSummary: `${observation.mode} @ ${observation.url}`,
        action: null,
        validAction: false,
        error: `Cost cap exceeded: $${costUsd.toFixed(4)} >= $${options.maxCostUsd.toFixed(4)}`,
        latencyMs: Date.now() - stepStart,
        tokensIn: llmRes.tokensIn,
        tokensOut: llmRes.tokensOut,
        costUsd: llmRes.costUsd,
      };
      logger.logStep(overRecord);
      reason = "token_budget";
      break;
    }

    // Validate the returned action against our strict Zod schema
    const candidate = llmRes.action ?? (() => {
      try {
        return JSON.parse(llmRes.raw);
      } catch {
        return null;
      }
    })();

    const parsed = AgentActionSchema.safeParse(candidate);
    let stepError: string | undefined;
    let validAction = parsed.success;
    const action = parsed.success ? parsed.data : null;

    if (!parsed.success) {
      invalidActions++;
      stepError = `Invalid action: ${parsed.error.message}`;
    } else if (action && action.type !== "done") {
      try {
        await executeAction(page, action, timeoutMs);
      } catch (err) {
        stepError = err instanceof Error ? err.message : String(err);
      }
    }

    const latencyMs = Date.now() - stepStart;
    totalLatencyMs += latencyMs;

    let screenshotPath: string | undefined;
    if (options.captureScreenshots) {
      screenshotPath = `${logger.runDir}/step-${step}.png`;
      await page.screenshot({ path: screenshotPath }).catch(() => {
        screenshotPath = undefined;
      });
    }

    const record: StepRecord = {
      step,
      timestamp: new Date().toISOString(),
      observationSummary: `${observation.mode} @ ${observation.url}`,
      action,
      rawResponse: llmRes.raw,
      validAction,
      error: stepError,
      latencyMs,
      tokensIn: llmRes.tokensIn,
      tokensOut: llmRes.tokensOut,
      costUsd: llmRes.costUsd,
      screenshotPath,
    };
    logger.logStep(record);
    history.push({ step, action, error: stepError });

    if (action?.type === "done") {
      reason = "done";
      break;
    }
  }

  return {
    reason,
    steps: stepsTaken,
    invalidActions,
    tokensIn,
    tokensOut,
    costUsd,
    totalLatencyMs,
  };
}

/**
 * runner.ts — Runs one or more tasks against a browser + mock backend.
 *
 * Responsibilities:
 *   1. Reset mock backend state before each task (`POST /__reset`)
 *   2. Navigate Playwright to `appBaseUrl + task.start_url`
 *   3. Run the agent loop (observe -> decide -> execute)
 *   4. Run the deterministic success checker
 *   5. Save `summary.json` and `trace.jsonl` via TraceLogger
 */
import { chromium, type Browser } from "playwright";
import type { ILLMAdapter } from "../adapters/llmAdapter.js";
import type { IObserver } from "../observation/observer.js";
import { runSuccessCheck } from "../checkers/checker.js";
import { TraceLogger } from "../traceLogger.js";
import type { RunSummary, TaskSpec } from "../types.js";
import { runAgentLoop } from "./agentLoop.js";

export interface RunnerConfig {
  appBaseUrl: string;
  backendBaseUrl: string;
  outputDir: string;
  headless?: boolean;
  stepTimeoutMs?: number;
  captureScreenshots?: boolean;
}

export async function runSingleTask(
  browser: Browser,
  task: TaskSpec,
  adapter: ILLMAdapter,
  observer: IObserver,
  config: RunnerConfig,
  runIndex = 1
): Promise<RunSummary> {
  const startedAt = new Date().toISOString();
  const runId = `${task.id}__${adapter.modelName}__run${runIndex}__${Date.now()}`;
  const logger = new TraceLogger(config.outputDir, runId);

  // Reset backend state before every run so prior runs never leak into this one
  await fetch(`${config.backendBaseUrl}/__reset`, { method: "POST" });

  const context = await browser.newContext();
  const page = await context.newPage();

  try {
    const startUrl = new URL(task.start_url, config.appBaseUrl).toString();
    await page.goto(startUrl, { waitUntil: "networkidle" });

    const loopResult = await runAgentLoop(page, task, adapter, observer, logger, {
      stepTimeoutMs: config.stepTimeoutMs,
      captureScreenshots: config.captureScreenshots,
    });

    const checkResult = await runSuccessCheck(task.success_check, {
      page,
      backendBaseUrl: config.backendBaseUrl,
    });

    const summary: RunSummary = {
      runId,
      taskId: task.id,
      model: adapter.modelName,
      observationMode: observer.mode,
      success: checkResult.passed,
      reason: loopResult.reason,
      steps: loopResult.steps,
      invalidActions: loopResult.invalidActions,
      tokensIn: loopResult.tokensIn,
      tokensOut: loopResult.tokensOut,
      costUsd: loopResult.costUsd,
      totalLatencyMs: loopResult.totalLatencyMs,
      startedAt,
      finishedAt: new Date().toISOString(),
      checkerDetails: checkResult.details,
    };

    logger.writeSummary(summary);
    return summary;
  } finally {
    await context.close();
  }
}

export async function runTasks(
  tasks: TaskSpec[],
  adapter: ILLMAdapter,
  observer: IObserver,
  config: RunnerConfig,
  repeats = 1
): Promise<RunSummary[]> {
  const browser = await chromium.launch({ headless: config.headless ?? true });
  const summaries: RunSummary[] = [];

  try {
    for (const task of tasks) {
      for (let r = 1; r <= repeats; r++) {
        const summary = await runSingleTask(browser, task, adapter, observer, config, r);
        summaries.push(summary);
      }
    }
  } finally {
    await browser.close();
  }

  return summaries;
}

/**
 * traceLogger.ts — Records step-by-step JSONL traces and a final summary.json.
 *
 * WHY JSONL (one JSON object per line): if a run crashes mid-way, all earlier
 * steps are already flushed to disk and inspectable.
 */
import { appendFileSync, mkdirSync, writeFileSync } from "fs";
import { join } from "path";
import type { RunSummary, StepRecord } from "./types.js";

export class TraceLogger {
  readonly runDir: string;
  readonly tracePath: string;
  readonly summaryPath: string;

  constructor(outputRoot: string, runId: string) {
    this.runDir = join(outputRoot, runId);
    mkdirSync(this.runDir, { recursive: true });
    this.tracePath = join(this.runDir, "trace.jsonl");
    this.summaryPath = join(this.runDir, "summary.json");
  }

  logStep(record: StepRecord): void {
    appendFileSync(this.tracePath, JSON.stringify(record) + "\n", "utf-8");
  }

  writeSummary(summary: RunSummary): void {
    writeFileSync(this.summaryPath, JSON.stringify(summary, null, 2), "utf-8");
  }
}

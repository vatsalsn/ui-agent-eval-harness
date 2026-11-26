import { describe, it, expect } from "vitest";
import { mkdtempSync, readFileSync, rmSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { TraceLogger } from "./traceLogger.js";

describe("TraceLogger", () => {
  it("appends JSONL steps and writes summary.json", () => {
    const root = mkdtempSync(join(tmpdir(), "trace-test-"));
    try {
      const logger = new TraceLogger(root, "run-123");
      logger.logStep({
        step: 1,
        timestamp: "2026-01-01T00:00:00Z",
        observationSummary: "none @ http://localhost",
        action: { type: "click", selector: "button" },
        validAction: true,
        latencyMs: 12,
        tokensIn: 0,
        tokensOut: 0,
        costUsd: 0,
      });
      logger.writeSummary({
        runId: "run-123",
        taskId: "t-1",
        model: "mock-llm-v1",
        observationMode: "none",
        success: true,
        reason: "done",
        steps: 1,
        invalidActions: 0,
        tokensIn: 0,
        tokensOut: 0,
        costUsd: 0,
        totalLatencyMs: 12,
        startedAt: "2026-01-01T00:00:00Z",
        finishedAt: "2026-01-01T00:00:01Z",
      });

      const lines = readFileSync(logger.tracePath, "utf-8").trim().split("\n");
      expect(lines).toHaveLength(1);
      expect(JSON.parse(lines[0]).step).toBe(1);

      const summary = JSON.parse(readFileSync(logger.summaryPath, "utf-8"));
      expect(summary.success).toBe(true);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});

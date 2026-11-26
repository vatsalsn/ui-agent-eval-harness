/**
 * m1.e2e.ts — Milestone 1 end-to-end verification.
 *
 * Proves two critical properties:
 *   1. A scripted MockLLM passes all 5 tasks (5/5).
 *   2. A "do nothing" MockLLM fails all 5 tasks (0/5) — automated negative control.
 */
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { mkdtempSync, rmSync } from "fs";
import { tmpdir } from "os";
import { join, resolve } from "path";
import { createServer, type ViteDevServer } from "vite";
import { startBackendServer } from "../../backend/src/server.js";
import {
  loadTasksFromDir,
  MockLLMAdapter,
  createDoNothingMockLLM,
  NoopObserver,
  runTasks,
  type MockScriptMap,
  type TaskSpec,
} from "../../harness/src/index.js";

const PASSING_SCRIPTS: MockScriptMap = {
  "select-search-001": [
    { type: "type", selector: "#country-input", text: "Nor" },
    { type: "press_key", key: "ArrowDown" },
    { type: "press_key", key: "Enter" },
    { type: "click", selector: "button[type='submit']" },
    { type: "done", answer: "Norway submitted" },
  ],
  "menu-export-001": [
    { type: "click", selector: "dismissible-menu >> button.trigger" },
    { type: "click", selector: "dismissible-menu >> text=Export PDF" },
    { type: "done", answer: "Exported PDF" },
  ],
  "split-button-001": [
    { type: "click", selector: "split-button >> button.toggle" },
    { type: "click", selector: "split-button >> text=Save Draft" },
    { type: "done", answer: "Saved Draft" },
  ],
  "table-paginate-001": [
    { type: "click", selector: "button:has-text('Next')" },
    { type: "click", selector: "button:has-text('Alice Chen')" },
    { type: "done", answer: "Selected Alice Chen" },
  ],
  "modal-submit-001": [
    { type: "click", selector: "button:has-text('Edit Profile')" },
    { type: "type", selector: "#modal-name-input", text: "Test User" },
    { type: "click", selector: "button[type='submit']" },
    { type: "done", answer: "Saved Test User" },
  ],
};

describe("Milestone 1 End-to-End", () => {
  let backendClose: (() => Promise<void>) | undefined;
  let viteServer: ViteDevServer | undefined;
  let backendUrl: string;
  let appUrl: string;
  let tasks: TaskSpec[];
  let outputDir: string;

  beforeAll(async () => {
    const backend = await startBackendServer(0);
    backendClose = backend.close;
    backendUrl = `http://localhost:${backend.port}`;

    // Start Vite programmatic server with proxy pointing at our ephemeral backend port
    viteServer = await createServer({
      root: resolve("apps"),
      server: {
        port: 0,
        proxy: {
          "/api": backendUrl,
          "/__state": backendUrl,
          "/__reset": backendUrl,
        },
      },
      logLevel: "silent",
    });
    await viteServer.listen();
    const addr = viteServer.httpServer?.address();
    const vitePort = typeof addr === "object" && addr ? addr.port : 5173;
    appUrl = `http://localhost:${vitePort}`;

    tasks = loadTasksFromDir(resolve("tasks"));
    outputDir = mkdtempSync(join(tmpdir(), "m1-e2e-"));
  }, 30_000);

  afterAll(async () => {
    if (viteServer) await viteServer.close();
    if (backendClose) await backendClose();
    if (outputDir) rmSync(outputDir, { recursive: true, force: true });
  });

  it("scripted MockLLM passes 5/5 tasks", async () => {
    const adapter = new MockLLMAdapter(PASSING_SCRIPTS);
    const observer = new NoopObserver();
    const summaries = await runTasks(tasks, adapter, observer, {
      appBaseUrl: appUrl,
      backendBaseUrl: backendUrl,
      outputDir,
      headless: true,
    });

    expect(summaries).toHaveLength(5);
    for (const s of summaries) {
      expect(s.success, `Task ${s.taskId} failed: ${s.checkerDetails}`).toBe(true);
    }
  }, 60_000);

  it("do-nothing MockLLM fails 5/5 tasks (negative control)", async () => {
    const adapter = createDoNothingMockLLM();
    const observer = new NoopObserver();
    const summaries = await runTasks(tasks, adapter, observer, {
      appBaseUrl: appUrl,
      backendBaseUrl: backendUrl,
      outputDir,
      headless: true,
    });

    expect(summaries).toHaveLength(5);
    for (const s of summaries) {
      expect(s.success, `Task ${s.taskId} passed unexpectedly!`).toBe(false);
    }
  }, 60_000);
});

/**
 * m1.e2e.ts — Milestone 1+2 end-to-end verification.
 *
 * Proves:
 *   1. A scripted MockLLM passes all 15 tasks (15/15).
 *   2. A "do nothing" MockLLM fails all 15 tasks (0/15) — negative control.
 *   3. The accessibility-tree observer produces non-empty text.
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
import { A11yTreeObserver } from "../../harness/src/observation/a11yTreeObserver.js";

// Scripts for all 15 tasks — each produces the exact actions needed to pass
const PASSING_SCRIPTS: MockScriptMap = {
  // === M1 original 5 tasks ===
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

  // === M2 additional 10 tasks ===
  "select-search-002": [
    { type: "type", selector: "#country-input", text: "Sw" },
    { type: "press_key", key: "ArrowDown" },   // Sweden (first match)
    { type: "press_key", key: "Enter" },
    { type: "click", selector: "button[type='submit']" },
    { type: "done", answer: "Sweden submitted" },
  ],
  "select-search-003": [
    { type: "type", selector: "#country-input", text: "United" },
    { type: "click", selector: "li[data-value='United Kingdom']" },
    { type: "click", selector: "button[type='submit']" },
    { type: "done", answer: "United Kingdom submitted" },
  ],
  "menu-export-002": [
    { type: "click", selector: "dismissible-menu >> button.trigger" },
    { type: "click", selector: "dismissible-menu >> text=Delete" },
    { type: "done", answer: "Deleted" },
  ],
  "menu-share-003": [
    { type: "click", selector: "dismissible-menu >> button.trigger" },
    { type: "click", selector: "dismissible-menu >> text=Share Link" },
    { type: "done", answer: "Shared Link" },
  ],
  "split-button-002": [
    { type: "click", selector: "split-button >> button.toggle" },
    { type: "click", selector: "split-button >> text=Schedule" },
    { type: "done", answer: "Scheduled" },
  ],
  "split-button-003": [
    { type: "click", selector: "split-button >> button.primary" },
    { type: "done", answer: "Published" },
  ],
  "table-paginate-002": [
    { type: "click", selector: "button:has-text('Next')" },
    { type: "click", selector: "button:has-text('George Lin')" },
    { type: "done", answer: "Selected George Lin" },
  ],
  "table-select-003": [
    { type: "click", selector: "button:has-text('Bella Gomez')" },
    { type: "done", answer: "Selected Bella Gomez" },
  ],
  "modal-submit-002": [
    { type: "click", selector: "button:has-text('Edit Profile')" },
    { type: "type", selector: "#modal-name-input", text: "Jane Doe" },
    { type: "click", selector: "button:has-text('Cancel')" },
    { type: "click", selector: "button:has-text('Edit Profile')" },
    { type: "type", selector: "#modal-name-input", text: "Admin User" },
    { type: "click", selector: "button[type='submit']" },
    { type: "done", answer: "Saved Admin User" },
  ],
  "modal-submit-003": [
    { type: "click", selector: "button:has-text('Edit Profile')" },
    { type: "click", selector: "button[type='submit']" },
    { type: "wait", ms: 300 },
    { type: "type", selector: "#modal-name-input", text: "Recovery Test" },
    { type: "click", selector: "button[type='submit']" },
    { type: "done", answer: "Saved Recovery Test" },
  ],
};

describe("Milestone 2 End-to-End", () => {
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
    outputDir = mkdtempSync(join(tmpdir(), "m2-e2e-"));
  }, 30_000);

  afterAll(async () => {
    if (viteServer) await viteServer.close();
    if (backendClose) await backendClose();
    if (outputDir) rmSync(outputDir, { recursive: true, force: true });
  });

  it("loads all 15 tasks", () => {
    expect(tasks).toHaveLength(15);
  });

  it("scripted MockLLM passes 15/15 tasks", async () => {
    const adapter = new MockLLMAdapter(PASSING_SCRIPTS);
    const observer = new NoopObserver();
    const summaries = await runTasks(tasks, adapter, observer, {
      appBaseUrl: appUrl,
      backendBaseUrl: backendUrl,
      outputDir,
      headless: true,
    });

    expect(summaries).toHaveLength(15);
    const failures = summaries.filter((s) => !s.success);
    if (failures.length > 0) {
      const details = failures
        .map((f) => `  ${f.taskId}: ${f.checkerDetails}`)
        .join("\n");
      expect.fail(`${failures.length} task(s) failed:\n${details}`);
    }
  }, 120_000);

  it("do-nothing MockLLM fails 15/15 tasks (negative control)", async () => {
    const adapter = createDoNothingMockLLM();
    const observer = new NoopObserver();
    const summaries = await runTasks(tasks, adapter, observer, {
      appBaseUrl: appUrl,
      backendBaseUrl: backendUrl,
      outputDir,
      headless: true,
    });

    expect(summaries).toHaveLength(15);
    for (const s of summaries) {
      expect(s.success, `Task ${s.taskId} passed unexpectedly!`).toBe(false);
    }
  }, 120_000);

  it("accessibility tree observer produces non-empty text", async () => {
    const { chromium } = await import("playwright");
    const browser = await chromium.launch({ headless: true });
    const page = await browser.newPage();
    try {
      await page.goto(`${appUrl}/select/`, { waitUntil: "networkidle" });
      const observer = new A11yTreeObserver();
      const obs = await observer.observe(page);
      expect(obs.mode).toBe("a11y_tree");
      expect(obs.text).toBeDefined();
      expect(obs.text!.length).toBeGreaterThan(20);
      // Should contain recognizable page elements
      expect(obs.text).toMatch(/country|combobox|button|submit/i);
    } finally {
      await browser.close();
    }
  }, 30_000);
});

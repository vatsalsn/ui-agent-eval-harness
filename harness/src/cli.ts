/**
 * cli.ts — CLI entry point for running an evaluation experiment from config.
 *
 * Usage:
 *   tsx harness/src/cli.ts run --config config/experiment.example.yaml
 *
 * M2 additions: supports provider selection (mock, mock-do-nothing, openai),
 * observation modes, cost caps, and all 15 tasks.
 */
import { readFileSync } from "fs";
import { resolve } from "path";
import { parse as parseYaml } from "yaml";
import { z } from "zod";
import { loadTasksFromDir } from "./taskLoader.js";
import { createAdapter, type AdapterConfig } from "./adapters/adapterFactory.js";
import { createObserver } from "./observation/observerFactory.js";
import type { ObservationMode } from "./types.js";
import { runTasks } from "./runner/runner.js";

const ExperimentConfigSchema = z.object({
  tasks_dir: z.string().default("tasks"),
  app_base_url: z.string().default("http://localhost:5173"),
  backend_base_url: z.string().default("http://localhost:3100"),
  output_dir: z.string().default("results/traces"),
  repeats: z.number().int().positive().default(1),
  headless: z.boolean().default(true),
  provider: z.enum(["mock", "mock-do-nothing", "openai"]).default("mock-do-nothing"),
  model: z.string().default("mock-do-nothing-v1"),
  observation_mode: z
    .enum(["none", "a11y_tree", "screenshot", "screenshot_and_tree", "simplified_dom"])
    .default("none"),
  api_key: z.string().optional(),
  base_url: z.string().optional(),
  temperature: z.number().nonnegative().default(0),
  max_tokens: z.number().int().positive().default(1024),
  max_cost_usd: z.number().positive().default(0.5),
  seed: z.number().int().optional(),
  capture_screenshots: z.boolean().default(false),
});

async function main() {
  const args = process.argv.slice(2);
  const cmd = args[0];
  if (cmd !== "run") {
    console.error("Usage: cli.ts run --config <path/to/experiment.yaml>");
    process.exit(1);
  }

  const configIdx = args.indexOf("--config");
  const configPath =
    configIdx >= 0 ? args[configIdx + 1] : "config/experiment.example.yaml";
  const raw = readFileSync(resolve(configPath), "utf-8");
  const config = ExperimentConfigSchema.parse(parseYaml(raw));

  // API key: config file -> env var -> undefined (mock adapters don't need one)
  const apiKey =
    config.api_key ??
    process.env.OPENAI_API_KEY ??
    process.env.LLM_API_KEY;

  const adapterConfig: AdapterConfig = {
    provider: config.provider,
    model: config.model,
    apiKey,
    baseUrl: config.base_url,
    temperature: config.temperature,
    maxTokens: config.max_tokens,
    maxCostUsd: config.max_cost_usd,
    seed: config.seed,
  };

  const tasks = loadTasksFromDir(resolve(config.tasks_dir));
  const adapter = createAdapter(adapterConfig);
  const observer = createObserver(config.observation_mode as ObservationMode);

  console.log(
    `Running ${tasks.length} task(s) x ${config.repeats} repeat(s) ` +
      `with ${adapter.modelName} (${config.observation_mode} observation)...`
  );
  if (config.provider === "openai") {
    console.log(`  Cost cap: $${config.max_cost_usd.toFixed(2)} per run`);
  }

  const summaries = await runTasks(
    tasks,
    adapter,
    observer,
    {
      appBaseUrl: config.app_base_url,
      backendBaseUrl: config.backend_base_url,
      outputDir: resolve(config.output_dir),
      headless: config.headless,
      captureScreenshots: config.capture_screenshots,
    },
    config.repeats
  );

  const passed = summaries.filter((s) => s.success).length;
  const totalCost = summaries.reduce((sum, s) => sum + s.costUsd, 0);
  console.log(`\nDone: ${passed}/${summaries.length} passed. Total cost: $${totalCost.toFixed(4)}`);
  for (const s of summaries) {
    console.log(
      `  ${s.success ? "PASS" : "FAIL"}  ${s.taskId} (${s.steps} steps, $${s.costUsd.toFixed(4)}) - ${s.checkerDetails}`
    );
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

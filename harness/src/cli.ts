/**
 * cli.ts — CLI entry point for running an evaluation experiment from config.
 *
 * Usage:
 *   tsx harness/src/cli.ts run --config config/experiment.example.yaml
 */
import { readFileSync } from "fs";
import { resolve } from "path";
import { parse as parseYaml } from "yaml";
import { z } from "zod";
import { loadTasksFromDir } from "./taskLoader.js";
import { createDoNothingMockLLM } from "./adapters/mockLlm.js";
import { NoopObserver } from "./observation/observer.js";
import { runTasks } from "./runner/runner.js";

const ExperimentConfigSchema = z.object({
  tasks_dir: z.string().default("tasks"),
  app_base_url: z.string().default("http://localhost:5173"),
  backend_base_url: z.string().default("http://localhost:3100"),
  output_dir: z.string().default("results/traces"),
  repeats: z.number().int().positive().default(1),
  headless: z.boolean().default(true),
  model: z.enum(["mock-do-nothing"]).default("mock-do-nothing"),
});

async function main() {
  const args = process.argv.slice(2);
  const cmd = args[0];
  if (cmd !== "run") {
    console.error("Usage: cli.ts run --config <path/to/experiment.yaml>");
    process.exit(1);
  }

  const configIdx = args.indexOf("--config");
  const configPath = configIdx >= 0 ? args[configIdx + 1] : "config/experiment.example.yaml";
  const raw = readFileSync(resolve(configPath), "utf-8");
  const config = ExperimentConfigSchema.parse(parseYaml(raw));

  const tasks = loadTasksFromDir(resolve(config.tasks_dir));
  const adapter = createDoNothingMockLLM();
  const observer = new NoopObserver();

  console.log(`Running ${tasks.length} task(s) x ${config.repeats} repeat(s) with ${adapter.modelName}...`);
  const summaries = await runTasks(
    tasks,
    adapter,
    observer,
    {
      appBaseUrl: config.app_base_url,
      backendBaseUrl: config.backend_base_url,
      outputDir: resolve(config.output_dir),
      headless: config.headless,
    },
    config.repeats
  );

  const passed = summaries.filter((s) => s.success).length;
  console.log(`Done: ${passed}/${summaries.length} passed.`);
  for (const s of summaries) {
    console.log(`  ${s.success ? "PASS" : "FAIL"}  ${s.taskId} (${s.steps} steps) - ${s.checkerDetails}`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

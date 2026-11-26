/**
 * taskLoader.ts — Loads and validates YAML task specifications.
 *
 * WHY: Failing loudly on malformed YAML or missing fields prevents silent
 * evaluation bugs (e.g. a misspelled checker type passing or failing by accident).
 */
import { readFileSync, readdirSync } from "fs";
import { join, extname } from "path";
import { parse as parseYaml } from "yaml";
import { TaskSchema, type TaskSpec } from "./types.js";

export function loadTaskFromFile(filePath: string): TaskSpec {
  const raw = readFileSync(filePath, "utf-8");
  const parsed = parseYaml(raw);
  const result = TaskSchema.safeParse(parsed);
  if (!result.success) {
    const issues = result.error.issues
      .map((i) => `  - ${i.path.join(".")}: ${i.message}`)
      .join("\n");
    throw new Error(`Invalid task file "${filePath}":\n${issues}`);
  }
  return result.data;
}

export function loadTasksFromDir(dirPath: string): TaskSpec[] {
  const entries = readdirSync(dirPath)
    .filter((f) => extname(f) === ".yaml" || extname(f) === ".yml")
    .sort();
  return entries.map((f) => loadTaskFromFile(join(dirPath, f)));
}

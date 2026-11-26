import { describe, it, expect } from "vitest";
import { mkdtempSync, writeFileSync, rmSync } from "fs";
import { tmpdir } from "os";
import { join, resolve } from "path";
import { loadTaskFromFile, loadTasksFromDir } from "./taskLoader.js";

describe("taskLoader", () => {
  it("loads all 5 M1 tasks from tasks/", () => {
    const tasks = loadTasksFromDir(resolve("tasks"));
    expect(tasks.length).toBe(5);
    expect(tasks.map((t) => t.id)).toContain("select-search-001");
  });

  it("fails loudly on invalid task YAML", () => {
    const dir = mkdtempSync(join(tmpdir(), "task-test-"));
    try {
      const badFile = join(dir, "bad.yaml");
      writeFileSync(badFile, "id: only-id\n", "utf-8");
      expect(() => loadTaskFromFile(badFile)).toThrow(/Invalid task file/);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

/**
 * checker.ts — Deterministic success checker interface and factory.
 *
 * WHY: Headline pass/fail is strictly programmatic — never judged by an LLM.
 */
import type { Page } from "playwright";
import type { SuccessCheckSpec } from "../types.js";
import { checkDomState } from "./domStateChecker.js";
import { checkBackendLog } from "./backendLogChecker.js";
import { checkUrlMatches } from "./urlChecker.js";

export interface CheckerResult {
  passed: boolean;
  details: string;
}

export interface CheckerContext {
  page: Page;
  backendBaseUrl: string;
}

export async function runSuccessCheck(
  spec: SuccessCheckSpec,
  ctx: CheckerContext
): Promise<CheckerResult> {
  switch (spec.type) {
    case "dom_state":
      return checkDomState(ctx.page, spec.params);
    case "backend_log":
      return checkBackendLog(ctx.backendBaseUrl, spec.params);
    case "url_matches":
      return checkUrlMatches(ctx.page, spec.params);
    case "storage_equals": {
      const actual = await ctx.page.evaluate(
        (k) => window.localStorage.getItem(k),
        spec.params.key
      );
      const passed = actual === spec.params.equals;
      return {
        passed,
        details: `localStorage["${spec.params.key}"] = ${JSON.stringify(actual)} (expected ${JSON.stringify(spec.params.equals)})`,
      };
    }
  }
}

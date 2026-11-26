import type { Page } from "playwright";
import type { CheckerResult } from "./checker.js";

export async function checkUrlMatches(
  page: Page,
  params: { pattern: string }
): Promise<CheckerResult> {
  const url = page.url();
  const regex = new RegExp(params.pattern);
  const passed = regex.test(url);
  return {
    passed,
    details: `URL "${url}" ${passed ? "matches" : "does not match"} /${params.pattern}/`,
  };
}

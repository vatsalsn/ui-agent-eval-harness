import type { Page } from "playwright";
import type { CheckerResult } from "./checker.js";

export interface DomStateParams {
  selector: string;
  attribute: string;
  equals: string;
}

export async function checkDomState(
  page: Page,
  params: DomStateParams
): Promise<CheckerResult> {
  const locator = page.locator(params.selector).first();
  const count = await locator.count();
  if (count === 0) {
    return {
      passed: false,
      details: `Element "${params.selector}" not found on page.`,
    };
  }
  const actual = await locator.getAttribute(params.attribute);
  const passed = actual === params.equals;
  return {
    passed,
    details: `${params.selector}[${params.attribute}] = ${JSON.stringify(actual)} (expected ${JSON.stringify(params.equals)})`,
  };
}

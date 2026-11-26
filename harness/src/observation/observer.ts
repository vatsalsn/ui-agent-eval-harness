/**
 * observer.ts — Pluggable observation interface.
 *
 * WHY an interface here in M1: M2 will implement `a11y_tree`, `simplified_dom`,
 * `screenshot`, and `screenshot_and_tree` observers for RQ2 ablations.
 * Defining the interface in M1 lets the agent loop depend on IObserver right
 * away using a minimal `NoopObserver` for MockLLM.
 */
import type { Page } from "playwright";
import type { Observation, ObservationMode } from "../types.js";

export interface IObserver {
  readonly mode: ObservationMode;
  observe(page: Page): Promise<Observation>;
}

export class NoopObserver implements IObserver {
  readonly mode: ObservationMode = "none";

  async observe(page: Page): Promise<Observation> {
    return {
      mode: this.mode,
      url: page.url(),
      title: await page.title(),
    };
  }
}

/**
 * observerFactory.ts — Creates the right observer based on config.
 */
import type { ObservationMode } from "../types.js";
import type { IObserver } from "./observer.js";
import { NoopObserver } from "./observer.js";
import {
  A11yTreeObserver,
  ScreenshotObserver,
  ScreenshotAndTreeObserver,
} from "./a11yTreeObserver.js";

export function createObserver(mode: ObservationMode): IObserver {
  switch (mode) {
    case "none":
      return new NoopObserver();
    case "a11y_tree":
      return new A11yTreeObserver();
    case "screenshot":
      return new ScreenshotObserver();
    case "screenshot_and_tree":
      return new ScreenshotAndTreeObserver();
    case "simplified_dom":
      // TODO M3: implement simplified DOM extraction
      return new NoopObserver();
    default:
      throw new Error(`Unknown observation mode: ${mode}`);
  }
}

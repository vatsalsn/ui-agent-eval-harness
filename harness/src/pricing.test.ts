import { describe, it, expect } from "vitest";
import { computeCost, resetPricingCache } from "./pricing.js";

describe("pricing", () => {
  it("computes cost from built-in defaults for known models", () => {
    resetPricingCache();
    // gpt-4o: $2.5/1M in, $10/1M out
    // 1000 input tokens + 500 output tokens
    const cost = computeCost("gpt-4o", 1000, 500);
    expect(cost).toBeCloseTo(0.0025 + 0.005, 6); // $0.0075
  });

  it("returns 0 for unknown models", () => {
    resetPricingCache();
    expect(computeCost("unknown-model", 1000, 500)).toBe(0);
  });

  it("returns 0 for mock models", () => {
    resetPricingCache();
    expect(computeCost("mock-llm-v1", 1000, 500)).toBe(0);
  });
});

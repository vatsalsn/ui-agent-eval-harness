import { describe, it, expect } from "vitest";
import { matchesPartialObject } from "./backendLogChecker.js";

describe("matchesPartialObject", () => {
  it("matches when all expected keys equal actual values", () => {
    expect(matchesPartialObject({ country: "Norway", extra: 1 }, { country: "Norway" })).toBe(true);
  });

  it("returns false when a key differs or is missing", () => {
    expect(matchesPartialObject({ country: "Sweden" }, { country: "Norway" })).toBe(false);
    expect(matchesPartialObject(null, { country: "Norway" })).toBe(false);
  });
});

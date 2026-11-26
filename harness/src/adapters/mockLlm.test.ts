import { describe, it, expect } from "vitest";
import { MockLLMAdapter, createDoNothingMockLLM } from "./mockLlm.js";

describe("MockLLMAdapter", () => {
  const dummyObs = { mode: "none" as const, url: "http://localhost/", title: "Test" };

  it("replays scripted actions in order and falls back to done", async () => {
    const mock = new MockLLMAdapter({
      "t-1": [
        { type: "click", selector: "#btn" },
        { type: "done", answer: "ok" },
      ],
    });

    const r1 = await mock.decideNextAction({
      taskId: "t-1",
      goal: "g",
      step: 1,
      observation: dummyObs,
      history: [],
    });
    expect(r1.action).toEqual({ type: "click", selector: "#btn" });

    const r2 = await mock.decideNextAction({
      taskId: "t-1",
      goal: "g",
      step: 2,
      observation: dummyObs,
      history: [],
    });
    expect(r2.action).toEqual({ type: "done", answer: "ok" });

    // Exhausted script returns done
    const r3 = await mock.decideNextAction({
      taskId: "t-1",
      goal: "g",
      step: 3,
      observation: dummyObs,
      history: [],
    });
    expect(r3.action?.type).toBe("done");
  });

  it("do-nothing mock immediately returns done", async () => {
    const mock = createDoNothingMockLLM();
    const res = await mock.decideNextAction({
      taskId: "any",
      goal: "g",
      step: 1,
      observation: dummyObs,
      history: [],
    });
    expect(res.action?.type).toBe("done");
  });
});

import { describe, it, expect, afterEach } from "vitest";
import { startBackendServer } from "./server.js";

describe("mock backend", () => {
  let closeServer: (() => Promise<void>) | undefined;

  afterEach(async () => {
    if (closeServer) {
      await closeServer();
      closeServer = undefined;
    }
  });

  it("records /api/* requests and resets on /__reset", async () => {
    const srv = await startBackendServer(0);
    closeServer = srv.close;
    const base = `http://localhost:${srv.port}`;

    // Initially empty
    const initRes = await fetch(`${base}/__state`);
    expect(await initRes.json()).toEqual({ requests: [] });

    // Submit payload
    const postRes = await fetch(`${base}/api/submit`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ country: "Norway" }),
    });
    expect(postRes.status).toBe(200);

    const stateRes = await fetch(`${base}/__state`);
    const state = (await stateRes.json()) as { requests: Array<{ path: string; body: unknown }> };
    expect(state.requests).toHaveLength(1);
    expect(state.requests[0].path).toBe("/api/submit");
    expect(state.requests[0].body).toEqual({ country: "Norway" });

    // Reset clears recorded requests
    await fetch(`${base}/__reset`, { method: "POST" });
    const afterReset = await fetch(`${base}/__state`);
    expect(await afterReset.json()).toEqual({ requests: [] });
  });
});

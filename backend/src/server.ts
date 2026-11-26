/**
 * server.ts — Mock backend server for deterministic server-side scoring.
 *
 * WHY a mock backend: browser-only checks (like DOM text) can sometimes be
 * fooled or spoofed. Recording actual HTTP requests on a tiny Express server
 * lets the success checker verify that a form really submitted its payload.
 *
 * Endpoints:
 *   POST /api/*    -> records { method, path, body, timestamp } and returns 200
 *   GET  /__state  -> returns { requests: [...] }
 *   POST /__reset  -> clears recorded requests
 */
import express, { type Express, type Request, type Response } from "express";
import type { Server } from "http";
import { fileURLToPath } from "url";

export interface RecordedRequest {
  method: string;
  path: string;
  body: unknown;
  timestamp: string;
}

export function createBackendApp(): {
  app: Express;
  getRequests: () => RecordedRequest[];
  reset: () => void;
} {
  const app = express();
  app.use(express.json());

  let requests: RecordedRequest[] = [];

  app.get("/__state", (_req: Request, res: Response) => {
    res.json({ requests });
  });

  app.post("/__reset", (_req: Request, res: Response) => {
    requests = [];
    res.json({ ok: true });
  });

  // Catch-all for any /api/* route used by the test apps
  app.all("/api/*", (req: Request, res: Response) => {
    const entry: RecordedRequest = {
      method: req.method,
      path: req.path,
      body: req.body ?? {},
      timestamp: new Date().toISOString(),
    };
    requests.push(entry);
    res.status(200).json({ ok: true, recorded: entry });
  });

  return {
    app,
    getRequests: () => [...requests],
    reset: () => {
      requests = [];
    },
  };
}

export function startBackendServer(port = 3100): Promise<{
  server: Server;
  port: number;
  close: () => Promise<void>;
}> {
  const { app } = createBackendApp();
  return new Promise((resolve, reject) => {
    const server = app.listen(port, () => {
      const addr = server.address();
      const actualPort = typeof addr === "object" && addr ? addr.port : port;
      resolve({
        server,
        port: actualPort,
        close: () =>
          new Promise<void>((res, rej) => {
            server.close((err) => (err ? rej(err) : res()));
          }),
      });
    });
    server.on("error", reject);
  });
}

// Run standalone when invoked directly (`tsx src/server.ts`)
const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isMain) {
  const port = Number(process.env.BACKEND_PORT ?? 3100);
  startBackendServer(port).then(({ port: p }) => {
    console.log(`Mock backend listening on http://localhost:${p}`);
  });
}

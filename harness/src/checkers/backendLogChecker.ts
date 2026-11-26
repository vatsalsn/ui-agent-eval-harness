import type { CheckerResult } from "./checker.js";

export interface BackendLogParams {
  endpoint: string;
  body_contains: Record<string, unknown>;
}

interface BackendStateResponse {
  requests: Array<{
    method: string;
    path: string;
    body: Record<string, unknown>;
    timestamp: string;
  }>;
}

export function matchesPartialObject(
  actual: unknown,
  expected: Record<string, unknown>
): boolean {
  if (typeof actual !== "object" || actual === null) return false;
  const record = actual as Record<string, unknown>;
  return Object.entries(expected).every(([k, v]) => record[k] === v);
}

export async function checkBackendLog(
  backendBaseUrl: string,
  params: BackendLogParams
): Promise<CheckerResult> {
  const res = await fetch(`${backendBaseUrl}/__state`);
  if (!res.ok) {
    return {
      passed: false,
      details: `Failed to query backend /__state: HTTP ${res.status}`,
    };
  }
  const data = (await res.json()) as BackendStateResponse;
  const matched = data.requests.some(
    (r) =>
      r.path === params.endpoint &&
      matchesPartialObject(r.body, params.body_contains)
  );
  return {
    passed: matched,
    details: matched
      ? `Found matching request to ${params.endpoint}`
      : `No request to ${params.endpoint} matching ${JSON.stringify(params.body_contains)} (total recorded: ${data.requests.length})`,
  };
}

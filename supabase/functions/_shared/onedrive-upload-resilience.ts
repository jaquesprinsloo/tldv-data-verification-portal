// Retry temporary Microsoft/gateway failures so large manual-risk files still mirror to OneDrive.
export const TRANSIENT_STATUSES = new Set([408, 409, 423, 425, 429, 500, 502, 503, 504]);

export function isTransientStatus(status: number) {
  return TRANSIENT_STATUSES.has(status);
}

export async function readResponseBody(res: Response): Promise<{ json: any; text: string }> {
  const text = await res.text().catch(() => "");
  if (!text) return { json: null, text: "" };
  try {
    return { json: JSON.parse(text), text };
  } catch {
    return { json: null, text };
  }
}

export function describeOneDriveFailure(stage: string, status: number, body: { json: any; text: string }) {
  const detail = body.json?.error?.message || body.json?.message || body.text || "No details returned";
  return `${stage} failed [${status}]: ${String(detail).slice(0, 300)}`;
}

export function nextExpectedOffset(session: any): number | null {
  const first = Array.isArray(session?.nextExpectedRanges) ? session.nextExpectedRanges[0] : null;
  const start = typeof first === "string" ? Number(first.split("-")[0]) : NaN;
  return Number.isSafeInteger(start) && start >= 0 ? start : null;
}

export async function retryTransient<T>(
  operation: (attempt: number) => Promise<T>,
  shouldRetry: (value: T) => boolean,
  attempts = 5,
  wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms)),
): Promise<T> {
  let last: T | undefined;
  let lastError: unknown;
  for (let attempt = 0; attempt < attempts; attempt++) {
    try {
      last = await operation(attempt);
      if (!shouldRetry(last)) return last;
      lastError = undefined;
    } catch (error) {
      lastError = error;
    }
    if (attempt < attempts - 1) await wait(Math.min(8000, 700 * 2 ** attempt));
  }
  if (lastError) throw lastError;
  return last as T;
}

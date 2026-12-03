import { describe, expect, it } from 'bun:test';
import { describeOneDriveFailure, nextExpectedOffset, readResponseBody, retryTransient } from './onedrive-upload-resilience.ts';

describe('OneDrive upload resilience', () => {
  it('reports a plain-text upstream connection error instead of crashing on JSON parsing', async () => {
    const body = await readResponseBody(new Response('upstream connect error or disconnect/reset before headers', { status: 503 }));
    expect(describeOneDriveFailure('OneDrive upload session', 503, body)).toContain('upstream connect error');
  });

  it('retries a temporary Microsoft connection failure before giving up', async () => {
    const statuses = [503, 503, 200];
    let calls = 0;
    const status = await retryTransient(async () => statuses[calls++], (s) => s === 503, 5, async () => {});
    expect(status).toBe(200);
    expect(calls).toBe(3);
  });

  it('resumes a large file from the byte offset Microsoft still expects', () => {
    expect(nextExpectedOffset({ nextExpectedRanges: ['3276800-'] })).toBe(3276800);
  });
});

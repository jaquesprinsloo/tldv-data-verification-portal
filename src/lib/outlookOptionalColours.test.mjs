import { test, expect } from 'bun:test';
import { optionalColours } from '../../supabase/functions/outlook-calendar/optionalColours.ts';

test('a thrown colour failure preserves a successful calendar read', async () => {
  for (const error of [new Error('network failure'), new SyntaxError('invalid JSON'), new TypeError('invalid next link')]) {
    const [calendar, colours] = await Promise.all([
      Promise.resolve({ ok: true, items: [{ id: 'event-1' }] }),
      optionalColours(async () => { throw error; }),
    ]);
    expect(calendar.items).toEqual([{ id: 'event-1' }]);
    expect(colours).toEqual({ ok: false });
  }
});

test('successful colours are preserved and calendar failures still reject', async () => {
  const colours = { ok: true, items: [{ displayName: 'Ruan', color: 'preset0' }] };
  expect(await optionalColours(async () => colours)).toEqual(colours);
  await expect(Promise.all([
    Promise.reject(new Error('calendar failed')),
    optionalColours(async () => colours),
  ])).rejects.toThrow('calendar failed');
});
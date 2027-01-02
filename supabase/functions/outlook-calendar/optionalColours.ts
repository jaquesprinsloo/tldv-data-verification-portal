// Category colours must never prevent a successful calendar read from being shown.
export async function optionalColours<T>(read: () => Promise<T>): Promise<T | { ok: false }> {
  try {
    return await read();
  } catch {
    return { ok: false };
  }
}
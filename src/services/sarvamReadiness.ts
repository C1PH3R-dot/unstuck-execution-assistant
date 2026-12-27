export type SarvamReadiness =
  | {status: 'available'}
  | {status: 'missing'}
  | {status: 'unavailable'};

/** Reads only the public configured flag; never surfaces model or environment data. */
export async function checkSarvamReadiness(
  fetchImpl: typeof fetch = fetch,
  timeoutMs = 5000
): Promise<SarvamReadiness> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetchImpl('/api/sarvam/status', {signal: controller.signal});
    if (!response.ok) return {status: 'unavailable'};
    const body = await response.json() as {configured?: unknown};
    if (typeof body.configured !== 'boolean') return {status: 'unavailable'};
    return {status: body.configured ? 'available' : 'missing'};
  } catch {
    return {status: 'unavailable'};
  } finally {
    clearTimeout(timeout);
  }
}

let readinessRequest: Promise<SarvamReadiness> | undefined;
export function getSarvamReadiness(): Promise<SarvamReadiness> {
  readinessRequest ??= checkSarvamReadiness();
  return readinessRequest;
}

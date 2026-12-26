import {SarvamClientError} from './sarvamClient.ts';

const PRISM_URL = 'https://api.sarvam.ai/v2/systemone';
export const PRISM_MODEL = 'sarvam-prism';

export interface PrismQuestion {
  type: 'choice' | 'score' | 'noul';
  instructions: string;
  criteria?: Record<string, string> | string[];
}

export interface PrismDecisionRequest {
  state: string | Record<string, unknown>;
  questions: Record<string, PrismQuestion>;
}

export interface PrismAnswer {
  type: string;
  choice?: string;
  score?: number;
  confidence?: number;
  probabilities?: Record<string, number>;
}

export async function decideWithPrism(
  input: PrismDecisionRequest,
  fetchImpl: typeof fetch = fetch
): Promise<{model: string; answers: Record<string, PrismAnswer>}> {
  if (!input || typeof input.state !== 'string' && (typeof input.state !== 'object' || input.state === null) ||
      !input.questions || typeof input.questions !== 'object' || Object.keys(input.questions).length === 0) {
    throw new SarvamClientError('A decision state and at least one question are required.', 400);
  }
  const key = process.env.SARVAM_API_KEY?.trim();
  if (!key) throw new SarvamClientError('Sarvam API key is not configured on the server.', 503);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20_000);
  try {
    const response = await fetchImpl(PRISM_URL, {
      method: 'POST',
      headers: {'Content-Type': 'application/json', 'api-subscription-key': key},
      body: JSON.stringify({...input, model: PRISM_MODEL}),
      signal: controller.signal,
    });
    if (!response.ok) {
      if (response.status === 401 || response.status === 403) throw new SarvamClientError('Sarvam decision authentication failed.', 502);
      if (response.status === 429) throw new SarvamClientError('Sarvam decision rate limit exceeded. Please try again later.', 429);
      throw new SarvamClientError('Sarvam decision request failed.', 502);
    }
    const result = await response.json().catch(() => null) as {model?: unknown; answers?: unknown} | null;
    if (!result || typeof result.answers !== 'object' || result.answers === null || Array.isArray(result.answers)) {
      throw new SarvamClientError('Sarvam returned an unexpected decision response.', 502);
    }
    return {model: typeof result.model === 'string' ? result.model : PRISM_MODEL, answers: result.answers as Record<string, PrismAnswer>};
  } catch (error) {
    if (error instanceof SarvamClientError) throw error;
    if (error instanceof Error && error.name === 'AbortError') throw new SarvamClientError('Sarvam decision request timed out.', 504);
    throw new SarvamClientError('Unable to reach Sarvam decisions.', 502);
  } finally {
    clearTimeout(timeout);
  }
}

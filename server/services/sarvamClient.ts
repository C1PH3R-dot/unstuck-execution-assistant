const SARVAM_CHAT_COMPLETIONS_URL = 'https://api.sarvam.ai/v2/chat/completions';
const DEFAULT_SARVAM_MODEL = 'sarvam-105b';
const DEFAULT_TIMEOUT_MS = 15_000;
const MAX_TIMEOUT_MS = 30_000;
const DEFAULT_MAX_TOKENS = 900;
const MAX_ALLOWED_TOKENS = 4096;

export interface SarvamChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface SarvamCompletionOptions {
  messages: SarvamChatMessage[];
  maxTokens?: number;
  temperature?: number;
  timeoutMs?: number;
  reasoningEffort?: 'none' | 'low' | 'medium' | 'high';
  responseFormat?: {type: 'json_object'};
}

export interface SarvamCompletionResult {
  content: string;
  model: string;
  finishReason?: string;
}

export interface SarvamConfigStatus {
  configured: boolean;
  model: string;
}

export class SarvamClientError extends Error {
  readonly statusCode: number;

  constructor(message: string, statusCode = 500) {
    super(message);
    this.name = 'SarvamClientError';
    this.statusCode = statusCode;
  }
}

function resolveModel(): string {
  const raw = process.env.SARVAM_TASK_MODEL?.trim();
  return raw && raw.length > 0 ? raw : DEFAULT_SARVAM_MODEL;
}

function resolveApiKey(): string | null {
  const raw = process.env.SARVAM_API_KEY?.trim();
  return raw && raw.length > 0 ? raw : null;
}

export function getSarvamConfigStatus(): SarvamConfigStatus {
  return {
    configured: resolveApiKey() !== null,
    model: resolveModel(),
  };
}

function clampNumber(value: number | undefined, fallback: number, min: number, max: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return fallback;
  }
  return Math.min(max, Math.max(min, Math.floor(value)));
}

export async function createSarvamChatCompletion(
  options: SarvamCompletionOptions
): Promise<SarvamCompletionResult> {
  const apiKey = resolveApiKey();
  if (!apiKey) {
    throw new SarvamClientError('Sarvam API key is not configured on the server.', 503);
  }

  const model = resolveModel();
  if (!/^[a-zA-Z0-9._-]+$/.test(model)) {
    throw new SarvamClientError('Invalid Sarvam model configuration.', 500);
  }

  if (!Array.isArray(options.messages) || options.messages.length === 0) {
    throw new SarvamClientError('At least one chat message is required.', 400);
  }

  const maxTokens = clampNumber(options.maxTokens, DEFAULT_MAX_TOKENS, 1, MAX_ALLOWED_TOKENS);
  const timeoutMs = clampNumber(options.timeoutMs, DEFAULT_TIMEOUT_MS, 1000, MAX_TIMEOUT_MS);
  const temperature =
    typeof options.temperature === 'number' && Number.isFinite(options.temperature)
      ? Math.min(1, Math.max(0, options.temperature))
      : 0.2;

  const reasoningEffort = options.reasoningEffort ?? 'none';

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  let response: Response;
  try {
    response = await fetch(SARVAM_CHAT_COMPLETIONS_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'api-subscription-key': apiKey,
      },
      body: JSON.stringify({
        model,
        messages: options.messages,
        max_tokens: maxTokens,
        temperature,
        reasoning_effort: reasoningEffort,
        ...(options.responseFormat ? {response_format: options.responseFormat} : {}),
      }),
      signal: controller.signal,
    });
  } catch (error: unknown) {
    if (error instanceof Error && error.name === 'AbortError') {
      throw new SarvamClientError('Sarvam request timed out.', 504);
    }
    throw new SarvamClientError('Unable to reach Sarvam service.', 502);
  } finally {
    clearTimeout(timeoutId);
  }

  if (!response.ok) {
    if (response.status === 401 || response.status === 403) {
      throw new SarvamClientError('Sarvam authentication failed.', 502);
    }
    if (response.status === 429) {
      throw new SarvamClientError('Sarvam rate limit exceeded. Please try again later.', 429);
    }
    throw new SarvamClientError('Sarvam upstream request failed.', 502);
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new SarvamClientError('Invalid JSON response from Sarvam.', 502);
  }

  const choices =
    typeof payload === 'object' &&
    payload !== null &&
    'choices' in payload &&
    Array.isArray((payload as {choices: unknown}).choices)
      ? (payload as {choices: Array<{finish_reason?: unknown; message?: {content?: unknown}}>}).choices
      : null;

  if (!choices || choices.length === 0) {
    throw new SarvamClientError('Unexpected response format from Sarvam: missing choices.', 502);
  }

  const firstChoice = choices[0];
  const finishReason =
    typeof firstChoice?.finish_reason === 'string' && firstChoice.finish_reason.trim().length > 0
      ? firstChoice.finish_reason.trim()
      : 'unknown';
  const content = firstChoice?.message?.content;

  if (typeof content !== 'string' || content.trim().length === 0) {
    throw new SarvamClientError(
      `Sarvam returned empty content (finish_reason: ${finishReason}).`,
      502
    );
  }

  return {
    content: content.trim(),
    model,
    finishReason,
  };
}

import {SarvamClientError} from './sarvamClient.ts';

const MAYURA_TRANSLATE_URL = 'https://api.sarvam.ai/translate';
const MAYURA_MODEL = 'mayura:v1';
const MAX_INPUT_CHARS = 1000;
const LANGUAGES = new Set([
  'bn-IN', 'en-IN', 'gu-IN', 'hi-IN', 'kn-IN', 'ml-IN',
  'mr-IN', 'od-IN', 'pa-IN', 'ta-IN', 'te-IN',
]);
const MODES = new Set(['formal', 'modern-colloquial', 'classic-colloquial', 'code-mixed']);

export interface MayuraTranslationInput {
  input: string;
  targetLanguageCode: string;
  sourceLanguageCode?: string;
  mode?: string;
}

export const MAYURA_MAX_INPUT_CHARS = MAX_INPUT_CHARS;
export const MAYURA_SUPPORTED_LANGUAGES = [
  {code: 'bn-IN', label: 'Bengali'}, {code: 'en-IN', label: 'English'},
  {code: 'gu-IN', label: 'Gujarati'}, {code: 'hi-IN', label: 'Hindi'},
  {code: 'kn-IN', label: 'Kannada'}, {code: 'ml-IN', label: 'Malayalam'},
  {code: 'mr-IN', label: 'Marathi'}, {code: 'od-IN', label: 'Odia'},
  {code: 'pa-IN', label: 'Punjabi'}, {code: 'ta-IN', label: 'Tamil'},
  {code: 'te-IN', label: 'Telugu'},
] as const;

export async function translateTextWithMayura(
  input: MayuraTranslationInput,
  fetchImpl: typeof fetch = fetch
): Promise<{translatedText: string; sourceLanguageCode: string; targetLanguageCode: string}> {
  if (typeof input.input !== 'string' || input.input.trim().length === 0) {
    throw new SarvamClientError('Text to translate is required.', 400);
  }
  const text = input.input.trim();
  if (text.length > MAX_INPUT_CHARS) {
    throw new SarvamClientError('Mayura accepts at most 1,000 characters per request.', 413);
  }
  const sourceLanguageCode = input.sourceLanguageCode ?? 'auto';
  const targetLanguageCode = input.targetLanguageCode;
  const mode = input.mode ?? 'formal';
  if (sourceLanguageCode !== 'auto' && !LANGUAGES.has(sourceLanguageCode)) {
    throw new SarvamClientError('Unsupported source language for Mayura.', 400);
  }
  if (!LANGUAGES.has(targetLanguageCode)) {
    throw new SarvamClientError('Unsupported target language for Mayura.', 400);
  }
  if (!MODES.has(mode)) {
    throw new SarvamClientError('Unsupported Mayura translation mode.', 400);
  }

  const apiKey = process.env.SARVAM_API_KEY?.trim();
  if (!apiKey) throw new SarvamClientError('Sarvam API key is not configured on the server.', 503);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20_000);
  try {
    const response = await fetchImpl(MAYURA_TRANSLATE_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'api-subscription-key': apiKey,
      },
      body: JSON.stringify({
        input: text,
        source_language_code: sourceLanguageCode,
        target_language_code: targetLanguageCode,
        model: MAYURA_MODEL,
        mode,
      }),
      signal: controller.signal,
    });
    if (!response.ok) {
      if (response.status === 401 || response.status === 403) throw new SarvamClientError('Sarvam translation authentication failed.', 502);
      if (response.status === 429) throw new SarvamClientError('Sarvam translation rate limit exceeded. Please try again later.', 429);
      if (response.status === 422) throw new SarvamClientError('Mayura could not translate this language pair or text.', 422);
      throw new SarvamClientError('Sarvam translation failed.', 502);
    }
    const payload = await response.json().catch(() => null) as
      | {translated_text?: unknown; source_language_code?: unknown}
      | null;
    if (typeof payload?.translated_text !== 'string' || !payload.translated_text.trim()) {
      throw new SarvamClientError('Mayura returned an empty translation.', 502);
    }
    return {
      translatedText: payload.translated_text,
      sourceLanguageCode: typeof payload.source_language_code === 'string'
        ? payload.source_language_code
        : sourceLanguageCode,
      targetLanguageCode,
    };
  } catch (error) {
    if (error instanceof SarvamClientError) throw error;
    if (error instanceof Error && error.name === 'AbortError') {
      throw new SarvamClientError('Sarvam translation timed out.', 504);
    }
    throw new SarvamClientError('Unable to reach Sarvam translation.', 502);
  } finally {
    clearTimeout(timeout);
  }
}

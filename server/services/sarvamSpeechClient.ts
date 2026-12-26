import {SarvamClientError} from './sarvamClient.ts';

const SARVAM_SPEECH_TO_TEXT_URL = 'https://api.sarvam.ai/speech-to-text';
const SARVAM_DICTATE_URL = 'https://api.sarvam.ai/v2/dictate';
const SARVAM_TEXT_TO_SPEECH_URL = 'https://api.sarvam.ai/text-to-speech';
const SAARAS_MODEL = 'saaras:v4';
const BULBUL_MODEL = 'bulbul:v4-flash';
const BULBUL_SPEAKER = 'shubh_enhi_ads';
export const SARVAM_SPEECH_LANGUAGE_CODES = [
  'hi-IN', 'bn-IN', 'gu-IN', 'kn-IN', 'ml-IN', 'mr-IN', 'od-IN', 'pa-IN', 'ta-IN', 'te-IN',
] as const;
export type SarvamSpeechLanguageCode = (typeof SARVAM_SPEECH_LANGUAGE_CODES)[number];
export const SARVAM_REST_LANGUAGE_CODES = [...SARVAM_SPEECH_LANGUAGE_CODES, 'en-IN'] as const;
const VALID_SPEECH_LANGUAGE_CODES = new Set<string>(SARVAM_REST_LANGUAGE_CODES);
export const MAX_SPEECH_AUDIO_BYTES = 8 * 1024 * 1024;
export const MAX_SPEECH_DURATION_MS = 30_000;
const MAX_TTS_TEXT_CHARS = 2500;
const MAX_TTS_AUDIO_BASE64_CHARS = 8 * 1024 * 1024;
const ALLOWED_AUDIO_MIME_TYPES = new Set([
  'audio/wav', 'audio/x-wav', 'audio/mpeg', 'audio/mp3', 'audio/aac',
  'audio/flac', 'audio/ogg', 'audio/opus', 'audio/mp4', 'audio/x-m4a',
  'audio/webm', 'audio/amr', 'audio/wma', 'audio/aiff', 'audio/x-aiff',
]);

/** Dictate uses or-IN for Odia, while the workflow preference uses od-IN. */
export const DICTATE_LANGUAGE_CODES = {
  'hi-IN': 'hi-IN', 'bn-IN': 'bn-IN', 'gu-IN': 'gu-IN', 'kn-IN': 'kn-IN',
  'ml-IN': 'ml-IN', 'mr-IN': 'mr-IN', 'od-IN': 'or-IN', 'pa-IN': 'pa-IN',
  'ta-IN': 'ta-IN', 'te-IN': 'te-IN',
} as const;
export type DictateWorkflowLanguageCode = keyof typeof DICTATE_LANGUAGE_CODES;

export interface SarvamDictationResult {
  text: string;
  transcript: string;
  degraded: string | null;
  languageCode: string | null;
  model: string;
}

function getApiKey(): string {
  const apiKey = process.env.SARVAM_API_KEY?.trim();
  if (!apiKey) throw new SarvamClientError('Sarvam API key is not configured on the server.', 503);
  return apiKey;
}

function makeTimeout(ms: number): {controller: AbortController; clear: () => void} {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), ms);
  return {controller, clear: () => clearTimeout(timeout)};
}

function extensionForMimeType(mimeType: string): string {
  if (mimeType === 'audio/wav' || mimeType === 'audio/x-wav') return 'wav';
  if (mimeType === 'audio/mpeg' || mimeType === 'audio/mp3') return 'mp3';
  if (mimeType === 'audio/mp4' || mimeType === 'audio/x-m4a') return 'm4a';
  if (mimeType === 'audio/ogg' || mimeType === 'audio/opus') return 'ogg';
  return mimeType.split('/')[1]?.replace(/^x-/, '') || 'webm';
}

export async function dictateAudioWithSarvam(
  input: {fileBuffer: Buffer; mimeType: string; durationMs: number; languageCode: string},
  fetchImpl: typeof fetch = fetch
): Promise<SarvamDictationResult> {
  if (!ALLOWED_AUDIO_MIME_TYPES.has(input.mimeType)) {
    throw new SarvamClientError('Unsupported audio format.', 415);
  }
  if (!Buffer.isBuffer(input.fileBuffer) || input.fileBuffer.length === 0) {
    throw new SarvamClientError('Audio recording is empty.', 400);
  }
  if (input.fileBuffer.length > MAX_SPEECH_AUDIO_BYTES) {
    throw new SarvamClientError('Audio exceeds the 8 MB limit.', 413);
  }
  if (!Number.isFinite(input.durationMs) || input.durationMs <= 0 || input.durationMs > MAX_SPEECH_DURATION_MS) {
    throw new SarvamClientError('Audio duration must be greater than 0 and no more than 30 seconds.', 400);
  }
  if (!Object.hasOwn(DICTATE_LANGUAGE_CODES, input.languageCode)) {
    throw new SarvamClientError('Unsupported Dictate language code.', 400);
  }

  const timeout = makeTimeout(45_000);
  try {
    const form = new FormData();
    form.append('file', new Blob([new Uint8Array(input.fileBuffer)], {type: input.mimeType}), `voice.${extensionForMimeType(input.mimeType)}`);
    form.append('language_code', DICTATE_LANGUAGE_CODES[input.languageCode as DictateWorkflowLanguageCode]);
    form.append('style', JSON.stringify({preset: 'clean'}));
    const response = await fetchImpl(SARVAM_DICTATE_URL, {
      method: 'POST',
      headers: {'api-subscription-key': getApiKey()},
      body: form,
      signal: timeout.controller.signal,
    });
    if (!response.ok) {
      if (response.status === 401 || response.status === 403) throw new SarvamClientError('Sarvam Dictate authentication failed.', 502);
      if (response.status === 429) throw new SarvamClientError('Sarvam Dictate rate limit exceeded. Please try again later.', 429);
      if (response.status === 408) throw new SarvamClientError('Sarvam Dictate timed out. Please try again.', 504);
      if (response.status === 413) throw new SarvamClientError('Sarvam Dictate rejected audio that was too large.', 413);
      throw new SarvamClientError('Sarvam Dictate could not process this recording.', 502);
    }
    const payload = await response.json().catch(() => null) as Record<string, unknown> | null;
    if (
      !payload || typeof payload.text !== 'string' || typeof payload.transcript !== 'string' ||
      !(payload.degraded === null || typeof payload.degraded === 'string') ||
      (typeof payload.degraded === 'string' && payload.degraded.trim().length === 0) ||
      typeof payload.model !== 'string' ||
      !(payload.language_code === null || typeof payload.language_code === 'string')
    ) {
      throw new SarvamClientError('Sarvam returned an unexpected Dictate response.', 502);
    }
    if (!payload.text.trim() && !payload.transcript.trim()) {
      throw new SarvamClientError('No speech was detected in this recording.', 422);
    }
    if (!payload.text.trim() && payload.degraded === null) {
      throw new SarvamClientError('Sarvam returned an empty finished-text result.', 502);
    }
    return {
      text: payload.text.trim(),
      transcript: payload.transcript.trim(),
      degraded: payload.degraded,
      languageCode: payload.language_code,
      model: payload.model,
    };
  } catch (error) {
    if (error instanceof SarvamClientError) throw error;
    if (error instanceof Error && error.name === 'AbortError') {
      throw new SarvamClientError('Sarvam Dictate timed out. Please try again.', 504);
    }
    throw new SarvamClientError('Unable to reach Sarvam Dictate.', 502);
  } finally {
    timeout.clear();
  }
}

export async function transcribeAudioWithSarvam(
  input: {fileBuffer: Buffer; mimeType: string; durationMs: number; languageCode?: string},
  fetchImpl: typeof fetch = fetch
): Promise<{transcript: string; languageCode: string; confidenceNote: string}> {
  if (!ALLOWED_AUDIO_MIME_TYPES.has(input.mimeType)) {
    throw new SarvamClientError('Unsupported audio format.', 415);
  }
  if (!Buffer.isBuffer(input.fileBuffer) || input.fileBuffer.length === 0) {
    throw new SarvamClientError('Audio recording is empty.', 400);
  }
  if (input.fileBuffer.length > MAX_SPEECH_AUDIO_BYTES) {
    throw new SarvamClientError('Audio exceeds the 8 MB limit.', 413);
  }
  if (!Number.isFinite(input.durationMs) || input.durationMs < 500 || input.durationMs > MAX_SPEECH_DURATION_MS) {
    throw new SarvamClientError('Audio duration must be between 0.5 and 30 seconds.', 400);
  }
  const languageCode = input.languageCode ?? 'unknown';
  if (languageCode !== 'unknown' && !VALID_SPEECH_LANGUAGE_CODES.has(languageCode)) {
    throw new SarvamClientError('Unsupported Saaras REST language code.', 400);
  }

  const timeout = makeTimeout(45_000);
  try {
    const form = new FormData();
    form.append('file', new Blob([new Uint8Array(input.fileBuffer)], {type: input.mimeType}), `voice.${extensionForMimeType(input.mimeType)}`);
    form.append('model', SAARAS_MODEL);
    form.append('mode', 'transcribe');
    form.append('language_code', languageCode);
    const response = await fetchImpl(SARVAM_SPEECH_TO_TEXT_URL, {
      method: 'POST',
      headers: {'api-subscription-key': getApiKey()},
      body: form,
      signal: timeout.controller.signal,
    });
    if (!response.ok) {
      if (response.status === 401 || response.status === 403) throw new SarvamClientError('Sarvam speech authentication failed.', 502);
      if (response.status === 429) throw new SarvamClientError('Sarvam speech rate limit exceeded. Please try again later.', 429);
      throw new SarvamClientError('Sarvam speech transcription failed.', 502);
    }
    const payload = await response.json().catch(() => null) as
      | {transcript?: unknown; language_code?: unknown; language_probability?: unknown}
      | null;
    if (typeof payload?.transcript !== 'string') {
      throw new SarvamClientError('Sarvam returned an unexpected transcription response.', 502);
    }
    if (!payload.transcript.trim()) {
      throw new SarvamClientError('No speech was detected in this recording.', 422);
    }
    return {
      transcript: payload.transcript.trim(),
      languageCode: typeof payload.language_code === 'string' ? payload.language_code : 'unknown',
      confidenceNote: typeof payload.language_probability === 'number'
        ? `Detected language confidence: ${Math.round(payload.language_probability * 100)}%.`
        : '',
    };
  } catch (error) {
    if (error instanceof SarvamClientError) throw error;
    if (error instanceof Error && error.name === 'AbortError') {
      throw new SarvamClientError('Sarvam speech transcription timed out.', 504);
    }
    throw new SarvamClientError('Unable to reach Sarvam speech transcription.', 502);
  } finally {
    timeout.clear();
  }
}

export async function synthesizeSpeechWithSarvam(
  text: string,
  languageCode: string = 'en-IN',
  fetchImpl: typeof fetch = fetch
): Promise<{audioBase64: string; mimeType: 'audio/mpeg'}> {
  if (typeof text !== 'string' || text.trim().length === 0) {
    throw new SarvamClientError('Text to speak is required.', 400);
  }
  const normalizedText = text.trim();
  if (normalizedText.length > MAX_TTS_TEXT_CHARS) {
    throw new SarvamClientError('Text to speak must be 2,500 characters or fewer.', 413);
  }
  if (!VALID_SPEECH_LANGUAGE_CODES.has(languageCode)) {
    throw new SarvamClientError('Unsupported Bulbul language code.', 400);
  }
  const timeout = makeTimeout(45_000);
  try {
    const response = await fetchImpl(SARVAM_TEXT_TO_SPEECH_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'api-subscription-key': getApiKey(),
      },
      body: JSON.stringify({
        text: normalizedText,
        model: BULBUL_MODEL,
        speaker: BULBUL_SPEAKER,
        language_code: languageCode,
        output_audio_codec: 'mp3',
      }),
      signal: timeout.controller.signal,
    });
    if (!response.ok) {
      if (response.status === 401 || response.status === 403) throw new SarvamClientError('Sarvam speech authentication failed.', 502);
      if (response.status === 429) throw new SarvamClientError('Sarvam speech rate limit exceeded. Please try again later.', 429);
      throw new SarvamClientError('Sarvam speech generation failed.', 502);
    }
    const payload = await response.json().catch(() => null) as {audios?: unknown} | null;
    const audioBase64 = Array.isArray(payload?.audios) ? payload.audios[0] : undefined;
    if (typeof audioBase64 !== 'string' || !/^[A-Za-z0-9+/]+={0,2}$/.test(audioBase64)) {
      throw new SarvamClientError('Sarvam returned an invalid audio response.', 502);
    }
    if (audioBase64.length > MAX_TTS_AUDIO_BASE64_CHARS) {
      throw new SarvamClientError('Generated speech audio exceeds the response limit.', 502);
    }
    return {audioBase64, mimeType: 'audio/mpeg'};
  } catch (error) {
    if (error instanceof SarvamClientError) throw error;
    if (error instanceof Error && error.name === 'AbortError') {
      throw new SarvamClientError('Sarvam speech generation timed out.', 504);
    }
    throw new SarvamClientError('Unable to reach Sarvam speech generation.', 502);
  } finally {
    timeout.clear();
  }
}

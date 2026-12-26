import type {WorkflowLanguageCode} from '../workflowLanguage';

const MAX_AUDIO_BYTES = 8 * 1024 * 1024;
const MAX_DURATION_MS = 30_000;
const ALLOWED_AUDIO_TYPES = new Set([
  'audio/wav', 'audio/x-wav', 'audio/mpeg', 'audio/mp3', 'audio/aac',
  'audio/flac', 'audio/ogg', 'audio/opus', 'audio/mp4', 'audio/x-m4a',
  'audio/webm', 'audio/amr', 'audio/wma', 'audio/aiff', 'audio/x-aiff',
]);

export interface DictationResult {
  text: string;
  transcript: string;
  degraded: string | null;
  languageCode: string | null;
  model: string;
}

export async function dictateAudio(
  blob: Blob,
  durationMs: number,
  languageCode: WorkflowLanguageCode
): Promise<DictationResult> {
  const mimeType = blob.type.split(';', 1)[0].trim().toLowerCase();
  if (!ALLOWED_AUDIO_TYPES.has(mimeType)) {
    throw new Error('This audio format is not supported. Use WAV, MP3, AAC, FLAC, OGG, MP4/M4A, or WebM.');
  }
  if (blob.size === 0) throw new Error('The recording is empty. Record a short voice note and try again.');
  if (blob.size > MAX_AUDIO_BYTES) throw new Error('Audio exceeds the 8 MB limit.');
  if (!Number.isFinite(durationMs) || durationMs <= 0 || durationMs > MAX_DURATION_MS) {
    throw new Error('Smart dictation supports recordings up to 30 seconds.');
  }

  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 45_000);
  try {
    const response = await fetch('/api/speech/dictate', {
      method: 'POST',
      headers: {
        'Content-Type': blob.type || mimeType,
        'X-Audio-Duration-Ms': String(Math.round(durationMs)),
        'X-Dictate-Language-Code': languageCode,
      },
      body: blob,
      signal: controller.signal,
    });
    const payload = await response.json().catch(() => null) as (DictationResult & {error?: string}) | null;
    if (!response.ok || !payload) throw new Error(payload?.error ?? `Smart dictation failed (${response.status}).`);
    if (
      typeof payload.text !== 'string' || typeof payload.transcript !== 'string' ||
      !(payload.degraded === null || typeof payload.degraded === 'string') ||
      (typeof payload.degraded === 'string' && payload.degraded.trim().length === 0) ||
      !(payload.languageCode === null || typeof payload.languageCode === 'string') ||
      typeof payload.model !== 'string'
    ) {
      throw new Error('Smart dictation returned an unexpected response. Your existing text was left unchanged.');
    }
    if (!payload.text.trim() && !payload.transcript.trim()) {
      throw new Error('No speech was detected. Try recording again in a quieter setting.');
    }
    if (!payload.text.trim() && payload.degraded === null) {
      throw new Error('Smart dictation returned empty finished text. Your existing text was left unchanged.');
    }
    return {
      text: payload.text.trim(),
      transcript: payload.transcript.trim(),
      degraded: payload.degraded,
      languageCode: payload.languageCode,
      model: payload.model,
    };
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') throw new Error('Smart dictation timed out. Please try again.');
    if (error instanceof Error) throw error;
    throw new Error('Unable to reach smart dictation. Your existing text was left unchanged.');
  } finally {
    window.clearTimeout(timeout);
  }
}

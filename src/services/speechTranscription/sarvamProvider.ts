import type {SpeechTranscriptionProvider, TranscriptionResult} from './types';
import type {WorkflowLanguageCode} from '../workflowLanguage';

const MAX_AUDIO_BYTES = 8 * 1024 * 1024;
const MAX_DURATION_MS = 30_000;
const ALLOWED_AUDIO_TYPES = new Set([
  'audio/wav', 'audio/x-wav', 'audio/mpeg', 'audio/mp3', 'audio/aac',
  'audio/flac', 'audio/ogg', 'audio/opus', 'audio/mp4', 'audio/x-m4a',
  'audio/webm', 'audio/amr', 'audio/wma', 'audio/aiff', 'audio/x-aiff',
]);

export const sarvamSpeechTranscriptionProvider: SpeechTranscriptionProvider = {
  id: 'saaras-v4-server',
  displayName: 'Saaras v4 (server-side)',
  isAvailable: true,

  async transcribeAudio(blob: Blob, durationMs: number, languageCode: WorkflowLanguageCode): Promise<TranscriptionResult> {
    if (blob.size === 0) throw new Error('The recording is empty. Record a short voice note and try again.');
    if (blob.size > MAX_AUDIO_BYTES) throw new Error('Audio exceeds the 8 MB limit.');
    const mimeType = blob.type.split(';', 1)[0].trim().toLowerCase();
    if (!ALLOWED_AUDIO_TYPES.has(mimeType)) {
      throw new Error('This audio format is not supported. Use a recording in WAV, MP3, AAC, FLAC, OGG, MP4/M4A, or WebM format.');
    }
    if (!Number.isFinite(durationMs) || durationMs <= 0 || durationMs > MAX_DURATION_MS) {
      throw new Error('Voice notes must be between 1 and 30 seconds.');
    }

    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 45_000);
    try {
      const response = await fetch('/api/speech/transcribe', {
        method: 'POST',
        headers: {
          'Content-Type': blob.type || mimeType,
          'X-Audio-Duration-Ms': String(Math.round(durationMs)),
          'X-Speech-Language-Code': languageCode,
        },
        body: blob,
        signal: controller.signal,
      });
      const payload = await response.json().catch(() => null) as
        | (TranscriptionResult & {error?: string})
        | null;
      if (!response.ok || !payload) {
        throw new Error(payload?.error ?? `Transcription failed (${response.status}).`);
      }
      if (typeof payload.transcript !== 'string' || !payload.transcript.trim()) {
        throw new Error('No speech was detected. Try recording again in a quieter setting.');
      }
      return {
        transcript: payload.transcript.trim(),
        languageCode: typeof payload.languageCode === 'string' ? payload.languageCode : 'unknown',
        confidenceNote: typeof payload.confidenceNote === 'string' ? payload.confidenceNote : '',
      };
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') {
        throw new Error('Transcription timed out. Please try again.');
      }
      if (error instanceof Error) throw error;
      throw new Error('Unable to reach the speech transcription service.');
    } finally {
      window.clearTimeout(timeout);
    }
  },
};

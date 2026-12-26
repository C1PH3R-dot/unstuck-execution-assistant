import type {SpeechTranscriptionProvider, TranscriptionResult} from './types';

export const mockSpeechTranscriptionProvider: SpeechTranscriptionProvider = {
  id: 'saaras-v4-mock',
  displayName: 'Saaras v4 (mock)',
  isAvailable: false,

  async transcribeAudio(_blob: Blob, _durationMs: number, _languageCode): Promise<TranscriptionResult> {
    throw new Error(
      'Mock speech transcription is not configured for browser recording.'
    );
  },
};

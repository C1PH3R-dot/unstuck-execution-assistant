import type {SpeechTranscriptionProvider, TranscriptionResult} from './types';

export const mockSpeechTranscriptionProvider: SpeechTranscriptionProvider = {
  id: 'saaras-v4-pending',
  displayName: 'Saaras v4 (coming soon)',
  isAvailable: false,

  async transcribeAudio(_blob: Blob): Promise<TranscriptionResult> {
    throw new Error(
      'Voice transcription is not connected yet. Saaras v4 integration is planned for a later release.'
    );
  },
};

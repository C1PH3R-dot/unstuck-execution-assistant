export interface TranscriptionResult {
  transcript: string;
  languageCode: string;
  confidenceNote: string;
}

/**
 * Contract for future voice-to-task transcription.
 *
 * Replace `mockSpeechTranscriptionProvider` with a Saaras v4 adapter
 * routed through a server-side proxy when ready.
 */
export interface SpeechTranscriptionProvider {
  readonly id: string;
  readonly displayName: string;
  readonly isAvailable: boolean;
  transcribeAudio(blob: Blob): Promise<TranscriptionResult>;
}

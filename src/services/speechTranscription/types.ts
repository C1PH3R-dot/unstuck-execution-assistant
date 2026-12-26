import type {WorkflowLanguageCode} from '../workflowLanguage';

export interface TranscriptionResult {
  transcript: string;
  languageCode: string;
  confidenceNote: string;
}
/** Provider contract for short, editable voice notes. */
export interface SpeechTranscriptionProvider {
  readonly id: string;
  readonly displayName: string;
  readonly isAvailable: boolean;
  transcribeAudio(blob: Blob, durationMs: number, languageCode: WorkflowLanguageCode): Promise<TranscriptionResult>;
}

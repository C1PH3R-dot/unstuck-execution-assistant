import type {WorkflowLanguageCode} from '../workflowLanguage';

export interface SpeechAudioResult {
  audioSrc: string;
  mimeType: 'audio/mpeg';
}

export interface SpeechSynthesisProvider {
  readonly id: string;
  readonly isAvailable: boolean;
  synthesize(text: string, languageCode: WorkflowLanguageCode): Promise<SpeechAudioResult>;
}


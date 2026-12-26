import type {SpeechAudioResult, SpeechSynthesisProvider} from './types';
import type {WorkflowLanguageCode} from '../workflowLanguage';

export const sarvamSpeechSynthesisProvider: SpeechSynthesisProvider = {
  id: 'bulbul-v4-flash-server',
  isAvailable: true,
  async synthesize(text: string, languageCode: WorkflowLanguageCode): Promise<SpeechAudioResult> {
    const response = await fetch('/api/speech/synthesize', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({text, languageCode}),
    });
    const payload = await response.json().catch(() => null) as
      | {audioBase64?: unknown; mimeType?: unknown; error?: unknown}
      | null;
    if (!response.ok || !payload || typeof payload.audioBase64 !== 'string') {
      throw new Error(
        typeof payload?.error === 'string'
          ? payload.error
          : `Speech generation failed (${response.status}).`
      );
    }
    return {
      audioSrc: `data:audio/mpeg;base64,${payload.audioBase64}`,
      mimeType: 'audio/mpeg',
    };
  },
};

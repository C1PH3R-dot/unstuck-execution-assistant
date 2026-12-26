import {sarvamSpeechSynthesisProvider} from './sarvamProvider';
import type {SpeechAudioResult} from './types';
import type {WorkflowLanguageCode} from '../workflowLanguage';
import {isWorkflowLanguageCode} from '../workflowLanguage';

const audioCache = new Map<string, SpeechAudioResult>();
const MAX_CACHED_CLIPS = 8;

export async function synthesizeSpeech(text: string, languageCode: WorkflowLanguageCode): Promise<SpeechAudioResult> {
  const normalized = text.trim();
  if (!normalized) throw new Error('There is no text to read aloud.');
  if (normalized.length > 2500) {
    throw new Error('Listen supports up to 2,500 characters at a time.');
  }
  if (!isWorkflowLanguageCode(languageCode)) throw new Error('Choose one of the supported speech languages.');
  const cacheKey = `${languageCode}\u0000${normalized}`;
  const cached = audioCache.get(cacheKey);
  if (cached) return cached;
  const generated = await sarvamSpeechSynthesisProvider.synthesize(normalized, languageCode);
  audioCache.set(cacheKey, generated);
  if (audioCache.size > MAX_CACHED_CLIPS) {
    const oldest = audioCache.keys().next().value;
    if (oldest !== undefined) audioCache.delete(oldest);
  }
  return generated;
}

export type {SpeechAudioResult, SpeechSynthesisProvider} from './types';
export {sarvamSpeechSynthesisProvider} from './sarvamProvider';

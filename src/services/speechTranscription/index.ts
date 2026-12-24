import {mockSpeechTranscriptionProvider} from './mockProvider';
import type {SpeechTranscriptionProvider} from './types';

// Active provider. Swap with a Saaras v4 adapter later.
let activeSpeechProvider: SpeechTranscriptionProvider =
  mockSpeechTranscriptionProvider;

export function setSpeechTranscriptionProvider(
  provider: SpeechTranscriptionProvider
): void {
  activeSpeechProvider = provider;
}

export function getSpeechTranscriptionProvider(): SpeechTranscriptionProvider {
  return activeSpeechProvider;
}

export * from './types';
export {mockSpeechTranscriptionProvider} from './mockProvider';

import {mockSpeechTranscriptionProvider} from './mockProvider';
import {sarvamSpeechTranscriptionProvider} from './sarvamProvider';
import type {SpeechTranscriptionProvider} from './types';

let activeSpeechProvider: SpeechTranscriptionProvider = sarvamSpeechTranscriptionProvider;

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
export {sarvamSpeechTranscriptionProvider} from './sarvamProvider';
export {dictateAudio} from './dictation';
export type {DictationResult} from './dictation';

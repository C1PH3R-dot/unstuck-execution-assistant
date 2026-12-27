import {mockDocumentProcessingProvider} from './mockProvider';
import {sarvamDocumentProcessingProvider} from './sarvamProvider';
import type {DocumentProcessingProvider} from './types';

const useMockDocumentProvider =
  typeof import.meta !== 'undefined' &&
  (import.meta as {env?: Record<string, string | undefined>}).env
    ?.VITE_USE_MOCK_DOCUMENT_PROCESSING === 'true';

let activeDocumentProvider: DocumentProcessingProvider = useMockDocumentProvider
  ? mockDocumentProcessingProvider
  : sarvamDocumentProcessingProvider;

export function setDocumentProcessingProvider(
  provider: DocumentProcessingProvider
): void {
  activeDocumentProvider = provider;
}

export function getDocumentProcessingProvider(): DocumentProcessingProvider {
  return activeDocumentProvider;
}

export function validateDocumentFile(file: File) {
  return activeDocumentProvider.validateFile(file);
}

export function uploadDocument(
  file: File,
  onProgress?: (percent: number) => void
) {
  return activeDocumentProvider.uploadDocument(file, onProgress);
}

export * from './types';
export {mockDocumentProcessingProvider} from './mockProvider';
export {createManualJobDescriptionAttachment, MAX_MANUAL_JOB_DESCRIPTION_CHARS} from './manualJobDescription';
export {sarvamDocumentProcessingProvider} from './sarvamProvider';

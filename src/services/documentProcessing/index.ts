import {mockDocumentProcessingProvider} from './mockProvider';
import type {DocumentProcessingProvider} from './types';

// Active provider. Swap with a Sarvam Vision / Document AI adapter later.
let activeDocumentProvider: DocumentProcessingProvider =
  mockDocumentProcessingProvider;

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

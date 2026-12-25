import type {DocumentExtractionStatus, TaskAttachment} from '../../types';

export interface DocumentValidationResult {
  valid: boolean;
  error?: string;
}

export interface DocumentExtractionResult {
  extractionStatus: DocumentExtractionStatus;
  extractedText?: string;
  extractionError?: string;
  providerLabel?: string;
}

/**
 * Contract for document validation and future content extraction.
 *
 * Replace `mockDocumentProcessingProvider` with a Sarvam Vision / Document AI
 * adapter backed by a server-side proxy route when ready.
 */
export interface DocumentProcessingProvider {
  readonly id: string;
  readonly displayName: string;
  readonly acceptedMimeTypes: readonly string[];
  readonly acceptedExtensions: readonly string[];
  readonly maxFileSizeBytes: number;
  validateFile(file: File): DocumentValidationResult;
  uploadDocument(
    file: File,
    onProgress?: (percent: number) => void
  ): Promise<TaskAttachment>;
}

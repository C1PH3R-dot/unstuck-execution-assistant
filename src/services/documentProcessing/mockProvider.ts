import type {TaskAttachment} from '../../types';
import type {DocumentProcessingProvider, DocumentValidationResult} from './types';

const ACCEPTED_MIME_TYPES = [
  'application/pdf',
  'image/png',
  'image/jpeg',
] as const;

const ACCEPTED_EXTENSIONS = ['.pdf', '.png', '.jpg', '.jpeg'] as const;
const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

function formatFileSize(bytes: number): string {
  if (bytes < 1024) {
    return `${bytes} B`;
  }
  if (bytes < 1024 * 1024) {
    return `${Math.round(bytes / 1024)} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function createAttachmentId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `doc-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `doc-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function hasAllowedExtension(fileName: string): boolean {
  const lower = fileName.toLowerCase();
  return ACCEPTED_EXTENSIONS.some((ext) => lower.endsWith(ext));
}

function normalizeMimeType(file: File): string {
  if (file.type && (ACCEPTED_MIME_TYPES as readonly string[]).includes(file.type)) {
    return file.type;
  }
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.pdf')) return 'application/pdf';
  if (lower.endsWith('.png')) return 'image/png';
  return 'image/jpeg';
}

export const mockDocumentProcessingProvider: DocumentProcessingProvider = {
  id: 'mock-doc-local-v1',
  displayName: 'Local document attachment (no extraction)',
  acceptedMimeTypes: ACCEPTED_MIME_TYPES,
  acceptedExtensions: ACCEPTED_EXTENSIONS,
  maxFileSizeBytes: MAX_FILE_SIZE_BYTES,

  validateFile(file: File): DocumentValidationResult {
    const typeAllowed =
      (ACCEPTED_MIME_TYPES as readonly string[]).includes(file.type) ||
      hasAllowedExtension(file.name);

    if (!typeAllowed) {
      return {
        valid: false,
        error: `"${file.name}" is not supported. Please attach a PDF, PNG, or JPG file.`,
      };
    }

    if (file.size === 0) {
      return {
        valid: false,
        error: `"${file.name}" appears to be empty.`,
      };
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      return {
        valid: false,
        error: `"${file.name}" exceeds the 10 MB limit (${formatFileSize(file.size)}).`,
      };
    }

    return {valid: true};
  },

  async uploadDocument(
    file: File,
    onProgress?: (percent: number) => void
  ): Promise<TaskAttachment> {
    const validation = this.validateFile(file);
    if (!validation.valid) {
      throw new Error(validation.error ?? 'Unsupported document.');
    }

    // Simulated upload progress so UI loading states behave realistically.
    const steps = [20, 55, 85, 100];
    for (const percent of steps) {
      await new Promise<void>((resolve) => {
        window.setTimeout(resolve, 90);
      });
      onProgress?.(percent);
    }

    return {
      id: createAttachmentId(),
      name: file.name,
      mimeType: normalizeMimeType(file),
      sizeBytes: file.size,
      sizeLabel: formatFileSize(file.size),
      uploadedAt: new Date().toISOString(),
      extractionStatus: 'pending_integration',
      note: 'Attached as metadata only. Automatic text extraction will connect via Sarvam Vision / Document AI later.',
    };
  },
};

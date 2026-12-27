import type {TaskAttachment} from '../../types';
import type {
  DocumentExtractionResult,
  DocumentProcessingProvider,
  DocumentValidationResult,
} from './types';

const ACCEPTED_MIME_TYPES = [
  'application/pdf',
  'image/png',
  'image/jpeg',
] as const;

const ACCEPTED_EXTENSIONS = ['.pdf', '.png', '.jpg', '.jpeg'] as const;
const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB
const UPLOAD_TIMEOUT_MS = 50_000;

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

export const sarvamDocumentProcessingProvider: DocumentProcessingProvider = {
  id: 'sarvam-doc-ai-server',
  displayName: 'Sarvam Document AI (server-side)',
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

    const mimeType = normalizeMimeType(file);
    onProgress?.(25);

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), UPLOAD_TIMEOUT_MS);

    try {
      const response = await fetch('/api/documents/extract', {
        method: 'POST',
        headers: {
          'Content-Type': mimeType,
          'X-File-Name': encodeURIComponent(file.name),
        },
        body: file,
        signal: controller.signal,
      });

      onProgress?.(85);
      const payload = (await response.json().catch(() => null)) as
        | (DocumentExtractionResult & {error?: string})
        | null;

      const hasReadableText = typeof payload?.extractedText === 'string' && payload.extractedText.trim().length > 0;
      if (!response.ok || !payload || payload.extractionStatus !== 'extracted' || !hasReadableText) {
        const errorMessage =
          typeof payload?.error === 'string'
            ? payload.error
            : typeof payload?.extractionError === 'string'
              ? payload.extractionError
              : response.ok && payload?.extractionStatus === 'extracted'
                ? 'Document extraction returned no readable text.'
            : `Document extraction failed (${response.status}).`;
        onProgress?.(100);
        return {
          id: createAttachmentId(),
          name: file.name,
          mimeType,
          sizeBytes: file.size,
          sizeLabel: formatFileSize(file.size),
          uploadedAt: new Date().toISOString(),
          extractionStatus: 'failed',
          extractionError: errorMessage,
          providerLabel: 'Sarvam Document AI',
          note: 'Document attached, but text extraction failed.',
        };
      }

      onProgress?.(100);
      return {
        id: createAttachmentId(),
        name: file.name,
        mimeType,
        sizeBytes: file.size,
        sizeLabel: formatFileSize(file.size),
        uploadedAt: new Date().toISOString(),
        extractionStatus: 'extracted',
        extractedText: payload.extractedText,
        providerLabel: payload.providerLabel ?? 'Sarvam Document AI',
        note: 'Text extracted via Sarvam Document AI.',
      };
    } catch (error: unknown) {
      onProgress?.(100);
      const message =
        error instanceof Error && error.name === 'AbortError'
          ? 'Document extraction timed out.'
          : 'Unable to reach document extraction service.';
      return {
        id: createAttachmentId(),
        name: file.name,
        mimeType,
        sizeBytes: file.size,
        sizeLabel: formatFileSize(file.size),
        uploadedAt: new Date().toISOString(),
        extractionStatus: 'failed',
        extractionError: message,
        providerLabel: 'Sarvam Document AI',
        note: 'Document attached, but text extraction failed.',
      };
    } finally {
      clearTimeout(timeoutId);
    }
  },
};

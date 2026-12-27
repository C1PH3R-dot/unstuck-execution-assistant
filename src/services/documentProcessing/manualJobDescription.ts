import type {TaskAttachment} from '../../types';

export const MAX_MANUAL_JOB_DESCRIPTION_CHARS = 12_000;

export function createManualJobDescriptionAttachment(text: string): TaskAttachment {
  const normalized = text.trim();
  if (!normalized) throw new Error('Paste the job description text first.');
  if (normalized.length > MAX_MANUAL_JOB_DESCRIPTION_CHARS) {
    throw new Error(`Job description text must be ${MAX_MANUAL_JOB_DESCRIPTION_CHARS.toLocaleString()} characters or fewer.`);
  }
  const sizeBytes = new TextEncoder().encode(normalized).length;
  return {
    id: typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? `doc-${crypto.randomUUID().slice(0, 8)}`
      : `doc-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    name: 'Pasted job description',
    mimeType: 'text/plain',
    sizeBytes,
    sizeLabel: `${sizeBytes < 1024 ? `${sizeBytes} B` : `${Math.round(sizeBytes / 1024)} KB`}`,
    uploadedAt: new Date().toISOString(),
    extractionStatus: 'extracted',
    note: 'Job description text pasted by you.',
    documentRole: 'job_description',
    extractedText: normalized,
    providerLabel: 'Pasted by you',
  };
}

import {SarvamClientError} from './sarvamClient.ts';

const SARVAM_DOC_AI_BASE_URL = 'https://api.sarvam.ai/doc-ai/v1/job';
const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB
const MAX_EXTRACTED_CHARS = 15_000;
const DEFAULT_TOTAL_TIMEOUT_MS = 45_000;
const POLL_INTERVAL_MS = 1_500;
const MAX_POLL_ATTEMPTS = 25;

const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
]);

export interface ExtractDocumentInput {
  fileBuffer: Buffer;
  fileName: string;
  mimeType: string;
  timeoutMs?: number;
  pollIntervalMs?: number;
}

export interface ExtractDocumentOutput {
  extractionStatus: 'extracted';
  extractedText: string;
  providerLabel: string;
}

function resolveApiKey(): string | null {
  const raw = process.env.SARVAM_API_KEY?.trim();
  return raw && raw.length > 0 ? raw : null;
}

function sleep(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(new DOMException('Aborted', 'AbortError'));
      return;
    }
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(new DOMException('Aborted', 'AbortError'));
    };
    signal.addEventListener('abort', onAbort, {once: true});
  });
}

function extractTextFromResults(payload: unknown): string {
  if (typeof payload !== 'object' || payload === null) {
    throw new SarvamClientError('Unexpected Document AI results format.', 502);
  }

  const documents = (payload as {documents?: unknown}).documents;
  if (!Array.isArray(documents)) {
    throw new SarvamClientError('Document AI results missing documents array.', 502);
  }

  const chunks: string[] = [];
  for (const doc of documents) {
    if (typeof doc !== 'object' || doc === null) continue;
    const pages = (doc as {pages?: unknown}).pages;
    if (!Array.isArray(pages)) continue;
    for (const page of pages) {
      if (typeof page !== 'object' || page === null) continue;
      const blocks = (page as {blocks?: unknown}).blocks;
      if (!Array.isArray(blocks)) continue;
      for (const block of blocks) {
        if (typeof block !== 'object' || block === null) continue;
        const text = (block as {text?: unknown}).text;
        if (typeof text === 'string' && text.trim().length > 0) {
          chunks.push(text.trim());
        }
      }
    }
  }

  const combined = chunks.join('\n\n').trim();
  if (!combined) {
    throw new SarvamClientError('No readable text was found in this document. Try a clearer file or paste the text instead.', 422);
  }
  if (combined.length > MAX_EXTRACTED_CHARS) {
    return combined.slice(0, MAX_EXTRACTED_CHARS);
  }
  return combined;
}

export async function extractDocumentWithSarvam(
  input: ExtractDocumentInput
): Promise<ExtractDocumentOutput> {
  const apiKey = resolveApiKey();
  if (!apiKey) {
    throw new SarvamClientError('Sarvam API key is not configured on the server.', 503);
  }

  if (!ALLOWED_MIME_TYPES.has(input.mimeType)) {
    throw new SarvamClientError(
      'Unsupported file type. Only PDF, PNG, and JPEG are allowed.',
      400
    );
  }

  if (!Buffer.isBuffer(input.fileBuffer) || input.fileBuffer.length === 0) {
    throw new SarvamClientError('Uploaded file is empty.', 400);
  }

  if (input.fileBuffer.length > MAX_FILE_SIZE_BYTES) {
    throw new SarvamClientError('Uploaded file exceeds the 10 MB limit.', 413);
  }

  const safeName = input.fileName.trim() || 'document';
  const timeoutMs = input.timeoutMs ?? DEFAULT_TOTAL_TIMEOUT_MS;
  const pollIntervalMs = input.pollIntervalMs ?? POLL_INTERVAL_MS;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    // 1. Submit Parse job
    const formData = new FormData();
    const blob = new Blob([new Uint8Array(input.fileBuffer)], {type: input.mimeType});
    formData.append('file', blob, safeName);
    formData.append('output_format', 'md');
    formData.append('language', 'en-IN');

    const submitRes = await fetch(`${SARVAM_DOC_AI_BASE_URL}/parse`, {
      method: 'POST',
      headers: {
        'api-subscription-key': apiKey,
      },
      body: formData,
      signal: controller.signal,
    });

    if (!submitRes.ok) {
      if (submitRes.status === 401 || submitRes.status === 403) {
        throw new SarvamClientError('Sarvam Document AI authentication failed.', 502);
      }
      if (submitRes.status === 429) {
        throw new SarvamClientError('Sarvam Document AI rate limit exceeded.', 429);
      }
      throw new SarvamClientError('Sarvam Document AI job submission failed.', 502);
    }

    const submitJson = (await submitRes.json().catch(() => null)) as {
      job_id?: unknown;
    } | null;
    const jobId =
      typeof submitJson?.job_id === 'string' && submitJson.job_id.trim().length > 0
        ? submitJson.job_id.trim()
        : null;

    if (!jobId) {
      throw new SarvamClientError('Sarvam Document AI did not return a job_id.', 502);
    }

    // 2. Poll job status
    let terminalState: string | null = null;
    for (let attempt = 0; attempt < MAX_POLL_ATTEMPTS; attempt++) {
      const statusRes = await fetch(`${SARVAM_DOC_AI_BASE_URL}/${jobId}/status`, {
        method: 'GET',
        headers: {'api-subscription-key': apiKey},
        signal: controller.signal,
      });

      if (!statusRes.ok) {
        throw new SarvamClientError('Failed to check Sarvam Document AI job status.', 502);
      }

      const statusJson = (await statusRes.json().catch(() => null)) as {
        job_state?: unknown;
        status?: unknown;
      } | null;
      const rawState =
        typeof statusJson?.job_state === 'string'
          ? statusJson.job_state
          : typeof statusJson?.status === 'string'
            ? statusJson.status
            : '';
      const state = rawState.trim().toLowerCase();

      if (state === 'completed' || state === 'partially_completed') {
        terminalState = state;
        break;
      }
      if (state === 'failed' || state === 'rejected') {
        throw new SarvamClientError(`Document extraction ${state}.`, 502);
      }

      await sleep(pollIntervalMs, controller.signal);
    }

    if (!terminalState) {
      throw new SarvamClientError('Document extraction timed out while processing.', 504);
    }

    // 3. Fetch JSON results
    const resultsRes = await fetch(`${SARVAM_DOC_AI_BASE_URL}/${jobId}/results`, {
      method: 'GET',
      headers: {'api-subscription-key': apiKey},
      signal: controller.signal,
    });

    if (!resultsRes.ok) {
      throw new SarvamClientError('Failed to retrieve Sarvam Document AI results.', 502);
    }

    const resultsJson = await resultsRes.json().catch(() => null);
    const extractedText = extractTextFromResults(resultsJson);

    return {
      extractionStatus: 'extracted',
      extractedText,
      providerLabel: 'Sarvam Document AI',
    };
  } catch (error: unknown) {
    if (error instanceof SarvamClientError) {
      throw error;
    }
    if (error instanceof Error && error.name === 'AbortError') {
      throw new SarvamClientError('Sarvam Document AI request timed out.', 504);
    }
    throw new SarvamClientError('Unable to reach Sarvam Document AI.', 502);
  } finally {
    clearTimeout(timeoutId);
  }
}

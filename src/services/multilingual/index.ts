import {WORKFLOW_LANGUAGES, type WorkflowLanguageCode} from '../workflowLanguage';

export const MAYURA_LANGUAGES = WORKFLOW_LANGUAGES;
export type TranslationMode = 'formal' | 'modern-colloquial' | 'classic-colloquial' | 'code-mixed';
export type MayuraLanguageCode = WorkflowLanguageCode;
export const MAYURA_MAX_INPUT_CHARS = 1000;

export function splitTranslationText(text: string, limit = MAYURA_MAX_INPUT_CHARS): string[] {
  const chunks: string[] = [];
  let remaining = text.trim();
  while (remaining.length > limit) {
    const window = remaining.slice(0, limit + 1);
    const splitAt = Math.max(window.lastIndexOf('\n\n'), window.lastIndexOf('. '), window.lastIndexOf(' '));
    let end = splitAt > limit * 0.45 ? splitAt + (window[splitAt] === '.' ? 1 : 0) : limit;
    const lastCodeUnit = remaining.charCodeAt(end - 1);
    if (lastCodeUnit >= 0xd800 && lastCodeUnit <= 0xdbff) end -= 1;
    chunks.push(remaining.slice(0, end).trim());
    remaining = remaining.slice(end).trim();
  }
  if (remaining) chunks.push(remaining);
  return chunks;
}

async function translatePart(input: {text: string; targetLanguageCode: string; mode: TranslationMode}): Promise<string> {
  const response = await fetch('/api/translation/translate', {
    method: 'POST', headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({input: input.text, targetLanguageCode: input.targetLanguageCode, mode: input.mode}),
  });
  const result = await response.json().catch(() => null) as {translatedText?: unknown; error?: unknown} | null;
  if (!response.ok) throw new Error(typeof result?.error === 'string' ? result.error : 'Translation could not be completed.');
  if (typeof result?.translatedText !== 'string' || !result.translatedText.trim()) throw new Error('Translation returned no text.');
  return result.translatedText;
}

export async function translateText(text: string, targetLanguageCode: MayuraLanguageCode, mode: TranslationMode): Promise<string> {
  const chunks = splitTranslationText(text);
  if (!chunks.length) throw new Error('There is no text to translate.');
  const translated: string[] = [];
  for (const chunk of chunks) translated.push(await translatePart({text: chunk, targetLanguageCode, mode}));
  return translated.join('\n');
}

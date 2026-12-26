export const WORKFLOW_LANGUAGES = [
  {code: 'hi-IN', label: 'Hindi'},
  {code: 'bn-IN', label: 'Bengali'},
  {code: 'gu-IN', label: 'Gujarati'},
  {code: 'kn-IN', label: 'Kannada'},
  {code: 'ml-IN', label: 'Malayalam'},
  {code: 'mr-IN', label: 'Marathi'},
  {code: 'od-IN', label: 'Odia'},
  {code: 'pa-IN', label: 'Punjabi'},
  {code: 'ta-IN', label: 'Tamil'},
  {code: 'te-IN', label: 'Telugu'},
] as const;

export type WorkflowLanguageCode = (typeof WORKFLOW_LANGUAGES)[number]['code'];
export const WORKFLOW_LANGUAGE_STORAGE_KEY = 'unstuck:workflow-language:v1';
const DEFAULT_LANGUAGE: WorkflowLanguageCode = 'hi-IN';
let inMemoryLanguage: WorkflowLanguageCode = DEFAULT_LANGUAGE;

export function isWorkflowLanguageCode(value: unknown): value is WorkflowLanguageCode {
  return WORKFLOW_LANGUAGES.some((language) => language.code === value);
}

export function getWorkflowLanguage(): WorkflowLanguageCode {
  if (typeof window === 'undefined') return inMemoryLanguage;
  try {
    const saved = window.localStorage.getItem(WORKFLOW_LANGUAGE_STORAGE_KEY);
    if (saved === null) return inMemoryLanguage;
    if (isWorkflowLanguageCode(saved)) {
      inMemoryLanguage = saved;
      return saved;
    }
    return DEFAULT_LANGUAGE;
  } catch {
    return inMemoryLanguage;
  }
}

export function saveWorkflowLanguage(language: WorkflowLanguageCode): void {
  if (typeof window === 'undefined' || !isWorkflowLanguageCode(language)) return;
  inMemoryLanguage = language;
  try {
    window.localStorage.setItem(WORKFLOW_LANGUAGE_STORAGE_KEY, language);
  } catch {
    // Keep the in-memory UI usable when browser storage is unavailable.
  }
  window.dispatchEvent(new Event('unstuck:workflow-language-change'));
}

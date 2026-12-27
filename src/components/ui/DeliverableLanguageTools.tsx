import {useEffect, useRef, useState} from 'react';
import {Languages} from 'lucide-react';
import {MAYURA_LANGUAGES, translateText, type TranslationMode} from '../../services/multilingual';
import {useWorkflowLanguage} from '../../hooks/useWorkflowLanguage';
import {Button} from './Button';
import {ListenButton} from './ListenButton';

export function DeliverableLanguageTools({text}: {text: string}) {
  const [language, setLanguage] = useWorkflowLanguage();
  const [mode, setMode] = useState<TranslationMode>('formal');
  const [translatedResult, setTranslatedResult] = useState<{source: string; language: string; mode: TranslationMode; text: string} | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const requestId = useRef(0);
  const translation = translatedResult?.source === text && translatedResult.language === language && translatedResult.mode === mode
    ? translatedResult.text
    : '';

  useEffect(() => {
    requestId.current += 1;
    setTranslatedResult(null);
    setError('');
    setLoading(false);
  }, [text, language, mode]);

  const translate = async () => {
    const currentRequest = ++requestId.current;
    setLoading(true);
    setError('');
    try {
      const result = await translateText(text, language, mode);
      if (currentRequest === requestId.current) setTranslatedResult({source: text, language, mode, text: result});
    } catch (caught) {
      if (currentRequest === requestId.current) setError(caught instanceof Error ? caught.message : 'Translation could not be completed.');
    } finally {
      if (currentRequest === requestId.current) setLoading(false);
    }
  };

  return (
    <section aria-label="Translation and speech" className="space-y-3 rounded-xl border border-border-subtle bg-surface-subtle p-4">
      <div className="flex flex-wrap items-end gap-3">
        <label className="min-w-40 flex-1 text-xs font-medium text-ink-secondary">Translation language
          <select value={language} onChange={(event) => setLanguage(event.target.value as typeof language)} className="mt-1 block w-full rounded-lg border border-border-subtle bg-surface px-2.5 py-2 text-sm text-navy-900">
            {MAYURA_LANGUAGES.map((item) => <option key={item.code} value={item.code}>{item.label}</option>)}
          </select>
        </label>
        <label className="min-w-40 flex-1 text-xs font-medium text-ink-secondary">Style
          <select value={mode} onChange={(event) => setMode(event.target.value as TranslationMode)} className="mt-1 block w-full rounded-lg border border-border-subtle bg-surface px-2.5 py-2 text-sm text-navy-900">
            <option value="formal">Formal</option><option value="modern-colloquial">Modern conversational</option><option value="classic-colloquial">Classic conversational</option><option value="code-mixed">Code-mixed</option>
          </select>
        </label>
        <Button type="button" size="sm" variant="secondary" loading={loading} disabled={loading || !text.trim()} onClick={() => void translate()} leftIcon={<Languages className="h-4 w-4" aria-hidden="true" />}>
          {translation ? 'Translate again' : 'Translate'}
        </Button>
      </div>
      {error && <p role="alert" className="text-xs text-danger-ink">{error}</p>}
      {translation && <div className="space-y-2 rounded-lg border border-border-subtle bg-surface p-3">
        <p className="text-xs font-medium text-ink-muted">Translation · {MAYURA_LANGUAGES.find((item) => item.code === language)?.label}</p>
        <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-ink-secondary">{translation}</p>
        <p className="text-[11px] text-ink-muted">The saved deliverable stays unchanged.</p>
      </div>}
      <div className="flex flex-wrap gap-4 border-t border-border-subtle pt-3">
        <ListenButton text={text} label="Listen to original" />
        {translation && <ListenButton text={translation} label="Listen to translation" />}
      </div>
    </section>
  );
}

import {useEffect, useState} from 'react';
import {Languages, RotateCcw} from 'lucide-react';
import {MAYURA_LANGUAGES, translateText, type MayuraLanguageCode, type TranslationMode} from '../../services/multilingual';
import {useWorkflowLanguage} from '../../hooks/useWorkflowLanguage';
import {Button} from './Button';

export function TranslatePanel({text, label = 'Translate this guidance'}: {text: string; label?: string}) {
  const [language, setLanguage] = useWorkflowLanguage();
  const [mode, setMode] = useState<TranslationMode>('formal');
  const [translated, setTranslated] = useState('');
  const [showOriginal, setShowOriginal] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => { setTranslated(''); setShowOriginal(true); setError(''); }, [text, language, mode]);

  const run = async () => {
    setLoading(true); setError('');
    try { setTranslated(await translateText(text, language, mode)); setShowOriginal(false); }
    catch (caught) { setError(caught instanceof Error ? caught.message : 'Translation could not be completed.'); }
    finally { setLoading(false); }
  };
  if (!text.trim()) return null;
  return (
    <section className="mt-3 rounded-xl border border-border-subtle bg-surface-subtle p-3" aria-label={label}>
      <div className="flex flex-wrap items-end gap-2">
        <label className="min-w-36 flex-1 text-xs font-medium text-ink-secondary">Language
          <select value={language} onChange={(event) => setLanguage(event.target.value as MayuraLanguageCode)} className="mt-1 block w-full rounded-lg border border-border-subtle bg-surface px-2.5 py-2 text-sm text-navy-900">
            {MAYURA_LANGUAGES.map((item) => <option key={item.code} value={item.code}>{item.label}</option>)}
          </select>
        </label>
        <label className="min-w-36 flex-1 text-xs font-medium text-ink-secondary">Style
          <select value={mode} onChange={(event) => setMode(event.target.value as TranslationMode)} className="mt-1 block w-full rounded-lg border border-border-subtle bg-surface px-2.5 py-2 text-sm text-navy-900">
            <option value="formal">Formal</option><option value="modern-colloquial">Modern conversational</option><option value="classic-colloquial">Classic conversational</option><option value="code-mixed">Code-mixed</option>
          </select>
        </label>
        <Button type="button" size="sm" variant="secondary" disabled={loading} onClick={() => void run()}>
          <Languages className="mr-1.5 h-4 w-4" />{loading ? 'Translating…' : 'Translate'}
        </Button>
      </div>
      {error && <p role="alert" className="mt-2 text-xs text-red-700">{error}</p>}
      {translated && <div className="mt-3 space-y-2">
        <div className="flex items-center justify-between gap-2"><p className="text-xs font-medium text-ink-muted">{showOriginal ? 'Original text' : `Translation · ${MAYURA_LANGUAGES.find((item) => item.code === language)?.label}`}</p>
          <button type="button" className="inline-flex items-center gap-1 text-xs font-medium text-violet-700 hover:underline" onClick={() => setShowOriginal((value) => !value)}><RotateCcw className="h-3 w-3" />{showOriginal ? 'Show translation' : 'Show original'}</button>
        </div>
        <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-ink-secondary">{showOriginal ? text : translated}</p>
        <p className="text-[11px] text-ink-muted">Translation is a separate view. The saved original remains unchanged.</p>
      </div>}
    </section>
  );
}

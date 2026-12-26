import {useEffect, useState} from 'react';
import {Volume2} from 'lucide-react';
import {synthesizeSpeech} from '../../services';
import {Button} from './Button';
import {useWorkflowLanguage} from '../../hooks/useWorkflowLanguage';
import {WORKFLOW_LANGUAGES} from '../../services/workflowLanguage';

export interface ListenButtonProps {
  text: string;
  label?: string;
}

export function ListenButton({text, label = 'Listen'}: ListenButtonProps) {
  const [audioSrc, setAudioSrc] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [language] = useWorkflowLanguage();
  const languageLabel = WORKFLOW_LANGUAGES.find((item) => item.code === language)?.label ?? 'selected language';

  useEffect(() => {
    setAudioSrc(null);
    setError(null);
  }, [text, language]);

  const handleListen = async () => {
    setError(null);
    setLoading(true);
    try {
      const audio = await synthesizeSpeech(text, language);
      setAudioSrc(audio.audioSrc);
    } catch (synthesisError) {
      setError(
        synthesisError instanceof Error
          ? synthesisError.message
          : 'Could not generate audio. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col items-start gap-2">
      <span className="text-[11px] text-ink-muted">Voice language: {languageLabel}</span>
      {!audioSrc ? (
        <Button
          type="button"
          variant="secondary"
          size="sm"
          loading={loading}
          disabled={loading || !text.trim()}
          onClick={handleListen}
          leftIcon={<Volume2 className="h-3.5 w-3.5" aria-hidden="true" />}
        >
          {loading ? 'Preparing audio…' : label}
        </Button>
      ) : (
          <audio controls preload="none" src={audioSrc} aria-label={`Generated instructions audio in ${languageLabel}`} className="h-9 max-w-full" />
      )}
      {error && <p role="alert" className="max-w-xl text-xs text-danger-ink">{error}</p>}
    </div>
  );
}

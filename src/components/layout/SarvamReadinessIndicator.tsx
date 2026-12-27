import {useEffect, useState} from 'react';
import {CheckCircle2, CircleHelp, Settings2} from 'lucide-react';
import {getSarvamReadiness, type SarvamReadiness} from '../../services/sarvamReadiness';

export function SarvamReadinessIndicator() {
  const [readiness, setReadiness] = useState<SarvamReadiness | null>(null);
  useEffect(() => {
    let active = true;
    void getSarvamReadiness().then((result) => { if (active) setReadiness(result); });
    return () => { active = false; };
  }, []);

  const status = readiness?.status;
  const icon = status === 'available'
    ? <CheckCircle2 className="h-4 w-4 text-emerald-300" aria-hidden="true" />
    : status === 'missing'
      ? <Settings2 className="h-4 w-4 text-amber-200" aria-hidden="true" />
      : <CircleHelp className="h-4 w-4 text-page-muted" aria-hidden="true" />;
  const message = !readiness
    ? 'Checking AI service…'
    : status === 'available'
      ? 'Sarvam AI is ready.'
      : status === 'missing'
        ? 'Sarvam AI needs server setup. Ask your administrator to configure it.'
        : 'AI service status is unavailable. You can keep using local features.';

  return (
    <div role="status" aria-live="polite" className="flex items-center gap-2 text-xs text-page-muted">
      {icon}<span>{message}</span>
    </div>
  );
}

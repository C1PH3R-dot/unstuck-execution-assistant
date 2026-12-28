import {ArrowRight, Clock, Zap} from 'lucide-react';
import type {Responsibility} from '../../types';
import {Button, Card} from '../ui';

export interface RescueModeCardProps {
  recommendedTask: Responsibility | null;
  rescueCount: number;
  onStartRescue: (taskId?: string) => void;
}

export function RescueModeCard({
  recommendedTask,
  rescueCount,
  onStartRescue,
}: RescueModeCardProps) {
  return (
    <Card
      variant="navy"
      padding="lg"
      className="flex h-full min-w-0 flex-col justify-between gap-6 p-5 sm:p-8"
    >
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <span data-tour="rescue-mode" className="inline-flex items-center gap-2 text-xs font-medium text-violet-200">
            <Zap className="h-4 w-4" aria-hidden="true" />
            <span>10-Minute Rescue Mode</span>
          </span>
          <span className="inline-flex items-center gap-1.5 text-xs font-mono text-ink-on-dark-muted tabular-nums">
            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
            10:00
          </span>
        </div>

        <div className="space-y-2">
          <h2 className="font-display text-2xl font-semibold tracking-tight text-ink-on-dark leading-snug">
            Stuck? Shrink it to one 10-minute start.
          </h2>
          <p className="text-sm leading-relaxed text-ink-on-dark-muted">
            Identify the real blocker without judgment, get a concrete starting
            action, and walk away with a starter draft or checklist.
          </p>
        </div>

        {recommendedTask && (
          <div className="rounded-xl border border-navy-700 bg-navy-800/70 px-4 py-3 space-y-1">
            <p className="text-[11px] text-ink-on-dark-muted">Suggested focus</p>
            <p className="truncate text-sm font-medium text-ink-on-dark">
              {recommendedTask.title}
            </p>
          </div>
        )}
      </div>

      <div className="flex min-w-0 flex-wrap items-center justify-between gap-3 border-t border-navy-800 pt-5">
        <span className="min-w-0 text-xs text-ink-on-dark-muted tabular-nums">
          {rescueCount === 0
            ? 'Ready when you feel stuck'
            : `${rescueCount} rescue sprint${rescueCount === 1 ? '' : 's'} completed`}
        </span>
        <Button
          variant="accent"
          size="md"
          onClick={() => onStartRescue(recommendedTask?.id)}
          rightIcon={<ArrowRight className="h-4 w-4" aria-hidden="true" />}
        >
          Start Rescue Mode
        </Button>
      </div>
    </Card>
  );
}

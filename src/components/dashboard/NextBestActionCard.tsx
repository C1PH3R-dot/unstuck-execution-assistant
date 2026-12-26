import {ArrowRight, CheckCircle2, Compass, Zap} from 'lucide-react';
import type {Responsibility} from '../../types';
import {formatDate} from '../../utils';
import {Button, Card, PriorityBadge} from '../ui';

export interface NextBestActionCardProps {
  task: Responsibility | null;
  onOpenWorkspace: (taskId: string) => void;
  onStartRescue: (taskId: string) => void;
}

export function NextBestActionCard({
  task,
  onOpenWorkspace,
  onStartRescue,
}: NextBestActionCardProps) {
  if (!task) {
    return (
      <Card padding="lg" className="flex min-w-0 flex-col justify-between gap-4 p-5 sm:p-8">
        <div className="flex items-center gap-2 text-xs font-medium text-success-ink">
          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
          <span>Next Best Action</span>
        </div>
        <div className="space-y-1.5">
          <h2 className="font-display text-lg font-semibold text-navy-900">
            All active tasks are finished.
          </h2>
          <p className="text-sm text-ink-secondary">
            Add something new above whenever you are ready to break down your next
            responsibility.
          </p>
        </div>
      </Card>
    );
  }

  return (
    <Card padding="lg" className="flex h-full min-w-0 flex-col justify-between gap-5 p-5 sm:p-8">
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-violet-700">
            <Compass className="h-4 w-4" aria-hidden="true" />
            <span>Next Best Action</span>
          </span>
          <PriorityBadge priority={task.priority} compact />
        </div>

        <div className="space-y-1.5">
          <h2 className="font-display text-lg font-semibold tracking-tight text-navy-900 leading-snug">
            {task.nextStep}
          </h2>
          <p className="text-sm text-ink-secondary">
            For <span className="font-medium text-navy-900">{task.title}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-muted tabular-nums">
          <span>{task.category}</span>
          <span aria-hidden="true">·</span>
          <span>{task.estimatedMinutes} min est.</span>
          {task.deadline && (
            <>
              <span aria-hidden="true">·</span>
              <span>Due {formatDate(task.deadline)}</span>
            </>
          )}
          <span aria-hidden="true">·</span>
          <span>{task.progress}% done</span>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2.5 border-t border-border-subtle pt-4">
        <Button
          variant="primary"
          size="sm"
          onClick={() => onOpenWorkspace(task.id)}
          rightIcon={<ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />}
        >
          Open workspace
        </Button>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => onStartRescue(task.id)}
          leftIcon={<Zap className="h-3.5 w-3.5 text-violet-600" aria-hidden="true" />}
        >
          Rescue this
        </Button>
      </div>
    </Card>
  );
}

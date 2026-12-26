import {CheckCircle2, Circle, Clock, PauseCircle} from 'lucide-react';
import {ExecutionStatus, STATUS_LABELS} from '../../types';
import type {TaskPriority} from '../../types';
import {Badge} from './Badge';
import type {BadgeTone} from './Badge';

const STATUS_TONE: Record<ExecutionStatus, BadgeTone> = {
  [ExecutionStatus.NotStarted]: 'neutral',
  [ExecutionStatus.InProgress]: 'violet',
  [ExecutionStatus.WaitingForInfo]: 'warning',
  [ExecutionStatus.Completed]: 'success',
};

export function StatusBadge({
  status,
  size = 'sm',
}: {
  status: ExecutionStatus;
  size?: 'sm' | 'md';
}) {
  const icon =
    status === ExecutionStatus.Completed ? (
      <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
    ) : status === ExecutionStatus.InProgress ? (
      <Clock className="h-3 w-3" aria-hidden="true" />
    ) : status === ExecutionStatus.WaitingForInfo ? (
      <PauseCircle className="h-3 w-3" aria-hidden="true" />
    ) : (
      <Circle className="h-3 w-3" aria-hidden="true" />
    );

  return (
    <Badge tone={STATUS_TONE[status]} size={size} icon={icon} className="rounded-full px-2.5">
      {STATUS_LABELS[status]}
    </Badge>
  );
}

const PRIORITY_META: Record<TaskPriority, {label: string; tone: BadgeTone}> = {
  high: {label: 'High priority', tone: 'danger'},
  medium: {label: 'Medium priority', tone: 'navy'},
  low: {label: 'Low priority', tone: 'neutral'},
};

export function PriorityBadge({
  priority,
  compact = false,
}: {
  priority: TaskPriority;
  compact?: boolean;
}) {
  const meta = PRIORITY_META[priority];
  return (
    <Badge tone={meta.tone} size="sm">
      {compact ? meta.label.replace(' priority', '') : meta.label}
    </Badge>
  );
}

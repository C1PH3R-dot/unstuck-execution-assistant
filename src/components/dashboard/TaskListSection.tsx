import {ArrowRight, CheckCircle2} from 'lucide-react';
import type {Responsibility} from '../../types';
import {formatDate} from '../../utils';
import {Card, StatusBadge} from '../ui';

export interface ActiveTasksOverviewProps {
  tasks: readonly Responsibility[];
  onOpenTask: (taskId: string) => void;
  onViewAll: () => void;
}

export function ActiveTasksOverview({
  tasks,
  onOpenTask,
  onViewAll,
}: ActiveTasksOverviewProps) {
  return (
    <Card padding="none" className="overflow-hidden">
      <div className="flex items-center justify-between gap-4 border-b border-border-subtle px-6 py-4">
        <div className="flex items-baseline gap-2.5">
          <h2 className="font-display text-base font-semibold text-navy-900">
            Active tasks
          </h2>
          <span className="font-mono text-xs text-ink-muted tabular-nums">
            {tasks.length}
          </span>
        </div>
        <button
          type="button"
          onClick={onViewAll}
          className="text-xs font-medium text-violet-700 transition-colors hover:text-navy-900 cursor-pointer whitespace-nowrap"
        >
          View all
        </button>
      </div>

      {tasks.length === 0 ? (
        <div className="px-6 py-10 text-center space-y-1.5">
          <p className="text-sm font-medium text-navy-900">No active tasks right now</p>
          <p className="text-xs text-ink-secondary">
            Add a responsibility above to analyze it and generate an action plan.
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-border-subtle">
          {tasks.slice(0, 5).map((task) => {
            const doneCount = task.steps.filter((step) => step.completed).length;
            return (
              <li key={task.id}>
                <button
                  type="button"
                  onClick={() => onOpenTask(task.id)}
                  className="group flex w-full flex-col gap-3 px-6 py-4 text-left transition-colors hover:bg-canvas sm:flex-row sm:items-center sm:justify-between cursor-pointer"
                >
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium text-sm text-navy-900 group-hover:text-violet-700 transition-colors">
                        {task.title}
                      </span>
                      <StatusBadge status={task.status} size="sm" />
                    </div>
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-ink-muted tabular-nums">
                      <span>{task.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {doneCount}/{task.steps.length} actions
                      </span>
                      {task.deadline && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>Due {formatDate(task.deadline)}</span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-4 shrink-0">
                    <div className="flex items-center gap-2.5">
                      <div className="h-1.5 w-20 overflow-hidden rounded-full bg-surface-subtle">
                        <div
                          className="h-full rounded-full bg-violet-600 transition-[width] duration-200"
                          style={{width: `${task.progress}%`}}
                        />
                      </div>
                      <span className="w-8 text-right font-mono text-xs text-ink-secondary tabular-nums">
                        {task.progress}%
                      </span>
                    </div>
                    <ArrowRight
                      className="h-4 w-4 text-ink-muted transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-navy-900"
                      aria-hidden="true"
                    />
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

export interface CompletedTasksOverviewProps {
  tasks: readonly Responsibility[];
  onOpenTask: (taskId: string) => void;
}

export function CompletedTasksOverview({
  tasks,
  onOpenTask,
}: CompletedTasksOverviewProps) {
  return (
    <Card padding="none" className="overflow-hidden">
      <div className="flex items-center justify-between gap-4 border-b border-border-subtle px-6 py-4">
        <div className="flex items-baseline gap-2.5">
          <h2 className="font-display text-base font-semibold text-navy-900">
            Completed tasks
          </h2>
          <span className="font-mono text-xs text-ink-muted tabular-nums">
            {tasks.length}
          </span>
        </div>
      </div>

      {tasks.length === 0 ? (
        <div className="px-6 py-10 text-center space-y-1.5">
          <p className="text-sm font-medium text-navy-900">No completed tasks yet</p>
          <p className="text-xs text-ink-secondary">
            Tasks move here once you confirm that all required work is finished.
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-border-subtle">
          {tasks.slice(0, 4).map((task) => (
            <li key={task.id}>
              <button
                type="button"
                onClick={() => onOpenTask(task.id)}
                className="group flex w-full items-center justify-between gap-4 px-6 py-3.5 text-left transition-colors hover:bg-canvas cursor-pointer"
              >
                <div className="flex min-w-0 items-start gap-3">
                  <CheckCircle2
                    className="mt-0.5 h-4 w-4 shrink-0 text-success-ink"
                    aria-hidden="true"
                  />
                  <div className="min-w-0 space-y-0.5">
                    <p className="truncate text-sm font-medium text-ink-secondary group-hover:text-navy-900 transition-colors">
                      {task.title}
                    </p>
                    <p className="text-xs text-ink-muted tabular-nums">
                      {task.category}
                      {task.completedAt && ` · Confirmed ${formatDate(task.completedAt)}`}
                    </p>
                  </div>
                </div>
                <ArrowRight
                  className="h-4 w-4 shrink-0 text-ink-muted transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-navy-900"
                  aria-hidden="true"
                />
              </button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

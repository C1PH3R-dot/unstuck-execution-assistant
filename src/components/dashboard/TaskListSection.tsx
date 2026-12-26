import {ArrowRight, CheckCircle2, ListTodo} from 'lucide-react';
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
      <div className="flex items-center justify-between gap-4 border-b border-border-subtle px-4 py-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <h2 className="font-display text-base font-semibold tracking-tight text-navy-900 sm:text-lg">
            Active tasks
          </h2>
          <span className="inline-flex min-w-7 items-center justify-center rounded-full border border-violet-200 bg-violet-50 px-2 py-1 font-mono text-xs font-semibold text-violet-700 tabular-nums" aria-label={`${tasks.length} active tasks`}>
            {tasks.length}
          </span>
        </div>
        <button
          type="button"
          onClick={onViewAll}
          className="rounded-md px-2 py-1.5 text-xs font-semibold text-violet-700 transition-colors hover:bg-violet-50 hover:text-navy-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-300 cursor-pointer whitespace-nowrap"
        >
          View all
        </button>
      </div>

      {tasks.length === 0 ? (
        <div className="px-5 py-9 sm:px-8 sm:py-11">
          <div className="mx-auto flex max-w-sm flex-col items-center gap-3 text-center">
            <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-violet-100 bg-violet-50 text-violet-700">
              <ListTodo className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="space-y-1.5">
              <p className="font-display text-sm font-semibold text-navy-900">Your next step starts here</p>
              <p className="text-xs leading-relaxed text-ink-secondary sm:text-sm">
                Describe one thing you need to move forward in the task box above. UNSTUCK will turn it into a clear action plan.
              </p>
            </div>
          </div>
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
                  className="group flex w-full flex-col gap-3 px-4 py-4 text-left transition-colors duration-150 hover:bg-violet-50/35 focus-visible:bg-violet-50/35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-violet-300 sm:flex-row sm:items-center sm:justify-between sm:px-6 cursor-pointer"
                >
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="break-words text-sm font-semibold leading-snug text-navy-900 transition-colors group-hover:text-violet-700 sm:text-[15px]">
                        {task.title}
                      </span>
                      <StatusBadge status={task.status} size="sm" />
                    </div>
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs leading-relaxed text-ink-secondary tabular-nums">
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

                  <div className="flex items-center justify-between gap-4 sm:shrink-0 sm:justify-end">
                    <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:flex-none">
                      <div
                        className="h-2 w-full max-w-28 overflow-hidden rounded-full bg-violet-100"
                        role="progressbar"
                        aria-label={`${task.title} action progress`}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={task.progress}
                      >
                        <div
                          className="h-full rounded-full bg-violet-600 transition-[width] duration-300 motion-reduce:transition-none"
                          style={{width: `${task.progress}%`}}
                        />
                      </div>
                      <span className="w-9 text-right font-mono text-xs font-medium text-ink-secondary tabular-nums">
                        {task.progress}%
                      </span>
                    </div>
                    <ArrowRight
                      className="h-4 w-4 text-ink-muted transition-[transform,color] duration-150 group-hover:translate-x-0.5 group-hover:text-violet-700 motion-reduce:transition-none"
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
      <div className="flex items-center justify-between gap-4 border-b border-border-subtle px-4 py-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <h2 className="font-display text-base font-semibold tracking-tight text-navy-900 sm:text-lg">
            Completed tasks
          </h2>
          <span className="inline-flex min-w-7 items-center justify-center rounded-full border border-success-border bg-success-bg px-2 py-1 font-mono text-xs font-semibold text-success-ink tabular-nums" aria-label={`${tasks.length} completed tasks`}>
            {tasks.length}
          </span>
        </div>
      </div>

      {tasks.length === 0 ? (
        <div className="px-5 py-9 sm:px-8 sm:py-11">
          <div className="mx-auto flex max-w-sm flex-col items-center gap-3 text-center">
            <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-success-border bg-success-bg text-success-ink">
              <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="space-y-1.5">
              <p className="font-display text-sm font-semibold text-navy-900">Completions will show up here</p>
              <p className="text-xs leading-relaxed text-ink-secondary sm:text-sm">
                Finish the required work, then confirm completion in the task workspace to track your progress.
              </p>
            </div>
          </div>
        </div>
      ) : (
        <ul className="divide-y divide-border-subtle">
          {tasks.slice(0, 4).map((task) => (
            <li key={task.id}>
              <button
                type="button"
                onClick={() => onOpenTask(task.id)}
                className="group flex w-full items-start justify-between gap-3 px-4 py-4 text-left transition-colors duration-150 hover:bg-success-bg/35 focus-visible:bg-success-bg/35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-success-border sm:items-center sm:gap-4 sm:px-6 cursor-pointer"
              >
                <div className="flex min-w-0 items-start gap-3">
                  <CheckCircle2
                    className="mt-0.5 h-4 w-4 shrink-0 text-success-ink sm:mt-0"
                    aria-hidden="true"
                  />
                  <div className="min-w-0 space-y-0.5">
                    <p className="line-clamp-2 text-sm font-semibold leading-snug text-ink-secondary transition-colors group-hover:text-navy-900 sm:text-[15px]">
                      {task.title}
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-ink-muted tabular-nums">
                      {task.category}
                      {task.completedAt && ` · Confirmed ${formatDate(task.completedAt)}`}
                    </p>
                  </div>
                </div>
                <ArrowRight
                  className="mt-0.5 h-4 w-4 shrink-0 text-ink-muted transition-[transform,color] duration-150 group-hover:translate-x-0.5 group-hover:text-violet-700 motion-reduce:transition-none sm:mt-0"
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

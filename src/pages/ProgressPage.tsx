import {ArrowRight, CheckCircle2, Clock} from 'lucide-react';
import {
  Card,
  PageContainer,
  PageHeader,
  StatusBadge,
} from '../components';
import {ExecutionStatus, STATUS_LABELS} from '../types';
import type {ActivityEntry, RescueSessionRecord, Responsibility} from '../types';
import {formatDate} from '../utils';

export interface ProgressPageProps {
  tasks: readonly Responsibility[];
  activityLog: readonly ActivityEntry[];
  rescueSessions: readonly RescueSessionRecord[];
  metrics: {
    activeCount: number;
    completedCount: number;
    completedActions: number;
    outstandingActions: number;
    totalActions: number;
    rescueCount: number;
  };
  onNavigate: (to: string) => void;
}

function isSameLocalDay(isoDate: string): boolean {
  const target = new Date(isoDate);
  const now = new Date();
  return (
    target.getFullYear() === now.getFullYear() &&
    target.getMonth() === now.getMonth() &&
    target.getDate() === now.getDate()
  );
}

export function ProgressPage({
  tasks,
  activityLog,
  rescueSessions,
  metrics,
  onNavigate,
}: ProgressPageProps) {
  const todayIso = new Date().toISOString();
  const statusCounts = Object.values(ExecutionStatus).map((status) => ({
    status,
    label: STATUS_LABELS[status],
    count: tasks.filter((task) => task.status === status).length,
  }));

  const actionsCompletedToday = activityLog.filter(
    (entry) =>
      entry.kind === 'action_completed' && isSameLocalDay(entry.timestamp)
  ).length;
  const tasksCompletedToday = tasks.filter(
    (task) => task.completedAt && isSameLocalDay(task.completedAt)
  ).length;
  const rescuesToday = rescueSessions.filter((item) =>
    isSameLocalDay(item.completedAt)
  ).length;

  const summaryStats = [
    {
      label: 'Active tasks',
      value: metrics.activeCount,
      note: 'Not yet confirmed complete',
    },
    {
      label: 'Completed tasks',
      value: metrics.completedCount,
      note: 'Confirmed by you',
    },
    {
      label: 'Completed actions',
      value: metrics.completedActions,
      note: `of ${metrics.totalActions} total steps`,
    },
    {
      label: 'Outstanding actions',
      value: metrics.outstandingActions,
      note: 'Remaining checklist steps',
    },
  ];

  return (
    <PageContainer className="space-y-8">
      <PageHeader
        title="Progress"
        description="Straightforward progress calculated live from your actual tasks and action steps. Tasks only count as completed after you confirm all required work is finished."
      />

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {summaryStats.map((stat) => (
          <Card key={stat.label} padding="md" className="space-y-1.5">
            <p className="text-xs font-medium text-ink-muted">{stat.label}</p>
            <p className="font-display text-3xl font-semibold text-navy-900 tabular-nums">
              {stat.value}
            </p>
            <p className="text-xs text-ink-secondary">{stat.note}</p>
          </Card>
        ))}
      </section>

      <section className="grid gap-6 lg:grid-cols-12">
        <Card padding="lg" className="space-y-5 lg:col-span-5">
          <div className="space-y-1">
            <h2 className="font-display text-base font-semibold text-navy-900">
              Daily progress summary
            </h2>
            <p className="text-xs text-ink-muted">{formatDate(todayIso)}</p>
          </div>

          <dl className="divide-y divide-border-subtle border-y border-border-subtle text-sm">
            <div className="flex items-center justify-between py-3">
              <dt className="text-ink-secondary">Actions completed today</dt>
              <dd className="font-mono font-medium text-navy-900 tabular-nums">
                {actionsCompletedToday}
              </dd>
            </div>
            <div className="flex items-center justify-between py-3">
              <dt className="text-ink-secondary">Tasks confirmed complete</dt>
              <dd className="font-mono font-medium text-navy-900 tabular-nums">
                {tasksCompletedToday}
              </dd>
            </div>
            <div className="flex items-center justify-between py-3">
              <dt className="text-ink-secondary">Rescue sprints finished</dt>
              <dd className="font-mono font-medium text-navy-900 tabular-nums">
                {rescuesToday}
              </dd>
            </div>
          </dl>

          <p className="text-xs leading-relaxed text-ink-muted">
            No streaks, coins, or scores—just clear visibility into finished
            work and remaining obligations.
          </p>
        </Card>

        <Card padding="lg" className="space-y-5 lg:col-span-7">
          <div className="space-y-1">
            <h2 className="font-display text-base font-semibold text-navy-900">
              Tasks by status
            </h2>
            <p className="text-xs text-ink-muted">
              Live breakdown across all four task states
            </p>
          </div>

          <div className="space-y-4">
            {statusCounts.map((row) => {
              const pct =
                tasks.length === 0
                  ? 0
                  : Math.round((row.count / tasks.length) * 100);
              return (
                <div key={row.status} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <StatusBadge status={row.status} size="sm" />
                    <span className="font-mono text-ink-secondary tabular-nums">
                      {row.count} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-surface-subtle">
                    <div
                      className={`h-full rounded-full transition-[width] duration-200 ${
                        row.status === ExecutionStatus.Completed
                          ? 'bg-success-ink'
                          : row.status === ExecutionStatus.InProgress
                            ? 'bg-violet-600'
                            : row.status === ExecutionStatus.WaitingForInfo
                              ? 'bg-warning-ink'
                              : 'bg-navy-600'
                      }`}
                      style={{width: `${pct}%`}}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      </section>

      <section className="grid gap-6 lg:grid-cols-12 lg:items-start">
        <Card padding="none" className="overflow-hidden lg:col-span-7">
          <div className="flex items-center justify-between gap-4 border-b border-border-subtle px-6 py-4">
            <h2 className="font-display text-base font-semibold text-navy-900">
              Individual task progress
            </h2>
            <span className="font-mono text-xs text-ink-muted tabular-nums">
              {tasks.length} tasks
            </span>
          </div>

          {tasks.length === 0 ? (
            <div className="px-6 py-10 text-sm text-ink-secondary">
              No tasks recorded yet.
            </div>
          ) : (
            <ul className="divide-y divide-border-subtle">
              {tasks.map((task) => {
                const done = task.steps.filter((s) => s.completed).length;
                return (
                  <li key={task.id}>
                    <button
                      type="button"
                      onClick={() => onNavigate(`/workspace/${task.id}`)}
                      className="group flex w-full flex-col gap-2.5 px-6 py-4 text-left transition-colors hover:bg-canvas sm:flex-row sm:items-center sm:justify-between cursor-pointer"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-medium text-navy-900 group-hover:text-violet-700 transition-colors">
                            {task.title}
                          </span>
                          <StatusBadge status={task.status} size="sm" />
                        </div>
                        <p className="text-xs text-ink-muted tabular-nums">
                          {task.category} · {done}/{task.steps.length} actions
                        </p>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        <div className="h-1.5 w-24 overflow-hidden rounded-full bg-surface-subtle">
                          <div
                            className="h-full rounded-full bg-violet-600 transition-[width] duration-200"
                            style={{width: `${task.progress}%`}}
                          />
                        </div>
                        <span className="w-9 text-right font-mono text-xs text-ink-secondary tabular-nums">
                          {task.progress}%
                        </span>
                        <ArrowRight
                          className="h-4 w-4 text-ink-muted group-hover:text-navy-900"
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

        <Card padding="none" className="overflow-hidden lg:col-span-5">
          <div className="flex items-center justify-between gap-4 border-b border-border-subtle px-6 py-4">
            <h2 className="font-display text-base font-semibold text-navy-900">
              Recent activity
            </h2>
          </div>

          {activityLog.length === 0 ? (
            <div className="px-6 py-10 text-sm text-ink-secondary">
              No recent activity yet.
            </div>
          ) : (
            <ul className="divide-y divide-border-subtle">
              {activityLog.slice(0, 12).map((entry) => {
                const isDone =
                  entry.kind === 'action_completed' ||
                  entry.kind === 'rescue_completed' ||
                  entry.message.startsWith('Confirmed completion');
                return (
                  <li key={entry.id} className="px-6 py-3.5">
                    <div className="flex items-start gap-2.5">
                      {isDone ? (
                        <CheckCircle2
                          className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success-ink"
                          aria-hidden="true"
                        />
                      ) : (
                        <Clock
                          className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ink-muted"
                          aria-hidden="true"
                        />
                      )}
                      <div className="min-w-0 space-y-0.5">
                        <p className="text-xs leading-relaxed text-ink-secondary">
                          {entry.message}
                        </p>
                        <p className="text-[11px] text-ink-muted tabular-nums">
                          {formatDate(entry.timestamp)}
                        </p>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </section>
    </PageContainer>
  );
}

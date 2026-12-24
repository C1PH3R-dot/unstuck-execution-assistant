import {useMemo, useState} from 'react';
import {ArrowRight, Plus, Search} from 'lucide-react';
import {
  Button,
  Card,
  Input,
  PageContainer,
  PageHeader,
  PriorityBadge,
  StatusBadge,
  Tabs,
} from '../components';
import {TASK_CATEGORIES} from '../data';
import {ExecutionStatus, STATUS_LABELS} from '../types';
import type {Responsibility, TaskCategory} from '../types';
import {formatDate} from '../utils';

export interface MyTasksPageProps {
  tasks: readonly Responsibility[];
  onNavigate: (to: string) => void;
}

type StatusFilter = 'all' | ExecutionStatus;

const STATUS_TABS = [
  {value: 'all' as const, label: 'All'},
  {
    value: ExecutionStatus.NotStarted,
    label: STATUS_LABELS[ExecutionStatus.NotStarted],
  },
  {
    value: ExecutionStatus.InProgress,
    label: STATUS_LABELS[ExecutionStatus.InProgress],
  },
  {
    value: ExecutionStatus.WaitingForInfo,
    label: STATUS_LABELS[ExecutionStatus.WaitingForInfo],
  },
  {
    value: ExecutionStatus.Completed,
    label: STATUS_LABELS[ExecutionStatus.Completed],
  },
];

export function MyTasksPage({tasks, onNavigate}: MyTasksPageProps) {
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | TaskCategory>('all');
  const [search, setSearch] = useState('');

  const filteredTasks = useMemo(() => {
    const query = search.trim().toLowerCase();
    return tasks.filter((task) => {
      if (statusFilter !== 'all' && task.status !== statusFilter) return false;
      if (categoryFilter !== 'all' && task.category !== categoryFilter) return false;
      if (
        query &&
        !task.title.toLowerCase().includes(query) &&
        !task.description.toLowerCase().includes(query)
      ) {
        return false;
      }
      return true;
    });
  }, [tasks, statusFilter, categoryFilter, search]);

  return (
    <PageContainer className="space-y-8">
      <PageHeader
        title="My Tasks"
        description="Filter across every responsibility by status, category, or keyword and jump straight into its workspace."
        actions={
          <Button
            variant="primary"
            onClick={() => onNavigate('/')}
            leftIcon={<Plus className="h-4 w-4" aria-hidden="true" />}
          >
            New task
          </Button>
        }
      />

      <div className="space-y-4">
        <Tabs
          items={STATUS_TABS}
          value={statusFilter}
          onChange={setStatusFilter}
          ariaLabel="Filter tasks by status"
        />

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="sm:w-80">
            <Input
              aria-label="Search tasks"
              placeholder="Search tasks by title or note..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              leftIcon={<Search className="h-4 w-4" aria-hidden="true" />}
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setCategoryFilter('all')}
              className={`rounded-lg border px-3 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
                categoryFilter === 'all'
                  ? 'border-navy-900 bg-navy-900 text-white'
                  : 'border-border-subtle bg-surface text-ink-secondary hover:bg-surface-subtle'
              }`}
            >
              All categories
            </button>
            {TASK_CATEGORIES.map((category) => (
              <button
                key={category}
                type="button"
                onClick={() => setCategoryFilter(category)}
                className={`rounded-lg border px-3 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
                  categoryFilter === category
                    ? 'border-violet-200 bg-violet-50 text-violet-700'
                    : 'border-border-subtle bg-surface text-ink-secondary hover:bg-surface-subtle'
                }`}
              >
                {category}
              </button>
            ))}
          </div>
        </div>
      </div>

      <Card padding="none" className="overflow-hidden">
        {filteredTasks.length === 0 ? (
          <div className="px-6 py-14 text-center space-y-4">
            <div className="space-y-1.5">
              <p className="text-base font-medium text-navy-900">
                No tasks match these filters
              </p>
              <p className="text-sm text-ink-secondary">
                Try clearing your search or create a new responsibility from the
                dashboard.
              </p>
            </div>
            <div className="flex items-center justify-center gap-2.5">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setStatusFilter('all');
                  setCategoryFilter('all');
                  setSearch('');
                }}
              >
                Clear filters
              </Button>
              <Button variant="primary" size="sm" onClick={() => onNavigate('/')}>
                Create task
              </Button>
            </div>
          </div>
        ) : (
          <ul className="divide-y divide-border-subtle">
            {filteredTasks.map((task) => {
              const doneCount = task.steps.filter((step) => step.completed).length;
              return (
                <li key={task.id}>
                  <button
                    type="button"
                    onClick={() => onNavigate(`/workspace/${task.id}`)}
                    className="group flex w-full flex-col gap-3 px-6 py-4 text-left transition-colors hover:bg-canvas sm:flex-row sm:items-center sm:justify-between cursor-pointer"
                  >
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium text-sm text-navy-900 group-hover:text-violet-700 transition-colors">
                          {task.title}
                        </span>
                        <StatusBadge status={task.status} size="sm" />
                        <PriorityBadge priority={task.priority} compact />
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
                        <div className="h-1.5 w-24 overflow-hidden rounded-full bg-surface-subtle">
                          <div
                            className="h-full rounded-full bg-violet-600 transition-[width] duration-200"
                            style={{width: `${task.progress}%`}}
                          />
                        </div>
                        <span className="w-9 text-right font-mono text-xs text-ink-secondary tabular-nums">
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
    </PageContainer>
  );
}

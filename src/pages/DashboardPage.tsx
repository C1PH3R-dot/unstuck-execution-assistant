import {useState} from 'react';
import {AlertTriangle, Compass, X} from 'lucide-react';
import {
  ActiveTasksOverview,
  Button,
  CompletedTasksOverview,
  NextBestActionCard,
  PageContainer,
  RescueModeCard,
  TaskComposer,
} from '../components';
import {ExecutionStatus} from '../types';
import type {CreateTaskInput, Responsibility} from '../types';
import {AuroraBackground} from '../components/ui/AuroraBackground';
import {FlipWords} from '../components/ui/FlipWords';

export interface DashboardPageProps {
  tasks: readonly Responsibility[];
  nextBestAction: Responsibility | null;
  rescueCount: number;
  recoveredFromCorruption: boolean;
  onDismissRecovery: () => void;
  onCreateTask: (input: CreateTaskInput) => Promise<Responsibility>;
  onNavigate: (to: string) => void;
  onStartTour: () => void;
  hasSeenTour: boolean;
}

export function DashboardPage({
  tasks,
  nextBestAction,
  rescueCount,
  recoveredFromCorruption,
  onDismissRecovery,
  onCreateTask,
  onNavigate,
  onStartTour,
  hasSeenTour,
}: DashboardPageProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);

  const activeTasks = tasks.filter(
    (task) => task.status !== ExecutionStatus.Completed
  );
  const completedTasks = tasks.filter(
    (task) => task.status === ExecutionStatus.Completed
  );

  const handleCreateTask = async (input: CreateTaskInput) => {
    setIsSubmitting(true);
    try {
      const created = await onCreateTask(input);
      onNavigate(`/workspace/${created.id}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleStartRescue = (taskId?: string) => {
    if (taskId) {
      onNavigate(`/rescue/${taskId}`);
    } else {
      onNavigate('/rescue');
    }
  };

  return (
    <PageContainer className="relative isolate space-y-8 sm:space-y-10">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-28 -bottom-24 -z-10 overflow-hidden"
      >
        <div className="dashboard-ambient-glow absolute inset-0 motion-safe:animate-dashboard-ambient motion-reduce:animate-none" />
      </div>

      {recoveredFromCorruption && (
        <div
          role="alert"
          className="flex items-start justify-between gap-3 rounded-xl border border-warning-border bg-warning-bg px-4 py-3 text-xs text-warning-ink"
        >
          <span className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              Previously saved browser data was unreadable and has been reset to
              clean sample data.
            </span>
          </span>
          <button
            type="button"
            onClick={onDismissRecovery}
            aria-label="Dismiss notice"
            className="shrink-0 rounded p-0.5 hover:bg-white/60 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      <AuroraBackground className="rounded-3xl px-5 py-6 sm:px-8 sm:py-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <header className="space-y-2">
            <p className="text-sm font-semibold text-violet-200">
              From Overwhelmed to Done.
            </p>
            <h1 data-tour="dashboard-overview" className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-ink-on-dark leading-[1.12]">
              <span className="sr-only">Let&apos;s get things moving.</span>
              <span aria-hidden="true" className="flex flex-wrap items-baseline gap-x-2">
                <span>Let&apos;s get things</span>
                <FlipWords words={['moving.', 'started.', 'unstuck.']} className="text-violet-200" />
              </span>
            </h1>
          </header>
          <Button variant="secondary" size="sm" onClick={onStartTour} leftIcon={<Compass className="h-3.5 w-3.5" aria-hidden="true" />}>
            {hasSeenTour ? 'Replay tour' : 'Take a tour'}
          </Button>
        </div>
      </AuroraBackground>

      <TaskComposer
        onSubmitTask={handleCreateTask}
        isSubmitting={isSubmitting}
      />

      <section className="grid gap-6 lg:grid-cols-12 lg:items-stretch">
        <div className="min-w-0 lg:col-span-7">
          <RescueModeCard
            recommendedTask={nextBestAction}
            rescueCount={rescueCount}
            onStartRescue={handleStartRescue}
          />
        </div>
        <div className="min-w-0 lg:col-span-5">
          <NextBestActionCard
            task={nextBestAction}
            onOpenWorkspace={(id) => onNavigate(`/workspace/${id}`)}
            onStartRescue={(id) => handleStartRescue(id)}
          />
        </div>
      </section>

      <section className="grid gap-6 lg:grid-cols-12 lg:items-start">
        <div className="min-w-0 lg:col-span-7">
          <ActiveTasksOverview
            tasks={activeTasks}
            onOpenTask={(id) => onNavigate(`/workspace/${id}`)}
            onViewAll={() => onNavigate('/tasks')}
          />
        </div>
        <div className="min-w-0 lg:col-span-5">
          <CompletedTasksOverview
            tasks={completedTasks}
            onOpenTask={(id) => onNavigate(`/workspace/${id}`)}
          />
        </div>
      </section>
    </PageContainer>
  );
}

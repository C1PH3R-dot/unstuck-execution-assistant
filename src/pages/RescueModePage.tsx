import {useEffect, useState} from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Pause,
  Play,
  RotateCcw,
  Zap,
} from 'lucide-react';
import {
  Badge,
  Breadcrumb,
  Button,
  Card,
  PageContainer,
  PageHeader,
  Select,
  Textarea,
  VoiceCaptureButton,
  ListenButton,
  TranslatePanel,
} from '../components';
import {generateRescuePlan, getRecommendedInternshipAction, prioritizeInternshipAction} from '../services';
import {ExecutionStatus} from '../types';
import type {RescuePlan, Responsibility} from '../types';
import {cn} from '../utils';

export interface RescueModePageProps {
  tasks: readonly Responsibility[];
  initialTaskId?: string;
  onCompleteSprint: (
    plan: RescuePlan,
    editedContent: string,
    actionStepId?: string
  ) => {deliverableId: string; completedStepId?: string};
  onNavigate: (to: string) => void;
}

type RescueStage = 'input' | 'analyzing' | 'plan' | 'timer' | 'done';

const FRICTION_HINTS = [
  'Too big or unclear',
  'Perfectionism',
  'Waiting on info',
  'Low energy',
  'Avoidance or dread',
] as const;

const SPRINT_SECONDS = 10 * 60;

function formatTimer(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function RescueModePage({
  tasks,
  initialTaskId,
  onCompleteSprint,
  onNavigate,
}: RescueModePageProps) {
  const activeTasks = tasks.filter(
    (task) => task.status !== ExecutionStatus.Completed
  );

  const [selectedTaskId, setSelectedTaskId] = useState<string>(
    initialTaskId && activeTasks.some((t) => t.id === initialTaskId)
      ? initialTaskId
      : activeTasks[0]?.id ?? ''
  );
  const [selectedActionStepId, setSelectedActionStepId] = useState<string>('');
  const [stepManuallySelected, setStepManuallySelected] = useState(false);
  const [internshipDecisionStatus, setInternshipDecisionStatus] = useState('');
  const [struggle, setStruggle] = useState('');
  const [autoSuggestedStruggle, setAutoSuggestedStruggle] = useState('');
  const [frictionHint, setFrictionHint] = useState<string>('');
  const [error, setError] = useState<string | null>(null);

  const [stage, setStage] = useState<RescueStage>('input');
  const [plan, setPlan] = useState<RescuePlan | null>(null);
  const [deliverableDraft, setDeliverableDraft] = useState('');
  const [savedDeliverableId, setSavedDeliverableId] = useState<string | undefined>();
  const [completedStepTitle, setCompletedStepTitle] = useState<string | undefined>();

  const [secondsLeft, setSecondsLeft] = useState(SPRINT_SECONDS);
  const [timerRunning, setTimerRunning] = useState(false);

  useEffect(() => {
    if (initialTaskId && activeTasks.some((t) => t.id === initialTaskId)) {
      setSelectedTaskId(initialTaskId);
      setSelectedActionStepId('');
    }
  }, [initialTaskId]);

  useEffect(() => {
    const task = activeTasks.find((item) => item.id === selectedTaskId);
    if (!task?.internshipCvAnalysis) {
      setSelectedActionStepId('');
      setStepManuallySelected(false);
      setInternshipDecisionStatus('');
      setStruggle((current) => current === autoSuggestedStruggle ? '' : current);
      setAutoSuggestedStruggle('');
      return;
    }
    const recommendedStep = getRecommendedInternshipAction(task);
    setSelectedActionStepId(recommendedStep?.id ?? '');
    setStepManuallySelected(false);
    setInternshipDecisionStatus('');
    if (recommendedStep) {
      const nextSuggestion = `Help me make a 10-minute start on this application action: ${recommendedStep.title}`;
      setStruggle((current) =>
        !current.trim() || current === autoSuggestedStruggle ? nextSuggestion : current
      );
      setAutoSuggestedStruggle(nextSuggestion);
    } else {
      setStruggle((current) => current === autoSuggestedStruggle ? '' : current);
      setAutoSuggestedStruggle('');
    }
  }, [selectedTaskId]);

  useEffect(() => {
    if (!timerRunning || stage !== 'timer') return;
    const handle = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(handle);
  }, [timerRunning, stage]);

  const selectedTask = tasks.find((task) => task.id === selectedTaskId);
  const incompleteSteps = selectedTask
    ? selectedTask.steps.filter((step) => !step.completed)
    : [];
  const selectedActionStep = incompleteSteps.find(
    (step) => step.id === selectedActionStepId
  );

  const handleAnalyze = async () => {
    const trimmed = struggle.trim();
    if (!trimmed) {
      setError('Tell us briefly what is making this task hard to start.');
      return;
    }

    setError(null);
    setStage('analyzing');

    try {
      let actionStepId = selectedActionStepId;
      if (selectedTask?.internshipCvAnalysis && !stepManuallySelected) {
        const decision = await prioritizeInternshipAction(selectedTask);
        actionStepId = decision.actionStepId ?? getRecommendedInternshipAction(selectedTask)?.id ?? '';
        setSelectedActionStepId(actionStepId);
        setInternshipDecisionStatus(decision.source === 'prism'
          ? `Prism selected an unfinished checklist action (${Math.round((decision.confidence ?? 0) * 100)}% confidence).`
          : 'Using the existing deterministic checklist priority.');
      }
      const result = await generateRescuePlan({
        struggle: trimmed,
        frictionHint: frictionHint || undefined,
        task: selectedTask,
        recommendedActionStepId: actionStepId || undefined,
      });
      setPlan(result);
      setDeliverableDraft(result.deliverable.content);
      setStage('plan');
    } catch {
      setError('Could not generate a rescue plan. Please try again.');
      setStage('input');
    }
  };

  const handleStartAction = () => {
    setSecondsLeft(SPRINT_SECONDS);
    setTimerRunning(true);
    setStage('timer');
  };

  const handleMarkCompleted = () => {
    if (!plan) return;
    setTimerRunning(false);
    const {deliverableId, completedStepId} = onCompleteSprint(
      plan,
      deliverableDraft,
      selectedActionStep?.id
    );
    setSavedDeliverableId(deliverableId);
    setCompletedStepTitle(completedStepId ? selectedActionStep?.title : undefined);
    setStage('done');
  };

  const handleReset = () => {
    setTimerRunning(false);
    setSecondsLeft(SPRINT_SECONDS);
    setPlan(null);
    setDeliverableDraft('');
    setSelectedActionStepId('');
    setStruggle('');
    setFrictionHint('');
    setSavedDeliverableId(undefined);
    setCompletedStepTitle(undefined);
    setStage('input');
  };

  const taskOptions = [
    {label: 'Describe a standalone struggle', value: ''},
    ...activeTasks.map((task) => ({
      label: `${task.title} (${task.category})`,
      value: task.id,
    })),
  ];

  const stepIndex =
    stage === 'input'
      ? 1
      : stage === 'analyzing'
        ? 2
        : stage === 'plan'
          ? 3
          : stage === 'timer'
            ? 4
            : 5;

  return (
    <PageContainer width="narrow" className="space-y-8">
      <PageHeader
        breadcrumb={
          <Breadcrumb
            items={[{label: 'Home', to: '/'}, {label: '10-Minute Rescue Mode'}]}
            onNavigate={onNavigate}
          />
        }
        eyebrow="Signature workflow"
        title="10-Minute Rescue Mode"
        description="Name what feels stuck, diagnose the friction without judgment, and finish one practical starting deliverable in ten minutes."
      />

      <div className="flex items-center gap-2 text-xs text-ink-muted tabular-nums">
        {['Describe', 'Diagnose', 'Plan', 'Execute', 'Done'].map((label, idx) => {
          const num = idx + 1;
          const active = num === stepIndex;
          const completed = num < stepIndex;
          return (
            <div key={label} className="flex items-center gap-2">
              <span
                className={cn(
                  'font-medium transition-colors',
                  active
                    ? 'text-violet-700'
                    : completed
                      ? 'text-navy-900'
                      : 'text-ink-muted'
                )}
              >
                {num}. {label}
              </span>
              {idx < 4 && (
                <span className="text-border-strong" aria-hidden="true">
                  /
                </span>
              )}
            </div>
          );
        })}
      </div>

      {stage === 'input' && (
        <Card padding="lg" className="space-y-6">
          <div className="space-y-1.5">
            <h2 className="font-display text-lg font-semibold text-navy-900">
              What are you struggling with right now?
            </h2>
            <p className="text-sm text-ink-secondary">
              Pick an active task to link progress automatically, or describe the
              situation directly.
            </p>
          </div>

          <Select
            label="Link to an active task (optional)"
            options={taskOptions}
            value={selectedTaskId}
            onChange={(event) => {
              setSelectedTaskId(event.target.value);
            }}
          />

          {selectedTask && (
            <div className="space-y-2.5">
              <div className="space-y-0.5">
                <span className="block text-sm font-medium text-navy-900">
                  Action step you&apos;re working on
                </span>
                <p className="text-xs text-ink-muted">
                  Only the step you select below will be marked completed when
                  you finish this sprint.
                </p>
              </div>

              {internshipDecisionStatus && <p className="text-xs text-ink-muted" role="status">{internshipDecisionStatus}</p>}
              {incompleteSteps.length === 0 ? (
                <p className="rounded-lg border border-border-subtle bg-surface-subtle px-3.5 py-2.5 text-xs text-ink-secondary">
                  This task has no incomplete action steps left. Completing this
                  sprint will save your draft without changing any steps.
                </p>
              ) : (
                <fieldset className="space-y-2">
                  <legend className="sr-only">
                    Select the action step you are working on
                  </legend>
                  {incompleteSteps.map((step) => {
                    const checked = selectedActionStepId === step.id;
                const recommended = selectedTask.internshipCvAnalysis &&
                  getRecommendedInternshipAction(selectedTask)?.id === step.id;
                    return (
                      <label
                        key={step.id}
                        className={cn(
                          'flex items-start gap-3 rounded-lg border px-3.5 py-2.5 text-sm transition-colors cursor-pointer',
                          checked
                            ? 'border-violet-200 bg-violet-50 text-violet-900'
                            : 'border-border-subtle bg-surface text-ink-secondary hover:bg-surface-subtle'
                        )}
                      >
                        <input
                          type="radio"
                          name="rescue-action-step"
                          value={step.id}
                          checked={checked}
                          onChange={() => { setStepManuallySelected(true); setSelectedActionStepId(step.id); setInternshipDecisionStatus('Using the checklist action you selected.'); }}
                          className="mt-0.5 h-4 w-4 accent-violet-600 cursor-pointer"
                        />
                        <span className="min-w-0 flex-1 leading-snug">
                          {step.title}
                          {recommended && (
                            <span className="ml-2 inline-block rounded-md bg-violet-100 px-1.5 py-0.5 text-[10px] font-semibold text-violet-700">
                              Suggested next action
                            </span>
                          )}
                          {step.notes && (
                            <span className="mt-1 block text-xs leading-relaxed text-ink-muted">
                              {step.notes}
                            </span>
                          )}
                        </span>
                        <span className="shrink-0 font-mono text-xs text-ink-muted tabular-nums">
                          {step.estimatedMinutes} min
                        </span>
                      </label>
                    );
                  })}
                  <label
                    className={cn(
                      'flex items-center gap-3 rounded-lg border px-3.5 py-2 text-xs transition-colors cursor-pointer',
                      selectedActionStepId === ''
                        ? 'border-border-strong bg-surface-subtle text-navy-900'
                        : 'border-border-subtle bg-surface text-ink-muted hover:bg-surface-subtle'
                    )}
                  >
                    <input
                      type="radio"
                      name="rescue-action-step"
                      value=""
                      checked={selectedActionStepId === ''}
                      onChange={() => { setStepManuallySelected(true); setSelectedActionStepId(''); setInternshipDecisionStatus('No task action will be marked complete.'); }}
                      className="h-3.5 w-3.5 accent-violet-600 cursor-pointer"
                    />
                    <span>Do not mark any task action step complete</span>
                  </label>
                </fieldset>
              )}
            </div>
          )}

          <Textarea
            label="What feels stuck?"
            rows={3}
            placeholder="Example: I keep opening the internship application email and closing it because I don't know how to open it without sounding awkward."
            value={struggle}
            onChange={(event) => {
              setStruggle(event.target.value);
              if (error) setError(null);
            }}
            error={error ?? undefined}
          />

          <VoiceCaptureButton
            label="Describe by voice"
            onTranscript={(transcript) => {
              setStruggle(transcript);
              setError(null);
            }}
          />

          <div className="space-y-2">
            <span className="block text-xs font-medium text-ink-muted">
              Optional friction cue
            </span>
            <div className="flex flex-wrap gap-2">
              {FRICTION_HINTS.map((hint) => {
                const selected = frictionHint === hint;
                return (
                  <button
                    key={hint}
                    type="button"
                    onClick={() => setFrictionHint(selected ? '' : hint)}
                    className={cn(
                      'rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer',
                      selected
                        ? 'border-violet-200 bg-violet-50 text-violet-700'
                        : 'border-border-subtle bg-surface text-ink-secondary hover:bg-surface-subtle'
                    )}
                  >
                    {hint}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-subtle pt-5">
            <span className="text-[11px] text-ink-muted">
              {plan?.providerLabel ?? 'Sarvam 105B (server-side)'}
            </span>
            <Button
              variant="accent"
              size="md"
              onClick={handleAnalyze}
              leftIcon={<Zap className="h-4 w-4" aria-hidden="true" />}
            >
              Generate 10-minute action
            </Button>
          </div>
        </Card>
      )}

      {stage === 'analyzing' && (
        <Card padding="lg" className="space-y-4 py-12 text-center">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-violet-50 text-violet-600">
            <Zap className="h-5 w-5 animate-pulse" aria-hidden="true" />
          </div>
          <h2 className="font-display text-lg font-semibold text-navy-900">
            Breaking down the friction…
          </h2>
          <p className="mx-auto max-w-md text-sm text-ink-secondary">
            Identifying the likely blocker, cutting the task down to ten
            minutes, and drafting a practical starter artifact.
          </p>
        </Card>
      )}

      {stage === 'plan' && plan && (
        <div className="space-y-6">
          <Card variant="navy" padding="lg" className="space-y-4">
            <div className="flex items-center gap-2 text-xs font-medium text-violet-200">
              <AlertCircle className="h-4 w-4" aria-hidden="true" />
              <span>Most likely blocker</span>
            </div>
            <h2 className="font-display text-2xl font-semibold text-ink-on-dark leading-snug">
              {plan.likelyBlocker}
            </h2>
            <p className="text-sm leading-relaxed text-ink-on-dark-muted">
              {plan.blockerExplanation}
            </p>
            <p className="border-t border-navy-800 pt-3 text-xs text-ink-on-dark-muted">
              {plan.situationSummary}
            </p>
          </Card>

          <Card padding="lg" className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Badge tone="violet">10-minute starting action</Badge>
              <span className="inline-flex items-center gap-1 text-xs font-mono text-ink-muted tabular-nums">
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                {plan.estimatedMinutes}:00
              </span>
            </div>
            <p className="font-display text-xl font-semibold text-navy-900 leading-snug">
              {plan.tenMinuteAction}
            </p>
            <ListenButton
              label="Listen to action and steps"
              text={[plan.tenMinuteAction, ...plan.actionSteps].join('. ')}
            />
            <TranslatePanel text={[plan.tenMinuteAction, ...plan.actionSteps].join('\n')} label="Translate Rescue Mode instructions" />
            <ol className="space-y-2 text-sm text-ink-secondary list-decimal pl-5">
              {plan.actionSteps.map((step) => (
                <li key={step} className="leading-relaxed">
                  {step}
                </li>
              ))}
            </ol>
            {selectedTask && (
              <p className="border-t border-border-subtle pt-3 text-xs text-ink-muted">
                {selectedActionStep
                  ? `Linked action step to complete: "${selectedActionStep.title}"`
                  : 'No action step selected — no task steps will be marked completed.'}
              </p>
            )}
          </Card>

          <Card padding="lg" className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-base font-semibold text-navy-900">
                  Starter deliverable: {plan.deliverable.title}
                </h3>
                <p className="text-xs text-ink-muted">
                  Generated draft — edit right here during your sprint.
                </p>
              </div>
              <Badge tone="neutral">AI draft</Badge>
            </div>
            <Textarea
              rows={9}
              value={deliverableDraft}
              onChange={(event) => setDeliverableDraft(event.target.value)}
              className="font-mono text-xs leading-relaxed"
            />
          </Card>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <Button variant="secondary" onClick={() => setStage('input')}>
              Change struggle
            </Button>
            <Button
              variant="accent"
              size="lg"
              onClick={handleStartAction}
              leftIcon={<Play className="h-4 w-4" aria-hidden="true" />}
            >
              Start This Action
            </Button>
          </div>
        </div>
      )}

      {stage === 'timer' && plan && (
        <div className="space-y-6">
          <Card variant="navy" padding="lg" className="space-y-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1">
                <p className="text-xs font-medium text-violet-200">
                  Focus timer active
                </p>
                <p className="font-display text-lg font-semibold text-ink-on-dark">
                  {plan.tenMinuteAction}
                </p>
                <ListenButton
                  label="Listen to this sprint action"
                  text={[plan.tenMinuteAction, ...plan.actionSteps].join('. ')}
                />
                <TranslatePanel text={[plan.tenMinuteAction, ...plan.actionSteps].join('\n')} label="Translate sprint instructions" />
              </div>

              <div className="font-mono text-4xl font-medium tracking-tight text-white tabular-nums shrink-0">
                {formatTimer(secondsLeft)}
              </div>
            </div>

            <div className="h-2 w-full overflow-hidden rounded-full bg-navy-700">
              <div
                className="h-full rounded-full bg-violet-500 transition-[width] duration-300"
                style={{
                  width: `${Math.round(((SPRINT_SECONDS - secondsLeft) / SPRINT_SECONDS) * 100)}%`,
                }}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setTimerRunning((prev) => !prev)}
                  leftIcon={
                    timerRunning ? (
                      <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <Play className="h-3.5 w-3.5" aria-hidden="true" />
                    )
                  }
                >
                  {timerRunning ? 'Pause' : 'Resume'}
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setTimerRunning(false);
                    setSecondsLeft(SPRINT_SECONDS);
                  }}
                  className="text-ink-on-dark-muted hover:bg-navy-800 hover:text-white"
                  leftIcon={<RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />}
                >
                  Reset
                </Button>
              </div>

              <Button
                variant="accent"
                size="md"
                onClick={handleMarkCompleted}
                leftIcon={<CheckCircle2 className="h-4 w-4" aria-hidden="true" />}
              >
                Mark Action Completed
              </Button>
            </div>
          </Card>

          <Card padding="lg" className="space-y-3">
            <h3 className="font-display text-base font-semibold text-navy-900">
              {plan.deliverable.title}
            </h3>
            <p className="text-xs text-ink-muted">
              Fill in the rough draft below. It will save automatically when you
              mark this action completed.
            </p>
            <Textarea
              rows={11}
              value={deliverableDraft}
              onChange={(event) => setDeliverableDraft(event.target.value)}
              className="font-mono text-xs leading-relaxed"
            />
          </Card>
        </div>
      )}

      {stage === 'done' && plan && (
        <Card padding="lg" className="space-y-6">
          <div className="flex items-start gap-3">
            <CheckCircle2
              className="mt-1 h-6 w-6 shrink-0 text-success-ink"
              aria-hidden="true"
            />
            <div className="space-y-1.5">
              <h2 className="font-display text-2xl font-semibold text-navy-900">
                10-minute action completed
              </h2>
              <p className="text-sm leading-relaxed text-ink-secondary">
                {selectedTask
                  ? completedStepTitle
                    ? `Completed "${completedStepTitle}" on "${selectedTask.title}" and saved your starter deliverable as a draft.${selectedTask.internshipCvAnalysis ? ' The application still needs to be reviewed and submitted manually.' : ''}`
                    : `Your starter deliverable for "${selectedTask.title}" is saved as a draft. No task action steps were changed.${selectedTask.internshipCvAnalysis ? ' The application still needs to be reviewed and submitted manually.' : ''}`
                  : 'Your standalone draft is saved in Deliverables and your rescue sprint is logged in Progress.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 border-t border-border-subtle pt-5">
            {selectedTask && (
              <Button
                variant="primary"
                onClick={() => onNavigate(`/workspace/${selectedTask.id}`)}
                rightIcon={<ArrowRight className="h-4 w-4" aria-hidden="true" />}
              >
                Open updated task
              </Button>
            )}
            {savedDeliverableId && (
              <Button
                variant="secondary"
                onClick={() => onNavigate(`/deliverables/${savedDeliverableId}`)}
              >
                Edit saved deliverable
              </Button>
            )}
            <Button variant="ghost" onClick={handleReset}>
              Start another rescue
            </Button>
          </div>
        </Card>
      )}
    </PageContainer>
  );
}

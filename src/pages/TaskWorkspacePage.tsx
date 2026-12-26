import {useEffect, useState} from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Calendar,
  Check,
  CheckCircle2,
  Compass,
  FileText,
  Image as ImageIcon,
  Pencil,
  Plus,
  Trash2,
  Zap,
} from 'lucide-react';
import {
  Badge,
  Breadcrumb,
  Button,
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
  ConfirmDialog,
  Input,
  PageContainer,
  PriorityBadge,
  Select,
  StatusBadge,
  Textarea,
  ListenButton,
  TranslatePanel,
} from '../components';
import {TASK_CATEGORIES} from '../data';
import {
  DELIVERABLE_TYPE_LABELS,
  ExecutionStatus,
  STATUS_LABELS,
} from '../types';
import type {
  Deliverable,
  DeliverableType,
  Responsibility,
  TaskCategory,
  TaskPriority,
} from '../types';
import type {UpdateTaskPatch} from '../hooks';
import {cn, formatDate} from '../utils';

export interface TaskWorkspacePageProps {
  task: Responsibility | undefined;
  relatedDeliverables: readonly Deliverable[];
  onNavigate: (to: string) => void;
  onUpdateTask: (taskId: string, patch: UpdateTaskPatch) => void;
  onSetStatus: (
    taskId: string,
    status: ExecutionStatus,
    options?: {confirmedCompleted?: boolean}
  ) => boolean;
  onToggleStep: (taskId: string, stepId: string) => void;
  onAddStep: (
    taskId: string,
    title: string,
    priority?: TaskPriority,
    estimatedMinutes?: number
  ) => void;
  onDeleteTask: (taskId: string) => void;
  onCreateDeliverable: (
    taskId: string,
    type: DeliverableType
  ) => Promise<Deliverable | null>;
}

const STATUS_OPTIONS = Object.values(ExecutionStatus).map((value) => ({
  label: STATUS_LABELS[value],
  value,
}));

const CATEGORY_OPTIONS = TASK_CATEGORIES.map((value) => ({
  label: value,
  value,
}));

export function TaskWorkspacePage({
  task,
  relatedDeliverables,
  onNavigate,
  onUpdateTask,
  onSetStatus,
  onToggleStep,
  onAddStep,
  onDeleteTask,
  onCreateDeliverable,
}: TaskWorkspacePageProps) {
  const [editing, setEditing] = useState(false);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftDescription, setDraftDescription] = useState('');
  const [draftCategory, setDraftCategory] = useState<TaskCategory>('Career');
  const [draftDeadline, setDraftDeadline] = useState('');

  const [newStepTitle, setNewStepTitle] = useState('');
  const [newStepPriority, setNewStepPriority] = useState<TaskPriority>('medium');
  const [generatingType, setGeneratingType] = useState<DeliverableType | null>(null);
  const [deliverableError, setDeliverableError] = useState<string | null>(null);
  const [confirmCompleteOpen, setConfirmCompleteOpen] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  useEffect(() => {
    if (!task) return;
    setDraftTitle(task.title);
    setDraftDescription(task.description);
    setDraftCategory(task.category);
    setDraftDeadline(task.deadline ?? '');
    setEditing(false);
  }, [task?.id]);

  if (!task) {
    return (
      <PageContainer width="narrow" className="space-y-6">
        <Card padding="lg" className="space-y-4">
          <h1 className="font-display text-2xl font-semibold text-navy-900">
            Task not found
          </h1>
          <p className="text-sm text-ink-secondary">
            This task may have been removed or the link may be outdated.
          </p>
          <Button
            variant="primary"
            onClick={() => onNavigate('/tasks')}
            leftIcon={<ArrowLeft className="h-4 w-4" aria-hidden="true" />}
          >
            Back to My Tasks
          </Button>
        </Card>
      </PageContainer>
    );
  }

  const completedSteps = task.steps.filter((step) => step.completed).length;
  const allStepsDone =
    task.steps.length > 0 && completedSteps === task.steps.length;

  const handleSaveEdit = () => {
    const trimmedTitle = draftTitle.trim();
    if (!trimmedTitle) return;
    onUpdateTask(task.id, {
      title: trimmedTitle,
      description: draftDescription.trim() || task.description,
      category: draftCategory,
      deadline: draftDeadline || undefined,
    });
    setEditing(false);
  };

  const handleStatusSelect = (nextValue: string) => {
    const nextStatus = nextValue as ExecutionStatus;
    if (nextStatus === ExecutionStatus.Completed) {
      setConfirmCompleteOpen(true);
      return;
    }
    onSetStatus(task.id, nextStatus);
  };

  const handleConfirmComplete = () => {
    onSetStatus(task.id, ExecutionStatus.Completed, {confirmedCompleted: true});
    setConfirmCompleteOpen(false);
  };

  const handleConfirmDelete = () => {
    const id = task.id;
    setConfirmDeleteOpen(false);
    onDeleteTask(id);
    onNavigate('/tasks');
  };

  const handleAddStep = () => {
    if (!newStepTitle.trim()) return;
    onAddStep(task.id, newStepTitle, newStepPriority, 10);
    setNewStepTitle('');
  };

  const handleGenerateDeliverable = async (type: DeliverableType) => {
    setGeneratingType(type);
    setDeliverableError(null);
    try {
      const created = await onCreateDeliverable(task.id, type);
      if (created) {
        onNavigate(`/deliverables/${created.id}`);
      }
    } catch (error) {
      setDeliverableError(
        error instanceof Error ? error.message : 'Could not create this draft. Please try again.'
      );
    } finally {
      setGeneratingType(null);
    }
  };

  const suggestedDeliverableType: DeliverableType =
    task.analysis?.suggestedDeliverableType ??
    (task.category === 'Academics' ? 'study-plan' : 'internship-email');

  return (
    <PageContainer className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Breadcrumb
          items={[
            {label: 'Home', to: '/'},
            {label: 'My Tasks', to: '/tasks'},
            {label: task.title},
          ]}
          onNavigate={onNavigate}
        />

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => onNavigate(`/rescue/${task.id}`)}
            leftIcon={<Zap className="h-3.5 w-3.5 text-violet-600" aria-hidden="true" />}
          >
            Rescue Mode
          </Button>
          {task.status !== ExecutionStatus.Completed && (
            <Button
              variant="primary"
              size="sm"
              onClick={() => setConfirmCompleteOpen(true)}
              leftIcon={<CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />}
            >
              Confirm complete
            </Button>
          )}
        </div>
      </div>

      <Card padding="lg" className="space-y-6">
        {editing ? (
          <div className="space-y-4">
            <Input
              label="Task title"
              value={draftTitle}
              onChange={(event) => setDraftTitle(event.target.value)}
            />
            <Textarea
              label="Description"
              rows={3}
              value={draftDescription}
              onChange={(event) => setDraftDescription(event.target.value)}
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <Select
                label="Category"
                options={CATEGORY_OPTIONS}
                value={draftCategory}
                onChange={(event) =>
                  setDraftCategory(event.target.value as TaskCategory)
                }
              />
              <Input
                label="Deadline (optional)"
                type="date"
                value={draftDeadline}
                onChange={(event) => setDraftDeadline(event.target.value)}
              />
            </div>
            <div className="flex items-center gap-2.5 pt-2">
              <Button variant="primary" size="sm" onClick={handleSaveEdit}>
                Save changes
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setDraftTitle(task.title);
                  setDraftDescription(task.description);
                  setDraftCategory(task.category);
                  setDraftDeadline(task.deadline ?? '');
                  setEditing(false);
                }}
              >
                Cancel
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
            <div className="max-w-3xl space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="violet">{task.category}</Badge>
                <StatusBadge status={task.status} />
                <PriorityBadge priority={task.priority} />
              </div>
              <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-navy-900 leading-tight">
                {task.title}
              </h1>
              <p className="text-sm sm:text-[15px] leading-relaxed text-ink-secondary">
                {task.description}
              </p>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-muted tabular-nums">
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                  {task.deadline ? `Due ${formatDate(task.deadline)}` : 'No deadline set'}
                </span>
                <span>Created {formatDate(task.createdAt)}</span>
                <span>{task.estimatedMinutes} min estimated</span>
              </div>
            </div>

            <div className="flex flex-col gap-2 w-full sm:w-auto shrink-0 lg:items-end">
              <div className="w-full sm:w-52">
                <Select
                  label="Status"
                  options={STATUS_OPTIONS}
                  value={task.status}
                  onChange={(event) => handleStatusSelect(event.target.value)}
                />
              </div>
              <div className="flex items-center gap-2 pt-1">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setDraftTitle(task.title);
                    setDraftDescription(task.description);
                    setDraftCategory(task.category);
                    setDraftDeadline(task.deadline ?? '');
                    setEditing(true);
                  }}
                  leftIcon={<Pencil className="h-3.5 w-3.5" aria-hidden="true" />}
                >
                  Edit task
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setConfirmDeleteOpen(true)}
                  className="text-danger-ink hover:bg-danger-bg hover:text-danger-ink"
                  leftIcon={<Trash2 className="h-3.5 w-3.5" aria-hidden="true" />}
                >
                  Delete
                </Button>
              </div>
            </div>
          </div>
        )}

        <div className="space-y-2 border-t border-border-subtle pt-5">
          <div className="flex items-center justify-between gap-4 text-xs">
            <span className="font-medium text-navy-900">
              Action progress ({completedSteps}/{task.steps.length} actions completed)
            </span>
            <span className="font-mono font-medium text-violet-700 tabular-nums">
              {task.progress}%
            </span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-surface-subtle">
            <div
              className="h-full rounded-full bg-violet-600 transition-[width] duration-200"
              style={{width: `${task.progress}%`}}
            />
          </div>
          {allStepsDone && task.status !== ExecutionStatus.Completed && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-success-border bg-success-bg px-4 py-3 text-xs text-success-ink">
              <span>
                Every action step is checked off. Confirm when all required
                external work is finished to mark this task completed.
              </span>
              <Button
                variant="primary"
                size="sm"
                onClick={() => setConfirmCompleteOpen(true)}
              >
                Confirm completed
              </Button>
            </div>
          )}
        </div>
      </Card>

      {task.internshipCvAnalysis && (
        <Card padding="md" className="space-y-3">
          <div>
            <h2 className="font-display text-base font-semibold text-navy-900">
              Internship application workflow
            </h2>
            <p className="mt-1 text-xs text-ink-muted">
              Follow the saved comparison into your checklist and editable email draft, then use Rescue Mode for one focused next step.
            </p>
          </div>
          <ol className="grid gap-2 text-xs sm:grid-cols-2 lg:grid-cols-4">
            <li><a className="block rounded-lg border border-border-subtle bg-canvas px-3 py-2.5 font-medium text-violet-700 hover:bg-violet-50" href="#internship-comparison">1. Review CV/JD comparison</a></li>
            <li><a className="block rounded-lg border border-border-subtle bg-canvas px-3 py-2.5 font-medium text-violet-700 hover:bg-violet-50" href="#task-action-plan">2. Work through checklist</a></li>
            <li><a className="block rounded-lg border border-border-subtle bg-canvas px-3 py-2.5 font-medium text-violet-700 hover:bg-violet-50" href="#task-deliverables">3. Create email draft</a></li>
            <li className="rounded-lg border border-border-subtle bg-canvas px-3 py-2.5 text-ink-secondary">4. Start Rescue Mode from the button above</li>
          </ol>
        </Card>
      )}

      {task.prismAssessment && (
        <Card padding="md" className="space-y-1.5">
          <h2 className="text-sm font-semibold text-navy-900">Task decision assessment</h2>
          <p className="text-xs leading-relaxed text-ink-secondary">
            Urgency: {task.prismAssessment.urgency.level}. Blocker category: {task.prismAssessment.blocker.category.replaceAll('_', ' ')}.
          </p>
          <p className="text-[11px] text-ink-muted">
            {task.prismAssessment.urgency.source === 'prism' || task.prismAssessment.blocker.source === 'prism'
              ? `Prism confidence: urgency ${task.prismAssessment.urgency.confidence === null ? 'not accepted' : `${Math.round(task.prismAssessment.urgency.confidence * 100)}%`}; blocker ${task.prismAssessment.blocker.confidence === null ? 'not accepted' : `${Math.round(task.prismAssessment.blocker.confidence * 100)}%`}.`
              : 'Using the existing deterministic task assessment.'}
          </p>
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
        <div className="space-y-6 lg:col-span-7">
          <Card padding="lg" className="space-y-3">
            <div className="flex items-center gap-2 text-xs font-medium text-violet-700">
              <Compass className="h-4 w-4" aria-hidden="true" />
              <span>Recommended next action</span>
            </div>
            <p className="font-display text-lg font-semibold text-navy-900 leading-snug">
              {task.nextStep}
            </p>
            <ListenButton text={task.nextStep} label="Listen to next action" />
            <TranslatePanel text={task.nextStep} label="Translate next action" />
            {task.analysis && (
              <p className="text-xs text-ink-muted">
                Objective: {task.analysis.objective}
              </p>
            )}
          </Card>

          <Card id="task-action-plan" padding="none" className="overflow-hidden scroll-mt-6">
            <div className="flex items-center justify-between gap-4 border-b border-border-subtle px-6 py-4">
              <div>
                <h2 className="font-display text-base font-semibold text-navy-900">
                  Prioritised action plan
                </h2>
                <p className="text-xs text-ink-muted">
                  Check off individual steps as you make progress.
                </p>
              </div>
              <span className="font-mono text-xs text-ink-muted tabular-nums">
                {completedSteps}/{task.steps.length}
              </span>
            </div>

            {task.steps.length === 0 ? (
              <div className="px-6 py-8 text-sm text-ink-secondary">
                No action steps yet. Add your first step below.
              </div>
            ) : (
              <ul className="divide-y divide-border-subtle">
                {task.steps.map((step) => (
                  <li
                    key={step.id}
                    className="flex items-start justify-between gap-4 px-6 py-3.5 transition-colors hover:bg-canvas"
                  >
                    <button
                      type="button"
                      onClick={() => onToggleStep(task.id, step.id)}
                      aria-pressed={step.completed}
                      className="flex min-w-0 flex-1 items-start gap-3 text-left cursor-pointer"
                    >
                      <span
                        className={cn(
                          'mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors',
                          step.completed
                            ? 'border-violet-600 bg-violet-600 text-white'
                            : 'border-border-strong bg-surface text-transparent hover:border-violet-600'
                        )}
                      >
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      </span>
                      <div className="min-w-0 space-y-1">
                        <p
                          className={cn(
                            'text-sm leading-snug',
                            step.completed
                              ? 'text-ink-muted line-through'
                              : 'font-medium text-navy-900'
                          )}
                        >
                          {step.title}
                        </p>
                        <p className="text-xs text-ink-muted tabular-nums">
                          {step.estimatedMinutes} min
                        </p>
                        {step.notes && (
                          <p className="text-xs leading-relaxed text-ink-secondary">
                            {step.notes}
                          </p>
                        )}
                      </div>
                    </button>

                    <PriorityBadge priority={step.priority} compact />
                  </li>
                ))}
              </ul>
            )}
            {task.steps.length > 0 && <div className="px-6 pb-4"><TranslatePanel text={task.steps.map((step, index) => `${index + 1}. ${step.title}`).join('\n')} label="Translate checklist items" /></div>}

            <div className="border-t border-border-subtle bg-canvas px-6 py-4">
              <div className="flex flex-col gap-2.5 sm:flex-row sm:items-end">
                <Input
                  label="Add an action"
                  placeholder="Next concrete step..."
                  value={newStepTitle}
                  onChange={(event) => setNewStepTitle(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      event.preventDefault();
                      handleAddStep();
                    }
                  }}
                  wrapperClassName="flex-1"
                />
                <Select
                  label="Priority"
                  options={[
                    {label: 'High', value: 'high'},
                    {label: 'Medium', value: 'medium'},
                    {label: 'Low', value: 'low'},
                  ]}
                  value={newStepPriority}
                  onChange={(event) =>
                    setNewStepPriority(event.target.value as TaskPriority)
                  }
                  wrapperClassName="sm:w-32"
                />
                <Button
                  variant="secondary"
                  size="md"
                  onClick={handleAddStep}
                  disabled={!newStepTitle.trim()}
                  leftIcon={<Plus className="h-4 w-4" aria-hidden="true" />}
                >
                  Add
                </Button>
              </div>
            </div>
          </Card>

          <Card id="task-deliverables" padding="lg" className="space-y-4 scroll-mt-6">
            <CardHeader>
              <CardTitle>Related deliverables</CardTitle>
              <CardDescription>
                Generate an editable draft linked to this task. Drafts stay
                local until you send or submit them externally.
              </CardDescription>
            </CardHeader>

            {relatedDeliverables.length > 0 && (
              <ul className="divide-y divide-border-subtle border-y border-border-subtle">
                {relatedDeliverables.map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => onNavigate(`/deliverables/${item.id}`)}
                      className="group flex w-full items-center justify-between gap-3 py-3 text-left transition-colors hover:bg-canvas px-2 -mx-2 rounded-lg cursor-pointer"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <p className="truncate text-sm font-medium text-navy-900 group-hover:text-violet-700">
                          {item.title}
                        </p>
                        <p className="text-xs text-ink-muted">
                          {DELIVERABLE_TYPE_LABELS[item.type]} ·{' '}
                          {item.externallyCompleted
                            ? 'Marked sent/submitted externally'
                            : 'Draft (not sent)'}
                        </p>
                      </div>
                      <ArrowRight
                        className="h-4 w-4 shrink-0 text-ink-muted group-hover:translate-x-0.5 group-hover:text-navy-900"
                        aria-hidden="true"
                      />
                    </button>
                  </li>
                ))}
              </ul>
            )}

            {deliverableError && (
              <p role="alert" className="rounded-lg border border-danger-border bg-danger-bg px-3 py-2 text-xs text-danger-ink">
                {deliverableError}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <Button
                variant="accent"
                size="sm"
                loading={generatingType === suggestedDeliverableType}
                onClick={() => handleGenerateDeliverable(suggestedDeliverableType)}
                leftIcon={<FileText className="h-3.5 w-3.5" aria-hidden="true" />}
              >
                Create {DELIVERABLE_TYPE_LABELS[suggestedDeliverableType].toLowerCase()}
              </Button>
              {(['internship-email', 'study-plan', 'report-outline'] as const)
                .filter((type) => type !== suggestedDeliverableType)
                .map((type) => (
                  <Button
                    key={type}
                    variant="secondary"
                    size="sm"
                    loading={generatingType === type}
                    onClick={() => handleGenerateDeliverable(type)}
                  >
                    {type === 'internship-email'
                      ? 'Email draft'
                      : type === 'study-plan'
                        ? 'Study plan'
                        : 'Report outline'}
                  </Button>
                ))}
            </div>
          </Card>
        </div>

        <div className="space-y-6 lg:col-span-5">
          {task.analysis ? (
            <>
              <Card padding="lg" className="space-y-4">
                <CardHeader>
                  <CardTitle>Objective & priority</CardTitle>
                </CardHeader>
                <p className="text-sm leading-relaxed text-ink-secondary">
                  {task.analysis.objective}
                </p>
                <div className="border-t border-border-subtle pt-4 space-y-2 text-xs text-ink-secondary">
                  <p>
                    <span className="font-medium text-navy-900">Deadline note: </span>
                    {task.analysis.deadlineNote}
                  </p>
                  <p>
                    <span className="font-medium text-navy-900">Priority rationale: </span>
                    {task.analysis.priorityRationale}
                  </p>
                  <p className="text-[11px] text-ink-muted pt-1">
                    {task.analysis.providerLabel}
                  </p>
                </div>
              </Card>

              <Card padding="lg" className="space-y-4">
                <h2 className="font-display text-base font-semibold text-navy-900">
                  Key requirements
                </h2>
                <ul className="space-y-2 text-sm text-ink-secondary list-disc pl-5">
                  {task.analysis.keyRequirements.map((req) => (
                    <li key={req} className="leading-relaxed">
                      {req}
                    </li>
                  ))}
                </ul>
              </Card>

              <Card padding="lg" className="space-y-4">
                <h2 className="font-display text-base font-semibold text-navy-900">
                  Missing information
                </h2>
                <ul className="space-y-2 text-sm text-ink-secondary list-disc pl-5">
                  {task.analysis.missingInformation.map((item) => (
                    <li key={item} className="leading-relaxed">
                      {item}
                    </li>
                  ))}
                </ul>
              </Card>

              <Card padding="lg" className="space-y-4">
                <div className="flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 text-warning-ink" aria-hidden="true" />
                  <h2 className="font-display text-base font-semibold text-navy-900">
                    Identified blockers
                  </h2>
                </div>
                <ul className="space-y-2 text-sm text-ink-secondary list-disc pl-5">
                  {task.analysis.potentialBlockers.map((blocker) => (
                    <li key={blocker} className="leading-relaxed">
                      {blocker}
                    </li>
                  ))}
                </ul>
              </Card>
            </>
          ) : (
            <Card padding="lg" className="space-y-3">
              <h2 className="font-display text-base font-semibold text-navy-900">
                Task intelligence
              </h2>
              <p className="text-sm text-ink-secondary">
                This sample task uses compact starter steps. Create a new task
                from the dashboard or launch Rescue Mode to generate a full
                structured breakdown.
              </p>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => onNavigate(`/rescue/${task.id}`)}
                leftIcon={<Zap className="h-3.5 w-3.5 text-violet-600" aria-hidden="true" />}
              >
                Analyze blocker in Rescue Mode
              </Button>
            </Card>
          )}

          <Card padding="lg" className="space-y-4">
            <h2 className="font-display text-base font-semibold text-navy-900">
              Attached documents
            </h2>
            {task.attachments.length === 0 ? (
              <p className="text-xs text-ink-muted">
                No documents attached to this task.
              </p>
            ) : (
              <div className="space-y-2.5">
                <ul className="space-y-2">
                  {task.attachments.map((file) => (
                    <li
                      key={file.id}
                      className="flex items-center gap-2.5 rounded-xl border border-border-subtle bg-canvas px-3.5 py-2.5 text-xs"
                    >
                      {file.mimeType === 'application/pdf' ? (
                        <FileText className="h-4 w-4 shrink-0 text-violet-600" aria-hidden="true" />
                      ) : (
                        <ImageIcon className="h-4 w-4 shrink-0 text-navy-700" aria-hidden="true" />
                      )}
                      <div className="min-w-0">
                        <p className="truncate font-medium text-navy-900">
                          {file.name}
                        </p>
                        <p className="text-[11px] text-ink-muted tabular-nums">
                          {file.sizeLabel} ·{' '}
                          {file.extractedText ? 'Text extracted' : 'Metadata only'}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
                <p className="text-[11px] text-ink-muted">
                  Document roles are saved with this task.
                </p>
              </div>
            )}
          </Card>

          {task.internshipCvAnalysis && (
            <Card id="internship-comparison" padding="lg" className="space-y-4 scroll-mt-6">
              <div>
                <h2 className="font-display text-base font-semibold text-navy-900">
                  Internship CV comparison
                </h2>
                <p className="mt-1 text-xs text-ink-muted">
                  Matches include exact CV text. Suggestions are conditional; only add details that are accurate.
                </p>
              </div>

              <div className="space-y-4 text-sm text-ink-secondary">
                <section>
                  <h3 className="text-xs font-semibold text-navy-900">Required qualifications</h3>
                  {task.internshipCvAnalysis.requiredQualifications.length ? (
                    <ul className="mt-1 list-disc space-y-1 pl-5">
                      {task.internshipCvAnalysis.requiredQualifications.map((item, index) => (
                        <li key={`${item.qualification}-${index}`}>
                          {item.qualification} <span className="text-ink-muted">“{item.jobDescriptionEvidence}”</span>
                        </li>
                      ))}
                    </ul>
                  ) : <p className="mt-1 text-xs text-ink-muted">No requirements returned.</p>}
                </section>

                <section>
                  <h3 className="text-xs font-semibold text-navy-900">Matched in CV</h3>
                  {task.internshipCvAnalysis.matchedQualifications.length ? (
                    <ul className="mt-1 list-disc space-y-1 pl-5">
                      {task.internshipCvAnalysis.matchedQualifications.map((item, index) => (
                        <li key={`${item.qualification}-${index}`}>
                          {item.qualification} <span className="text-ink-muted">“{item.cvEvidence}”</span>
                        </li>
                      ))}
                    </ul>
                  ) : <p className="mt-1 text-xs text-ink-muted">No matched qualifications.</p>}
                </section>

                <section>
                  <h3 className="text-xs font-semibold text-navy-900">Missing from the CV</h3>
                  {task.internshipCvAnalysis.missingQualifications.length ? (
                    <ul className="mt-1 list-disc space-y-1 pl-5">
                      {task.internshipCvAnalysis.missingQualifications.map((item, index) => <li key={`${item}-${index}`}>{item}</li>)}
                    </ul>
                  ) : <p className="mt-1 text-xs text-ink-muted">No qualifications were classified as missing.</p>}
                </section>

                <section>
                  <h3 className="text-xs font-semibold text-navy-900">Unclear from the CV</h3>
                  {task.internshipCvAnalysis.unclearQualifications.length ? (
                    <ul className="mt-1 list-disc space-y-1 pl-5">
                      {task.internshipCvAnalysis.unclearQualifications.map((item, index) => (
                        <li key={`${item.qualification}-${index}`}>{item.qualification}: {item.reason}</li>
                      ))}
                    </ul>
                  ) : <p className="mt-1 text-xs text-ink-muted">No qualifications were classified as unclear.</p>}
                </section>

                <section>
                  <h3 className="text-xs font-semibold text-navy-900">CV improvement suggestions</h3>
                  {task.internshipCvAnalysis.cvImprovementSuggestions.length ? (
                    <ul className="mt-1 list-disc space-y-1 pl-5">
                      {task.internshipCvAnalysis.cvImprovementSuggestions.map((item, index) => (
                        <li key={`${item.qualification}-${index}`}>{item.suggestion}</li>
                      ))}
                    </ul>
                  ) : <p className="mt-1 text-xs text-ink-muted">No suggestions returned.</p>}
                </section>
              </div>

              <p className="text-[11px] text-ink-muted">{task.internshipCvAnalysis.providerLabel}</p>
            </Card>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={confirmCompleteOpen}
        title="Confirm task completion"
        description={`Are you sure all required work for "${task.title}" is finished? UNSTUCK never sends emails or submits documents automatically.`}
        confirmLabel="Yes, mark completed"
        confirmVariant="primary"
        onConfirm={handleConfirmComplete}
        onCancel={() => setConfirmCompleteOpen(false)}
      />

      <ConfirmDialog
        open={confirmDeleteOpen}
        title="Delete this task?"
        description={`Deleting "${task.title}" removes its action plan and any linked drafts saved in this browser.`}
        confirmLabel="Delete task"
        confirmVariant="danger"
        onConfirm={handleConfirmDelete}
        onCancel={() => setConfirmDeleteOpen(false)}
      />
    </PageContainer>
  );
}

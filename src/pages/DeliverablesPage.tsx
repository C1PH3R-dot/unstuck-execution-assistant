import {useEffect, useState} from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Plus,
  Save,
} from 'lucide-react';
import {
  Badge,
  Breadcrumb,
  Button,
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  PageContainer,
  PageHeader,
  Select,
  Textarea,
  DeliverableLanguageTools,
} from '../components';
import {DELIVERABLE_TYPE_LABELS} from '../types';
import type {Deliverable, DeliverableType, Responsibility} from '../types';
import {formatDate} from '../utils';

export interface DeliverablesPageProps {
  tasks: readonly Responsibility[];
  deliverables: readonly Deliverable[];
  selectedDeliverableId?: string;
  onCreateDeliverable: (
    taskId: string,
    type: DeliverableType
  ) => Promise<Deliverable | null>;
  onUpdateDeliverable: (
    deliverableId: string,
    patch: {title?: string; content?: string; externallyCompleted?: boolean}
  ) => void;
  onNavigate: (to: string) => void;
}

const DELIVERABLE_TYPE_OPTIONS: readonly {label: string; value: DeliverableType}[] = [
  {
    value: 'internship-email',
    label: DELIVERABLE_TYPE_LABELS['internship-email'],
  },
  {
    value: 'study-plan',
    label: DELIVERABLE_TYPE_LABELS['study-plan'],
  },
  {
    value: 'report-outline',
    label: DELIVERABLE_TYPE_LABELS['report-outline'],
  },
];

function downloadAsTextFile(title: string, content: string): void {
  const safeName = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  const blob = new Blob([content], {type: 'text/plain;charset=utf-8'});
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${safeName || 'unstuck-deliverable'}.txt`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function DeliverablesPage({
  tasks,
  deliverables,
  selectedDeliverableId,
  onCreateDeliverable,
  onUpdateDeliverable,
  onNavigate,
}: DeliverablesPageProps) {
  const [selectedTaskId, setSelectedTaskId] = useState<string>(tasks[0]?.id ?? '');
  const [selectedType, setSelectedType] =
    useState<DeliverableType>('internship-email');
  const [isGenerating, setIsGenerating] = useState(false);

  const activeDeliverable = selectedDeliverableId
    ? deliverables.find((item) => item.id === selectedDeliverableId)
    : undefined;

  const [draftTitle, setDraftTitle] = useState('');
  const [draftContent, setDraftContent] = useState('');
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [copiedNotice, setCopiedNotice] = useState(false);

  useEffect(() => {
    if (!selectedTaskId && tasks.length > 0) {
      setSelectedTaskId(tasks[0].id);
    }
  }, [tasks, selectedTaskId]);

  useEffect(() => {
    if (!activeDeliverable) return;
    setDraftTitle(activeDeliverable.title);
    setDraftContent(activeDeliverable.content);
    setHasUnsavedChanges(false);
    setSavedNotice(false);
    setCopiedNotice(false);
  }, [activeDeliverable?.id, activeDeliverable?.title, activeDeliverable?.content]);

  const handleGenerate = async () => {
    if (!selectedTaskId || isGenerating) return;
    setIsGenerating(true);
    try {
      const created = await onCreateDeliverable(selectedTaskId, selectedType);
      if (created) {
        onNavigate(`/deliverables/${created.id}`);
      }
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSave = () => {
    if (!activeDeliverable || !hasUnsavedChanges) return;
    onUpdateDeliverable(activeDeliverable.id, {
      title: draftTitle.trim() || activeDeliverable.title,
      content: draftContent,
    });
    setHasUnsavedChanges(false);
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2000);
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(draftContent);
      setCopiedNotice(true);
      window.setTimeout(() => setCopiedNotice(false), 2000);
    } catch {
      // Fallback for restricted clipboard contexts.
      const area = document.createElement('textarea');
      area.value = draftContent;
      document.body.appendChild(area);
      area.select();
      document.execCommand('copy');
      document.body.removeChild(area);
      setCopiedNotice(true);
      window.setTimeout(() => setCopiedNotice(false), 2000);
    }
  };

  if (selectedDeliverableId && !activeDeliverable) {
    return (
      <PageContainer width="narrow" className="space-y-6">
        <Card padding="lg" className="space-y-4">
          <h1 className="font-display text-2xl font-semibold text-navy-900">
            Deliverable not found
          </h1>
          <p className="text-sm text-ink-secondary">
            This draft may have been removed with its originating task.
          </p>
          <Button
            variant="primary"
            onClick={() => onNavigate('/deliverables')}
            leftIcon={<ArrowLeft className="h-4 w-4" aria-hidden="true" />}
          >
            Back to Deliverables
          </Button>
        </Card>
      </PageContainer>
    );
  }

  if (activeDeliverable) {
    return (
      <PageContainer className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <Breadcrumb
            items={[
              {label: 'Deliverables', to: '/deliverables'},
              {label: activeDeliverable.title},
            ]}
            onNavigate={onNavigate}
          />
          <Button
            variant="secondary"
            size="sm"
            onClick={() => onNavigate('/deliverables')}
            leftIcon={<ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />}
          >
            All deliverables
          </Button>
        </div>

        <Card padding="lg" className="space-y-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="violet">
                  {DELIVERABLE_TYPE_LABELS[activeDeliverable.type]}
                </Badge>
                <Badge
                  tone={activeDeliverable.externallyCompleted ? 'success' : 'neutral'}
                >
                  {activeDeliverable.externallyCompleted
                    ? 'Sent / submitted externally (confirmed by you)'
                    : 'AI-generated draft — not sent or submitted'}
                </Badge>
                {!activeDeliverable.responsibilityId && (
                  <Badge tone="neutral">Standalone</Badge>
                )}
              </div>
              <p className="text-xs text-ink-muted">
                {activeDeliverable.responsibilityId ? (
                  <>
                    Linked task:{' '}
                    <button
                      type="button"
                      onClick={() =>
                        onNavigate(`/workspace/${activeDeliverable.responsibilityId}`)
                      }
                      className="inline-flex items-center gap-1 font-medium text-navy-900 underline-offset-2 hover:underline cursor-pointer"
                    >
                      <span>{activeDeliverable.taskTitle ?? 'Open task'}</span>
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </>
                ) : (
                  <span>Standalone Rescue draft (not linked to a task)</span>
                )}
                <span aria-hidden="true"> · </span>
                <span>Updated {formatDate(activeDeliverable.updatedAt)}</span>
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <Button
                variant="secondary"
                size="sm"
                onClick={handleCopy}
                leftIcon={
                  copiedNotice ? (
                    <Check className="h-3.5 w-3.5 text-success-ink" aria-hidden="true" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  )
                }
              >
                {copiedNotice ? 'Copied' : 'Copy text'}
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => downloadAsTextFile(draftTitle, draftContent)}
                leftIcon={<Download className="h-3.5 w-3.5" aria-hidden="true" />}
              >
                Download .txt
              </Button>
              <Button
                variant="primary"
                size="sm"
                disabled={!hasUnsavedChanges}
                onClick={handleSave}
                leftIcon={<Save className="h-3.5 w-3.5" aria-hidden="true" />}
              >
                {savedNotice ? 'Saved' : 'Save changes'}
              </Button>
            </div>
          </div>

          <Input
            label="Deliverable title"
            value={draftTitle}
            onChange={(event) => {
              setDraftTitle(event.target.value);
              setHasUnsavedChanges(true);
            }}
          />

          <Textarea
            label="Editable content"
            rows={15}
            value={draftContent}
            onChange={(event) => {
              setDraftContent(event.target.value);
              setHasUnsavedChanges(true);
            }}
            className="font-mono text-xs leading-relaxed"
            helperText={
              hasUnsavedChanges
                ? 'You have unsaved edits. Click "Save changes" to persist them in your browser.'
                : activeDeliverable.providerLabel
            }
          />

          <DeliverableLanguageTools text={draftContent} />

          <div className="flex flex-col gap-3 border-t border-border-subtle pt-5 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-ink-secondary">
              UNSTUCK prepares drafts only—emails are not sent and reports are
              not submitted automatically. Confirm below once you have completed
              that step outside the app.
            </p>
            <Button
              variant={activeDeliverable.externallyCompleted ? 'secondary' : 'accent'}
              size="sm"
              onClick={() =>
                onUpdateDeliverable(activeDeliverable.id, {
                  externallyCompleted: !activeDeliverable.externallyCompleted,
                })
              }
              leftIcon={<CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />}
            >
              {activeDeliverable.externallyCompleted
                ? 'Revert to draft status'
                : 'I sent / submitted this'}
            </Button>
          </div>
        </Card>
      </PageContainer>
    );
  }

  return (
    <PageContainer className="space-y-8">
      <PageHeader
        title="Deliverables"
        description="Draft, edit, copy, and download practical outputs tied directly to your tasks. Every generated item stays clearly labeled as a local draft until you send or submit it externally."
      />

      <Card padding="lg" className="space-y-5">
        <CardHeader>
          <CardTitle>Generate a new deliverable draft</CardTitle>
          <CardDescription>
            Choose an originating task and deliverable format. Content is
            generated with Sarvam 105B.
          </CardDescription>
        </CardHeader>

        {tasks.length === 0 ? (
          <p className="text-sm text-ink-secondary">
            Create a task first from the dashboard to generate a deliverable.
          </p>
        ) : (
          <div className="grid gap-4 md:grid-cols-12 md:items-end">
            <div className="md:col-span-5">
              <Select
                label="Originating task"
                value={selectedTaskId}
                onChange={(event) => setSelectedTaskId(event.target.value)}
                options={tasks.map((task) => ({
                  label: `${task.title} (${task.category})`,
                  value: task.id,
                }))}
              />
            </div>

            <div className="md:col-span-4">
              <Select
                label="Deliverable type"
                value={selectedType}
                onChange={(event) =>
                  setSelectedType(event.target.value as DeliverableType)
                }
                options={DELIVERABLE_TYPE_OPTIONS}
              />
            </div>

            <div className="md:col-span-3">
              <Button
                variant="accent"
                className="w-full"
                loading={isGenerating}
                onClick={handleGenerate}
                leftIcon={<Plus className="h-4 w-4" aria-hidden="true" />}
              >
                {isGenerating ? 'Generating…' : 'Create draft'}
              </Button>
            </div>
          </div>
        )}
      </Card>

      <Card padding="none" className="overflow-hidden">
        <div className="flex items-center justify-between gap-4 border-b border-border-subtle px-6 py-4">
          <h2 className="font-display text-base font-semibold text-navy-900">
            Saved drafts & checklists
          </h2>
          <span className="font-mono text-xs text-ink-muted tabular-nums">
            {deliverables.length}
          </span>
        </div>

        {deliverables.length === 0 ? (
          <div className="px-6 py-12 text-center space-y-2">
            <p className="text-sm font-medium text-navy-900">
              No deliverables yet
            </p>
            <p className="text-xs text-ink-secondary">
              Use the generator above to create an email draft, study plan, or
              report outline.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-border-subtle">
            {deliverables.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => onNavigate(`/deliverables/${item.id}`)}
                  className="group flex w-full flex-col gap-3 px-6 py-4 text-left transition-colors hover:bg-canvas sm:flex-row sm:items-center sm:justify-between cursor-pointer"
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <FileText
                      className="mt-0.5 h-4 w-4 shrink-0 text-violet-600"
                      aria-hidden="true"
                    />
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium text-sm text-navy-900 group-hover:text-violet-700 transition-colors">
                          {item.title}
                        </span>
                        <Badge
                          tone={item.externallyCompleted ? 'success' : 'neutral'}
                          size="sm"
                        >
                          {item.externallyCompleted
                            ? 'Sent / submitted'
                            : 'Draft only'}
                        </Badge>
                        {!item.responsibilityId && (
                          <Badge tone="neutral" size="sm">
                            Standalone
                          </Badge>
                        )}
                      </div>
                      <p className="text-xs text-ink-muted">
                        {DELIVERABLE_TYPE_LABELS[item.type]} ·{' '}
                        {item.responsibilityId ? (
                          <>
                            From{' '}
                            <span className="text-ink-secondary">
                              {item.taskTitle ?? 'linked task'}
                            </span>
                          </>
                        ) : (
                          <span className="text-ink-secondary">
                            Standalone Rescue draft
                          </span>
                        )}{' '}
                        · Updated {formatDate(item.updatedAt)}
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
    </PageContainer>
  );
}

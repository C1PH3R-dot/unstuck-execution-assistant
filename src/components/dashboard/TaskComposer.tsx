import {useRef, useState} from 'react';
import type {ChangeEvent, FormEvent} from 'react';
import {
  AlertCircle,
  ArrowRight,
  Calendar,
  FileText,
  Image as ImageIcon,
  Mic,
  Paperclip,
  X,
} from 'lucide-react';
import {TASK_CATEGORIES} from '../../data';
import {
  getDocumentProcessingProvider,
  analyzeInternshipCv,
  uploadDocument,
  validateDocumentFile,
} from '../../services';
import type {
  CreateTaskInput,
  DocumentRole,
  InternshipCvAnalysis,
  TaskAttachment,
  TaskCategory,
} from '../../types';
import {cn} from '../../utils';
import {Badge, Button, Card} from '../ui';

export interface TaskComposerProps {
  onSubmitTask: (input: CreateTaskInput) => Promise<void>;
  isSubmitting: boolean;
}

interface PendingUpload {
  id: string;
  name: string;
  progress: number;
}

export function TaskComposer({onSubmitTask, isSubmitting}: TaskComposerProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [rawInput, setRawInput] = useState('');
  const [category, setCategory] = useState<TaskCategory>('Career');
  const [deadline, setDeadline] = useState('');
  const [attachments, setAttachments] = useState<TaskAttachment[]>([]);
  const [cvAnalysis, setCvAnalysis] = useState<InternshipCvAnalysis | null>(null);
  const [cvAnalysisError, setCvAnalysisError] = useState<string | null>(null);
  const [isAnalyzingCv, setIsAnalyzingCv] = useState(false);
  const [pendingUploads, setPendingUploads] = useState<PendingUpload[]>([]);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [voiceNoteVisible, setVoiceNoteVisible] = useState(false);

  const docProvider = getDocumentProcessingProvider();
  const hasDraft =
    rawInput.trim().length > 0 || deadline.length > 0 || attachments.length > 0;
  const isUploading = pendingUploads.length > 0;
  const hasCvAndJobDescription =
    attachments.some(
      (item) => item.documentRole === 'cv' && item.extractedText?.trim()
    ) &&
    attachments.some(
      (item) =>
        item.documentRole === 'job_description' && item.extractedText?.trim()
    );

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const fileList = event.target.files;
    if (!fileList || fileList.length === 0) return;

    setUploadError(null);
    const files = Array.from(fileList);
    // Reset input value so re-selecting the same file after removal works.
    event.target.value = '';

    for (const file of files) {
      const check = validateDocumentFile(file);
      if (!check.valid) {
        setUploadError(check.error ?? 'Unsupported file selected.');
        continue;
      }

      const tempId = `up-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
      setPendingUploads((prev) => [
        ...prev,
        {id: tempId, name: file.name, progress: 10},
      ]);

      try {
        const attachment = await uploadDocument(file, (percent) => {
          setPendingUploads((prev) =>
            prev.map((item) =>
              item.id === tempId ? {...item, progress: percent} : item
            )
          );
        });
        setCvAnalysisError(null);
        setCvAnalysis(null);
        setAttachments((prev) => [...prev, attachment]);
      } catch (error) {
        setUploadError(
          error instanceof Error
            ? error.message
            : `Could not attach "${file.name}".`
        );
      } finally {
        setPendingUploads((prev) => prev.filter((item) => item.id !== tempId));
      }
    }
  };

  const removeAttachment = (attachmentId: string) => {
    setCvAnalysis(null);
    setCvAnalysisError(null);
    setAttachments((prev) => prev.filter((item) => item.id !== attachmentId));
  };

  const handleReset = () => {
    setRawInput('');
    setDeadline('');
    setAttachments([]);
    setCvAnalysis(null);
    setCvAnalysisError(null);
    setUploadError(null);
    setFormError(null);
    setVoiceNoteVisible(false);
  };

  const handleInternshipCvAnalysis = async () => {
    setIsAnalyzingCv(true);
    setCvAnalysis(null);
    setCvAnalysisError(null);
    try {
      setCvAnalysis(await analyzeInternshipCv(attachments));
    } catch (error) {
      setCvAnalysisError(
        error instanceof Error ? error.message : 'CV comparison failed.'
      );
    } finally {
      setIsAnalyzingCv(false);
    }
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const trimmed = rawInput.trim();
    if (!trimmed) {
      setFormError('Describe the task you want to break down first.');
      return;
    }
    if (isUploading) {
      setFormError('Please wait for your document attachment to finish.');
      return;
    }

    setFormError(null);
    setUploadError(null);
    await onSubmitTask({
      rawInput: trimmed,
      category,
      deadline: deadline || undefined,
      attachments,
    });
  };

  return (
    <Card padding="lg" className="space-y-5">
      <form onSubmit={handleSubmit} className="space-y-5" noValidate>
        <div className="space-y-2">
          <label htmlFor="unstuck-task-input" className="sr-only">
            What have you been putting off?
          </label>
          <textarea
            id="unstuck-task-input"
            rows={3}
            value={rawInput}
            disabled={isSubmitting}
            onChange={(event) => {
              setRawInput(event.target.value);
              if (formError) setFormError(null);
            }}
            placeholder="What have you been putting off?"
            className={cn(
              'w-full resize-none rounded-xl border bg-canvas px-4 py-3.5 text-[15px] leading-relaxed text-ink placeholder:text-ink-muted',
              'transition-[border-color,box-shadow,background-color] duration-150 ease-[var(--ease-restrained)]',
              'focus:bg-surface focus:outline-none focus:border-violet-600 focus:shadow-[var(--shadow-focus-violet)]',
              'disabled:opacity-60 disabled:cursor-not-allowed',
              formError ? 'border-danger-ink' : 'border-border-subtle hover:border-border-strong'
            )}
          />

          {formError && (
            <p
              role="alert"
              className="flex items-center gap-1.5 text-xs font-medium text-danger-ink"
            >
              <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{formError}</span>
            </p>
          )}
        </div>

        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1.5">
            <span className="block text-xs font-medium text-ink-muted">
              Category
            </span>
            <div
              role="radiogroup"
              aria-label="Task category"
              className="flex flex-wrap items-center gap-1.5"
            >
              {TASK_CATEGORIES.map((option) => {
                const selected = category === option;
                return (
                  <button
                    key={option}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    disabled={isSubmitting}
                    onClick={() => setCategory(option)}
                    className={cn(
                      'rounded-lg border px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors duration-150 cursor-pointer disabled:opacity-50',
                      selected
                        ? 'border-violet-200 bg-violet-50 text-violet-700'
                        : 'border-border-subtle bg-surface text-ink-secondary hover:bg-surface-subtle hover:text-navy-900'
                    )}
                  >
                    {option}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5 sm:w-48">
            <label
              htmlFor="unstuck-deadline-input"
              className="flex items-center gap-1.5 text-xs font-medium text-ink-muted"
            >
              <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Deadline (optional)</span>
            </label>
            <input
              id="unstuck-deadline-input"
              type="date"
              value={deadline}
              disabled={isSubmitting}
              onChange={(event) => setDeadline(event.target.value)}
              className="h-9 w-full rounded-lg border border-border-subtle bg-surface px-3 text-xs text-ink tabular-nums transition-colors hover:border-border-strong focus:border-violet-600 focus:outline-none focus:shadow-[var(--shadow-focus-violet)] disabled:opacity-50"
            />
          </div>
        </div>

        {(pendingUploads.length > 0 || attachments.length > 0 || uploadError) && (
          <div className="space-y-2.5 border-t border-border-subtle pt-4">
            {uploadError && (
              <div
                role="alert"
                className="flex items-start justify-between gap-3 rounded-xl border border-danger-border bg-danger-bg px-3.5 py-2.5 text-xs text-danger-ink"
              >
                <span className="flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{uploadError}</span>
                </span>
                <button
                  type="button"
                  onClick={() => setUploadError(null)}
                  aria-label="Dismiss upload error"
                  className="shrink-0 rounded p-0.5 hover:bg-white/60 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            )}

            {pendingUploads.map((item) => (
              <div
                key={item.id}
                className="rounded-xl border border-border-subtle bg-surface-subtle px-3.5 py-2.5 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="truncate font-medium text-navy-900">
                    Attaching {item.name}
                  </span>
                  <span className="font-mono text-ink-muted tabular-nums">
                    {item.progress}%
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-border-subtle">
                  <div
                    className="h-full rounded-full bg-violet-600 transition-[width] duration-150"
                    style={{width: `${item.progress}%`}}
                  />
                </div>
              </div>
            ))}

            {attachments.length > 0 && (
              <div className="space-y-2">
                <ul className="flex flex-col gap-2">
                  {attachments.map((file) => {
                    const isPdf = file.mimeType === 'application/pdf';
                    return (
                      <li
                        key={file.id}
                        className="flex items-center justify-between gap-3 rounded-xl border border-border-subtle bg-canvas px-3.5 py-2 text-xs"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          {isPdf ? (
                            <FileText
                              className="h-4 w-4 shrink-0 text-violet-600"
                              aria-hidden="true"
                            />
                          ) : (
                            <ImageIcon
                              className="h-4 w-4 shrink-0 text-navy-700"
                              aria-hidden="true"
                            />
                          )}
                          <div className="min-w-0">
                            <p className="truncate font-medium text-navy-900">
                              {file.name}
                            </p>
                            <p className="text-[11px] text-ink-muted tabular-nums">
                              {isPdf ? 'PDF' : file.mimeType === 'image/png' ? 'PNG' : 'JPG'} · {file.sizeLabel}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <select
                            aria-label={`Document role for ${file.name}`}
                            value={file.documentRole ?? 'general'}
                            onChange={(e) => {
                              const role = e.target.value as DocumentRole;
                              setCvAnalysis(null);
                              setCvAnalysisError(null);
                              setAttachments((prev) =>
                                prev.map((item) =>
                                  item.id === file.id
                                    ? {...item, documentRole: role}
                                    : item
                                )
                              );
                            }}
                            className="h-7 rounded-lg border border-border-subtle bg-surface px-2 text-[11px] font-medium text-ink-secondary focus:border-violet-600 focus:outline-none cursor-pointer"
                          >
                            <option value="general">General</option>
                            <option value="cv">CV / Resume</option>
                            <option value="job_description">Job Description</option>
                          </select>

                          <button
                            type="button"
                            onClick={() => removeAttachment(file.id)}
                            aria-label={`Remove ${file.name}`}
                            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-ink-muted transition-colors hover:bg-surface-subtle hover:text-navy-900 cursor-pointer"
                          >
                            <X className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
                <p className="text-[11px] text-ink-muted">
                  Extracted document text can be compared when a CV and job
                  description role are selected.
                </p>
              </div>
            )}
          </div>
        )}

        {(cvAnalysis || cvAnalysisError) && (
          <section
            aria-label="Internship CV comparison"
            className="space-y-3 border-t border-border-subtle pt-4"
          >
            {cvAnalysisError && (
              <p role="alert" className="text-xs font-medium text-danger-ink">
                {cvAnalysisError}
              </p>
            )}
            {cvAnalysis && (
              <>
                <h3 className="text-sm font-semibold text-navy-900">
                  CV comparison
                </h3>
                <p className="text-[11px] text-ink-muted">
                  Matches include exact CV text. Suggestions are conditional;
                  only add details that are accurate.
                </p>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <h4 className="text-xs font-semibold text-ink-secondary">
                      Required qualifications
                    </h4>
                    <ul className="mt-1 list-disc space-y-1 pl-4 text-xs text-ink-secondary">
                      {cvAnalysis.requiredQualifications.map((item) => (
                        <li key={item.qualification}>{item.qualification}</li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <h4 className="text-xs font-semibold text-ink-secondary">
                      Matched in CV
                    </h4>
                    <ul className="mt-1 list-disc space-y-1 pl-4 text-xs text-ink-secondary">
                      {cvAnalysis.matchedQualifications.map((item) => (
                        <li key={item.qualification}>
                          {item.qualification}{' '}
                          <span className="text-ink-muted">“{item.cvEvidence}”</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <h4 className="text-xs font-semibold text-ink-secondary">
                      Missing from the CV
                    </h4>
                    <p className="mt-1 text-[11px] text-ink-muted">
                      No supporting evidence was found in the provided CV text.
                    </p>
                    <ul className="mt-1 list-disc space-y-1 pl-4 text-xs text-ink-secondary">
                      {cvAnalysis.missingQualifications.map((item) => <li key={item}>{item}</li>)}
                    </ul>
                  </div>
                  <div>
                    <h4 className="text-xs font-semibold text-ink-secondary">
                      Unclear from the CV
                    </h4>
                    <p className="mt-1 text-[11px] text-ink-muted">
                      The extracted CV text is too sparse or ambiguous to assess these.
                    </p>
                    <ul className="mt-1 list-disc space-y-1 pl-4 text-xs text-ink-secondary">
                      {cvAnalysis.unclearQualifications.map((item) => (
                        <li key={item.qualification}>{item.qualification}: {item.reason}</li>
                      ))}
                    </ul>
                  </div>
                </div>
                <div>
                  <h4 className="text-xs font-semibold text-ink-secondary">
                    CV improvement suggestions
                  </h4>
                  <ul className="mt-1 list-disc space-y-1 pl-4 text-xs text-ink-secondary">
                    {cvAnalysis.cvImprovementSuggestions.map((item, index) => (
                    <li key={`${item.qualification}-${index}`}>
                      {item.suggestion}
                    </li>
                    ))}
                  </ul>
                </div>
                <p className="text-[11px] text-ink-muted">
                  {cvAnalysis.providerLabel}
                </p>
              </>
            )}
          </section>
        )}

        {isSubmitting && (
          <div
            role="status"
            aria-live="polite"
            className="rounded-xl border border-violet-200 bg-violet-50 px-4 py-3 text-xs text-violet-700"
          >
            Analyzing your task with Sarvam 105B and building your workspace…
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-subtle pt-4">
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept={docProvider.acceptedExtensions.join(',')}
              onChange={handleFileChange}
              className="hidden"
            />
            <Button
              variant="secondary"
              size="sm"
              disabled={isSubmitting}
              onClick={() => fileInputRef.current?.click()}
              leftIcon={<Paperclip className="h-3.5 w-3.5" aria-hidden="true" />}
            >
              Attach file
            </Button>

            <button
              type="button"
              onClick={() => setVoiceNoteVisible((prev) => !prev)}
              aria-describedby="voice-coming-soon-note"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-dashed border-border-strong bg-surface-subtle px-3 text-xs font-medium text-ink-secondary transition-colors hover:text-navy-900 cursor-pointer"
            >
              <Mic className="h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />
              <span>Voice</span>
              <Badge tone="neutral" size="sm">
                Soon
              </Badge>
            </button>
          </div>

          <div className="flex items-center gap-2">
            {hasCvAndJobDescription && (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                loading={isAnalyzingCv}
                disabled={isSubmitting || isUploading || isAnalyzingCv}
                onClick={handleInternshipCvAnalysis}
              >
                Compare CV to role
              </Button>
            )}
            {hasDraft && !isSubmitting && (
              <Button variant="ghost" size="sm" onClick={handleReset}>
                Cancel
              </Button>
            )}
            <Button
              type="submit"
              variant="accent"
              size="md"
              loading={isSubmitting}
              disabled={isUploading}
              rightIcon={<ArrowRight className="h-4 w-4" aria-hidden="true" />}
            >
              {isSubmitting ? 'Analyzing…' : 'Analyze task'}
            </Button>
          </div>
        </div>

        <p
          id="voice-coming-soon-note"
          className={cn(
            'text-[11px] text-ink-muted transition-opacity',
            voiceNoteVisible ? 'text-violet-700 font-medium' : ''
          )}
        >
          {voiceNoteVisible
            ? 'Voice capture is coming soon (planned via Saaras v4). Type your task or attach a PDF, PNG, or JPG above for now.'
            : 'Accepts PDF, PNG, or JPG up to 10 MB · Task analysis is powered by Sarvam 105B (document content extraction via Sarvam Document AI is not yet integrated).'}
        </p>
      </form>
    </Card>
  );
}

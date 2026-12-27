import {useRef, useState} from 'react';
import type {ChangeEvent, FormEvent} from 'react';
import {
  AlertCircle,
  ArrowRight,
  Calendar,
  FileText,
  Image as ImageIcon,
  Paperclip,
  X,
} from 'lucide-react';
import {TASK_CATEGORIES} from '../../data';
import {
  getDocumentProcessingProvider,
  analyzeInternshipCv,
  createManualJobDescriptionAttachment,
  MAX_MANUAL_JOB_DESCRIPTION_CHARS,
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
import {Button, Card, VoiceCaptureButton} from '../ui';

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
  const uploadedFilesRef = useRef(new Map<string, File>());

  const [rawInput, setRawInput] = useState('');
  const [category, setCategory] = useState<TaskCategory>('Career');
  const [deadline, setDeadline] = useState('');
  const [attachments, setAttachments] = useState<TaskAttachment[]>([]);
  const [cvAnalysis, setCvAnalysis] = useState<InternshipCvAnalysis | null>(null);
  const [cvAnalysisError, setCvAnalysisError] = useState<string | null>(null);
  const [isAnalyzingCv, setIsAnalyzingCv] = useState(false);
  const [pendingUploads, setPendingUploads] = useState<PendingUpload[]>([]);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [showPasteJobDescription, setShowPasteJobDescription] = useState(false);
  const [pastedJobDescription, setPastedJobDescription] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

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
        uploadedFilesRef.current.set(attachment.id, file);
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
    uploadedFilesRef.current.delete(attachmentId);
    setCvAnalysis(null);
    setCvAnalysisError(null);
    setAttachments((prev) => prev.filter((item) => item.id !== attachmentId));
  };

  const retryAttachment = async (attachment: TaskAttachment) => {
    const file = uploadedFilesRef.current.get(attachment.id);
    if (!file) return;
    const retryId = `retry-${Date.now().toString(36)}`;
    setPendingUploads((prev) => [...prev, {id: retryId, name: file.name, progress: 10}]);
    try {
      const retried = await uploadDocument(file, (percent) => {
        setPendingUploads((prev) => prev.map((item) => item.id === retryId ? {...item, progress: percent} : item));
      });
      const replacement = {...retried, id: attachment.id, documentRole: attachment.documentRole};
      uploadedFilesRef.current.set(replacement.id, file);
      setAttachments((prev) => prev.map((item) => item.id === attachment.id ? replacement : item));
      setCvAnalysis(null);
      setCvAnalysisError(null);
    } catch (error) {
      setUploadError(error instanceof Error ? error.message : 'Could not retry document extraction.');
    } finally {
      setPendingUploads((prev) => prev.filter((item) => item.id !== retryId));
    }
  };

  const addPastedJobDescription = () => {
    try {
      const attachment = createManualJobDescriptionAttachment(pastedJobDescription);
      setAttachments((prev) => [...prev, attachment]);
      setPastedJobDescription('');
      setShowPasteJobDescription(false);
      setUploadError(null);
      setCvAnalysis(null);
      setCvAnalysisError(null);
    } catch (error) {
      setUploadError(error instanceof Error ? error.message : 'Could not add the job description text.');
    }
  };

  const handleReset = () => {
    setRawInput('');
    setDeadline('');
    setAttachments([]);
    uploadedFilesRef.current.clear();
    setPastedJobDescription('');
    setShowPasteJobDescription(false);
    setCvAnalysis(null);
    setCvAnalysisError(null);
    setUploadError(null);
    setFormError(null);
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
    try {
      await onSubmitTask({
        rawInput: trimmed,
        category,
        deadline: deadline || undefined,
        attachments,
        internshipCvAnalysis: cvAnalysis ?? undefined,
      });
    } catch (error) {
      setFormError(
        error instanceof Error
          ? error.message
          : 'Task analysis failed. Please try again.'
      );
    }
  };

  return (
    <Card padding="none" className="overflow-hidden">
      <form onSubmit={handleSubmit} className="space-y-0" noValidate>
        <section className="space-y-5 px-4 py-5 sm:px-6 sm:py-6 lg:px-8 lg:py-7">
          <header className="space-y-1">
            <h2 className="font-display text-base font-semibold tracking-tight text-navy-900 sm:text-lg">
              What have you been putting off?
            </h2>
            <p className="text-xs leading-relaxed text-ink-secondary sm:text-sm">
              A rough description is enough. We&apos;ll help you find a clear first step.
            </p>
          </header>

          <div className="space-y-3">
          <label htmlFor="unstuck-task-input" className="sr-only">
            What have you been putting off?
          </label>
          <textarea
            id="unstuck-task-input"
            rows={4}
            value={rawInput}
            disabled={isSubmitting}
            onChange={(event) => {
              setRawInput(event.target.value);
              if (formError) setFormError(null);
            }}
            placeholder="What have you been putting off?"
            className={cn(
              'min-h-36 w-full resize-y rounded-2xl border bg-surface px-4 py-4 text-base leading-relaxed text-ink placeholder:text-ink-muted/80 shadow-xs sm:min-h-40 sm:px-5 sm:py-5 sm:text-[17px]',
              'transition-[border-color,box-shadow,background-color] duration-200 ease-[var(--ease-restrained)]',
              'focus:border-violet-600 focus:outline-none focus:shadow-[var(--shadow-focus-violet)]',
              'disabled:opacity-60 disabled:cursor-not-allowed',
              formError ? 'border-danger-ink' : 'border-border-subtle hover:border-violet-200'
            )}
          />

          <div className="rounded-2xl border border-border-subtle bg-canvas/55 p-3 sm:p-4">
            <VoiceCaptureButton
              disabled={isSubmitting}
              onTranscript={(transcript) => {
                setRawInput(transcript);
                setFormError(null);
              }}
            />
          </div>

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
        </section>

        <section className="grid gap-5 border-t border-border-subtle bg-surface-subtle/35 px-4 py-5 sm:grid-cols-[minmax(0,1fr)_14rem] sm:items-end sm:px-6 lg:px-8">
          <div className="space-y-1.5">
            <span className="block text-xs font-semibold text-navy-900">
              Category
            </span>
            <div
              role="radiogroup"
              aria-label="Task category"
              className="flex flex-wrap items-center gap-2"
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
                      'min-h-10 rounded-xl border px-3.5 py-2 text-xs font-semibold whitespace-nowrap transition-[background-color,border-color,color,box-shadow] duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-200 focus-visible:ring-offset-2 disabled:opacity-50',
                      selected
                        ? 'border-violet-200 bg-violet-50 text-violet-700 shadow-xs'
                        : 'border-border-subtle bg-surface text-ink-secondary hover:border-violet-200 hover:bg-violet-50/60 hover:text-navy-900'
                    )}
                  >
                    {option}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="unstuck-deadline-input"
              className="flex items-center gap-1.5 text-xs font-semibold text-navy-900"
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
              className="h-11 w-full rounded-xl border border-border-subtle bg-surface px-3.5 text-sm text-ink tabular-nums shadow-xs transition-[border-color,box-shadow] duration-150 hover:border-violet-200 focus:border-violet-600 focus:outline-none focus:shadow-[var(--shadow-focus-violet)] disabled:opacity-50"
            />
          </div>
        </section>

        {(pendingUploads.length > 0 || attachments.length > 0 || uploadError) && (
          <section className="space-y-3 border-t border-border-subtle px-4 py-4 sm:px-6 lg:px-8">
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
                        className="flex flex-col gap-3 rounded-xl border border-border-subtle bg-canvas px-3.5 py-3 text-xs transition-colors duration-150 hover:border-violet-200 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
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

                        <div className="grid w-full grid-cols-[minmax(0,1fr)_auto_2.25rem] items-center gap-2 sm:flex sm:w-auto sm:shrink-0">
                          {file.extractionStatus === 'failed' && uploadedFilesRef.current.has(file.id) && (
                            <Button type="button" size="sm" variant="secondary" disabled={isUploading || isSubmitting} onClick={() => void retryAttachment(file)}>
                              Retry extraction
                            </Button>
                          )}
                          <select
                            aria-label={`Document role for ${file.name}`}
                            value={file.documentRole ?? 'general'}
                            disabled={isUploading || isSubmitting}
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
                            className="h-10 w-full min-w-0 rounded-xl border border-border-subtle bg-surface px-3 text-xs font-medium text-ink-secondary transition-[border-color,box-shadow] duration-150 hover:border-violet-200 focus:border-violet-600 focus:outline-none focus:shadow-[var(--shadow-focus-violet)] cursor-pointer sm:h-9 sm:w-auto sm:px-2.5"
                          >
                            <option value="general">General</option>
                            <option value="cv">CV / Resume</option>
                            <option value="job_description">Job Description</option>
                          </select>

                          <button
                            type="button"
                            onClick={() => removeAttachment(file.id)}
                            disabled={isUploading || isSubmitting}
                            aria-label={`Remove ${file.name}`}
                            className="inline-flex h-10 w-9 shrink-0 items-center justify-center rounded-xl border border-border-subtle bg-surface text-ink-muted transition-[background-color,border-color,color] duration-150 hover:border-violet-200 hover:bg-violet-50 hover:text-violet-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-200 cursor-pointer sm:h-9"
                          >
                            <X className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                        {file.extractionStatus === 'failed' && (
                          <p role="alert" className="mt-1 text-[11px] text-danger-ink">
                            Extraction failed: {file.extractionError ?? 'No text was extracted.'}
                          </p>
                        )}
                        {file.extractionStatus === 'extracted' && (
                          <p className="mt-1 text-[11px] text-success-ink">Text extracted and ready to use.</p>
                        )}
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
          </section>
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
                <p className="text-xs text-success-ink">
                  Comparison ready. Save this task to keep the evidence and checklist in its workspace.
                </p>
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

        {showPasteJobDescription && (
          <section className="space-y-2 border-t border-border-subtle px-4 py-4 sm:px-6 lg:px-8">
            <label htmlFor="pasted-job-description" className="block text-xs font-semibold text-navy-900">Paste job description text</label>
            <textarea
              id="pasted-job-description"
              value={pastedJobDescription}
              maxLength={MAX_MANUAL_JOB_DESCRIPTION_CHARS}
              onChange={(event) => setPastedJobDescription(event.target.value)}
              rows={6}
              placeholder="Paste the role requirements and description here. This text is used as the job description for comparison."
              className="w-full rounded-xl border border-border-subtle bg-surface px-3.5 py-3 text-sm leading-relaxed text-ink placeholder:text-ink-muted focus:border-violet-600 focus:outline-none focus:shadow-[var(--shadow-focus-violet)]"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] text-ink-muted">{pastedJobDescription.length.toLocaleString()} / {MAX_MANUAL_JOB_DESCRIPTION_CHARS.toLocaleString()} characters</span>
              <div className="flex gap-2">
                <Button type="button" size="sm" variant="ghost" onClick={() => { setShowPasteJobDescription(false); setPastedJobDescription(''); }}>Cancel</Button>
                <Button type="button" size="sm" variant="secondary" disabled={!pastedJobDescription.trim()} onClick={addPastedJobDescription}>Add job description</Button>
              </div>
            </div>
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

        <section className="flex flex-col gap-4 border-t border-border-subtle px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:py-5 lg:px-8">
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
              className="min-h-10 rounded-xl px-4"
            >
              Attach file
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={isSubmitting}
              onClick={() => setShowPasteJobDescription(true)}
            >
              Paste job description
            </Button>

          </div>

          <div className="grid w-full gap-2 sm:flex sm:w-auto sm:flex-wrap sm:justify-end">
            {hasCvAndJobDescription && (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                loading={isAnalyzingCv}
                disabled={isSubmitting || isUploading || isAnalyzingCv}
                onClick={handleInternshipCvAnalysis}
                className="w-full sm:w-auto"
              >
                Compare CV to role
              </Button>
            )}
            {hasDraft && !isSubmitting && (
              <Button variant="ghost" size="sm" onClick={handleReset} className="w-full sm:w-auto">
                Cancel
              </Button>
            )}
            <Button
              type="submit"
              variant="accent"
              size="lg"
              loading={isSubmitting}
              disabled={isUploading}
              rightIcon={<ArrowRight className="h-4 w-4" aria-hidden="true" />}
              className="w-full shadow-elevated transition-shadow hover:shadow-[0_8px_24px_-10px_rgb(91_79_233_/_0.55)] sm:w-auto"
            >
              {isSubmitting
                ? 'Analyzing…'
                : cvAnalysis
                  ? 'Save & open workspace'
                  : 'Analyze task'}
            </Button>
          </div>
        </section>

        <p className="px-4 pb-4 text-[11px] leading-relaxed text-ink-muted sm:px-6 lg:px-8">
          Accepts PDF, PNG, or JPG up to 10 MB · Voice notes are limited to 30 seconds and can be edited before task analysis.
        </p>
      </form>
    </Card>
  );
}

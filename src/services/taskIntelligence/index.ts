import {ExecutionStatus} from '../../types';
import type {
  CreateTaskInput,
  DeliverableType,
  InternshipCvAnalysis,
  RescuePlan,
  RescueRequestInput,
  Responsibility,
  TaskAnalysis,
  TaskAttachment,
} from '../../types';
import {mockTaskIntelligenceProvider} from './mockProvider';
import {sarvamTaskIntelligenceProvider} from './sarvamProvider';
import {assessTaskDecision} from '../prismDecisions';
import {resolveTaskDeadline} from './deadline';
import type {
  GeneratedDeliverableDraft,
  TaskIntelligenceProvider,
} from './types';

// Active provider: Sarvam 105B via server-side proxy by default.
// Mock provider is only used when explicitly enabled via VITE_USE_MOCK_TASK_INTELLIGENCE=true.
const useMockProvider =
  typeof import.meta !== 'undefined' &&
  (import.meta as {env?: Record<string, string | undefined>}).env
    ?.VITE_USE_MOCK_TASK_INTELLIGENCE === 'true';

let activeProvider: TaskIntelligenceProvider = useMockProvider
  ? mockTaskIntelligenceProvider
  : sarvamTaskIntelligenceProvider;

export function setTaskIntelligenceProvider(
  provider: TaskIntelligenceProvider
): void {
  activeProvider = provider;
}

export function getTaskIntelligenceProvider(): TaskIntelligenceProvider {
  return activeProvider;
}

function createTaskId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `task-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `task-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function deriveTitle(rawInput: string): string {
  const cleaned = rawInput
    .replace(/\s+/g, ' ')
    .trim()
    .replace(
      /^i\s+(have to|need to|keep putting off|am putting off|should|must|gotta|want to)\s+/i,
      ''
    )
    .replace(/[.!?]+$/, '');

  if (!cleaned) {
    return 'Untitled responsibility';
  }

  const capitalized = cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
  if (capitalized.length <= 72) {
    return capitalized;
  }
  return `${capitalized.slice(0, 69).trimEnd()}…`;
}

/** Builds an evidence-labelled application checklist from a saved comparison. */
export function buildInternshipApplicationChecklist(
  comparison: InternshipCvAnalysis,
  attachments: TaskAttachment[],
  missingInformation: string[] = []
): TaskAnalysis['actionableSteps'] {
  const checklist: TaskAnalysis['actionableSteps'] = [];
  const addStep = (title: string, notes: string, priority: 'high' | 'medium' = 'medium') => {
    checklist.push({
      id: createTaskId().replace(/^task-/, 'step-'),
      title,
      notes,
      completed: false,
      priority,
      estimatedMinutes: 5,
    });
  };

  for (const requirement of comparison.requiredQualifications) {
    const matched = comparison.matchedQualifications.find(
      (item) => item.qualification === requirement.qualification
    );
    const unclear = comparison.unclearQualifications.find(
      (item) => item.qualification === requirement.qualification
    );
    const partial = comparison.partialQualifications?.find(
      (item) => item.qualification === requirement.qualification
    );
    const missing = comparison.missingQualifications.includes(requirement.qualification);
    if (matched) {
      addStep(
        `Confirm the application addresses: ${requirement.qualification}`,
        `Confirmed job requirement. CV evidence: “${matched.cvEvidence}” Job-description evidence: “${requirement.jobDescriptionEvidence}”.`
      );
    } else if (unclear) {
      addStep(
        `Clarify CV evidence for: ${requirement.qualification}`,
        `Confirmed job requirement; CV status is unclear. ${unclear.reason} Add details only if accurate. Job-description evidence: “${requirement.jobDescriptionEvidence}”.`,
        'high'
      );
    } else if (partial) {
      addStep(
        `Strengthen evidence for: ${requirement.qualification}`,
        `Partial CV evidence: “${partial.cvEvidence}” ${partial.reason} Add further detail only if accurate. Job-description evidence: “${requirement.jobDescriptionEvidence}”.`,
        'high'
      );
    } else if (missing) {
      addStep(
        `Check whether you have evidence for: ${requirement.qualification}`,
        `Confirmed job requirement; no supporting CV evidence was found. Add a truthful example only if available, otherwise leave the claim out. Job-description evidence: “${requirement.jobDescriptionEvidence}”.`,
        'high'
      );
    } else {
      addStep(
        `Review requirement classification: ${requirement.qualification}`,
        `Confirmed job requirement, but the saved CV comparison has no classification. Review it before making a claim. Job-description evidence: “${requirement.jobDescriptionEvidence}”.`,
        'high'
      );
    }
  }

  const hasExtractedCv = attachments.some(
    (attachment) => attachment.documentRole === 'cv' && attachment.extractedText?.trim()
  );
  if (hasExtractedCv) {
    addStep(
      'Review the attached CV for accuracy and role relevance',
      'A CV was attached to this task. Verify all details before using it in the application.'
    );
  }

  for (const suggestion of comparison.cvImprovementSuggestions) {
    addStep(
      `Consider CV improvement: ${suggestion.qualification}`,
      `Suggestion only; make this change only when accurate: ${suggestion.suggestion}`
    );
  }

  for (const item of missingInformation) {
    addStep(
      `Confirm application detail: ${item}`,
      'This information is currently unknown. Verify it or keep a clear placeholder; do not guess.'
    );
  }

  if (attachments.some((attachment) => attachment.documentRole === 'job_description')) {
    addStep(
      'Review the application email draft for evidence and placeholders',
      'When the draft is created, verify role details, supported CV facts, and every placeholder before sending. The draft is not sent automatically.'
    );
    addStep(
      'Check recipient and required materials against the job description before sending',
      'Submission preparation only. Recipient and any unlisted materials remain unknown until verified; this checklist does not submit the application.',
      'high'
    );
  }

  return checklist;
}

/** Picks the most useful unfinished internship checklist action for Rescue Mode. */
export function getRecommendedInternshipAction(
  task: Responsibility
): Responsibility['steps'][number] | undefined {
  const unfinished = task.steps.filter((step) => !step.completed);
  const rank = (step: Responsibility['steps'][number]): number => {
    const notes = step.notes?.toLowerCase() ?? '';
    const title = step.title.toLowerCase();
    const workflowScore = notes.includes('no supporting cv evidence')
      ? 600
      : notes.includes('cv status is unclear')
        ? 500
        : notes.includes('suggestion only') || title.includes('cv improvement')
          ? 400
          : title.includes('review the attached cv')
            ? 350
            : title.includes('confirm the application addresses')
              ? 300
              : title.includes('required materials') || title.includes('email')
                ? 250
                : 100;
    const priorityScore = step.priority === 'high' ? 30 : step.priority === 'medium' ? 20 : 10;
    return workflowScore + priorityScore - step.estimatedMinutes;
  };

  return unfinished.sort((a, b) => rank(b) - rank(a))[0];
}

export async function analyzeTask(input: CreateTaskInput): Promise<TaskAnalysis> {
  return activeProvider.analyzeTask(input);
}

export async function analyzeInternshipCv(
  attachments: TaskAttachment[]
): Promise<InternshipCvAnalysis> {
  return activeProvider.analyzeInternshipCv(attachments);
}

export async function generateRescuePlan(
  input: RescueRequestInput
): Promise<RescuePlan> {
  return activeProvider.generateRescuePlan(input);
}

export async function generateDeliverableDraft(
  task: Responsibility,
  type: DeliverableType
): Promise<GeneratedDeliverableDraft> {
  return activeProvider.generateDeliverable(task, type);
}

export async function createStructuredTask(
  input: CreateTaskInput
): Promise<Responsibility> {
  const analysis = await analyzeTask(input);
  const prismAssessment = await assessTaskDecision({rawInput: input.rawInput, deadline: input.deadline, analysis});
  const nowIso = new Date().toISOString();
  const steps = [
    ...analysis.actionableSteps,
    ...(input.internshipCvAnalysis
      ? buildInternshipApplicationChecklist(
          input.internshipCvAnalysis,
          input.attachments ?? [],
          analysis.missingInformation
        )
      : []),
  ];
  const estimatedMinutes = steps.reduce(
    (sum, step) => sum + step.estimatedMinutes,
    0
  );
  const firstAction = steps.find((step) => !step.completed);

  return {
    id: createTaskId(),
    title: deriveTitle(input.rawInput),
    description: input.rawInput.trim(),
    category: analysis.category,
    priority: prismAssessment.urgency.level,
    estimatedMinutes,
    progress: 0,
    nextStep: firstAction?.title ?? analysis.recommendedNextAction,
    deliverableLabel: analysis.deliverableLabel,
    deadline: resolveTaskDeadline(input.deadline, analysis.possibleDeadline),
    attachments: input.attachments ? [...input.attachments] : [],
    internshipCvAnalysis: input.internshipCvAnalysis,
    prismAssessment,
    status: ExecutionStatus.NotStarted,
    steps,
    analysis,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

export * from './types';
export {mockTaskIntelligenceProvider} from './mockProvider';
export {sarvamTaskIntelligenceProvider} from './sarvamProvider';
export {buildCvJdComparisonView} from './cvJdComparison';

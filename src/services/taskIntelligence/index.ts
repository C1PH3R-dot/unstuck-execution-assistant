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
  const nowIso = new Date().toISOString();
  const estimatedMinutes = analysis.actionableSteps.reduce(
    (sum, step) => sum + step.estimatedMinutes,
    0
  );

  return {
    id: createTaskId(),
    title: deriveTitle(input.rawInput),
    description: input.rawInput.trim(),
    category: analysis.category,
    priority: analysis.suggestedPriority,
    estimatedMinutes,
    progress: 0,
    nextStep: analysis.recommendedNextAction,
    deliverableLabel: analysis.deliverableLabel,
    deadline: analysis.possibleDeadline ?? undefined,
    attachments: input.attachments ? [...input.attachments] : [],
    status: ExecutionStatus.NotStarted,
    steps: analysis.actionableSteps,
    analysis,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

export * from './types';
export {mockTaskIntelligenceProvider} from './mockProvider';
export {sarvamTaskIntelligenceProvider} from './sarvamProvider';

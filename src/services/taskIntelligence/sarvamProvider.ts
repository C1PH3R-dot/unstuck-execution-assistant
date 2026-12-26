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
import type {
  GeneratedDeliverableDraft,
  TaskIntelligenceProvider,
} from './types';

const REQUEST_TIMEOUT_MS = 25_000;

async function postTaskIntelligence<T>(path: string, body: unknown): Promise<T> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  let response: Response;
  try {
    response = await fetch(path, {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify(body),
      signal: controller.signal,
    });
  } catch (error: unknown) {
    if (error instanceof Error && error.name === 'AbortError') {
      throw new Error('Request timed out while waiting for Sarvam AI.');
    }
    throw new Error('Unable to reach the UNSTUCK server.');
  } finally {
    clearTimeout(timeoutId);
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new Error('Received an invalid response from the server.');
  }

  if (!response.ok) {
    const message =
      typeof payload === 'object' &&
      payload !== null &&
      'error' in payload &&
      typeof (payload as {error?: unknown}).error === 'string'
        ? (payload as {error: string}).error
        : `Request failed with status ${response.status}.`;
    throw new Error(message);
  }

  return payload as T;
}

export const sarvamTaskIntelligenceProvider: TaskIntelligenceProvider = {
  id: 'sarvam-105b-server',
  displayName: 'Sarvam 105B (server-side)',

  async analyzeTask(input: CreateTaskInput): Promise<TaskAnalysis> {
    const MAX_ATTACHMENTS = 4;
    const MAX_COMBINED_CHARS = 12_000;
    const attachmentsPayload: Array<{
      name: string;
      documentRole: 'cv' | 'job_description' | 'general';
      extractedText: string;
    }> = [];
    let remainingChars = MAX_COMBINED_CHARS;

    for (const att of input.attachments ?? []) {
      if (attachmentsPayload.length >= MAX_ATTACHMENTS || remainingChars <= 0) {
        break;
      }
      const text = att.extractedText?.trim();
      if (!text) continue;
      const slice = text.slice(0, remainingChars);
      attachmentsPayload.push({
        name: att.name,
        documentRole: att.documentRole ?? 'general',
        extractedText: slice,
      });
      remainingChars -= slice.length;
    }

    return postTaskIntelligence<TaskAnalysis>(
      '/api/task-intelligence/analyze',
      {
        rawInput: input.rawInput,
        category: input.category,
        deadline: input.deadline,
        attachments:
          attachmentsPayload.length > 0 ? attachmentsPayload : undefined,
      }
    );
  },

  async analyzeInternshipCv(
    attachments: TaskAttachment[]
  ): Promise<InternshipCvAnalysis> {
    const MAX_ATTACHMENTS = 4;
    const MAX_COMBINED_CHARS = 12_000;
    const attachmentsPayload: Array<{
      name: string;
      documentRole: 'cv' | 'job_description' | 'general';
      extractedText: string;
    }> = [];
    let remainingChars = MAX_COMBINED_CHARS;
    const relevantAttachments = attachments
      .filter(
        (attachment) =>
          (attachment.documentRole === 'cv' ||
            attachment.documentRole === 'job_description') &&
          typeof attachment.extractedText === 'string' &&
          attachment.extractedText.trim().length > 0
      )
      .slice(0, MAX_ATTACHMENTS);
    const maxCharsPerAttachment = Math.floor(
      MAX_COMBINED_CHARS / Math.max(relevantAttachments.length, 1)
    );

    for (const attachment of relevantAttachments) {
      if (attachmentsPayload.length >= MAX_ATTACHMENTS || remainingChars <= 0) {
        break;
      }
      const text = attachment.extractedText?.trim();
      if (!text) continue;
      const slicedText = text.slice(
        0,
        Math.min(maxCharsPerAttachment, remainingChars)
      );
      attachmentsPayload.push({
        name: attachment.name,
        documentRole: attachment.documentRole ?? 'general',
        extractedText: slicedText,
      });
      remainingChars -= slicedText.length;
    }

    return postTaskIntelligence<InternshipCvAnalysis>(
      '/api/task-intelligence/internship-cv-analysis',
      {attachments: attachmentsPayload}
    );
  },

  async generateRescuePlan(input: RescueRequestInput): Promise<RescuePlan> {
    return postTaskIntelligence<RescuePlan>('/api/task-intelligence/rescue', {
      struggle: input.struggle,
      frictionHint: input.frictionHint,
      task: input.task
        ? {
            id: input.task.id,
            title: input.task.title,
            description: input.task.description,
            category: input.task.category,
            progress: input.task.progress,
            deadline: input.task.deadline,
            ...(input.task.internshipCvAnalysis
              ? {
                  steps: [
                    ...input.task.steps.filter((step) => step.id === input.recommendedActionStepId),
                    ...input.task.steps.filter(
                      (step) => !step.completed && step.id !== input.recommendedActionStepId
                    ),
                  ].slice(0, 6).map((step) => ({
                    id: step.id.slice(0, 64),
                    title: step.title.slice(0, 200),
                    completed: step.completed,
                    priority: step.priority,
                    estimatedMinutes: step.estimatedMinutes,
                    notes: step.notes?.slice(0, 400),
                  })),
                  internshipCvAnalysis: {
                    requiredQualifications: input.task.internshipCvAnalysis.requiredQualifications
                      .slice(0, 6).map((item) => ({qualification: item.qualification.slice(0, 200), jobDescriptionEvidence: item.jobDescriptionEvidence.slice(0, 200)})),
                    matchedQualifications: input.task.internshipCvAnalysis.matchedQualifications
                      .slice(0, 6).map((item) => ({qualification: item.qualification.slice(0, 200), cvEvidence: item.cvEvidence.slice(0, 200)})),
                    missingQualifications: input.task.internshipCvAnalysis.missingQualifications
                      .slice(0, 6).map((item) => item.slice(0, 200)),
                    unclearQualifications: input.task.internshipCvAnalysis.unclearQualifications
                      .slice(0, 6).map((item) => ({qualification: item.qualification.slice(0, 200), reason: item.reason.slice(0, 200)})),
                    cvImprovementSuggestions: input.task.internshipCvAnalysis.cvImprovementSuggestions
                      .slice(0, 6).map((item) => ({qualification: item.qualification.slice(0, 200), suggestion: item.suggestion.slice(0, 200)})),
                  },
                  recommendedActionStepId: input.recommendedActionStepId,
                }
              : {}),
          }
        : undefined,
    });
  },

  async generateDeliverable(
    task: Responsibility,
    type: DeliverableType
  ): Promise<GeneratedDeliverableDraft> {
    const MAX_ATTACHMENTS = 4;
    const MAX_COMBINED_CHARS = 12_000;
    const attachments = [];
    let remainingChars = MAX_COMBINED_CHARS;
    for (const attachment of task.attachments) {
      if (attachments.length >= MAX_ATTACHMENTS || remainingChars <= 0) break;
      const text = attachment.extractedText?.trim();
      if (!text) continue;
      const extractedText = text.slice(0, remainingChars);
      attachments.push({
        name: attachment.name,
        documentRole: attachment.documentRole ?? 'general',
        extractedText,
      });
      remainingChars -= extractedText.length;
    }
    return postTaskIntelligence<GeneratedDeliverableDraft>(
      '/api/task-intelligence/deliverable',
      {
        type,
        task: {
          title: task.title,
          description: task.description,
          category: task.category,
          deadline: task.deadline,
          ...(type === 'internship-email'
            ? {
                attachments,
                internshipCvAnalysis: task.internshipCvAnalysis,
              }
            : {}),
        },
      }
    );
  },
};

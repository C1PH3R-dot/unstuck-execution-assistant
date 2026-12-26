import type {Responsibility, TaskAnalysis, TaskPriority} from '../types';

export interface TaskPrismAssessment {
  urgency: {level: TaskPriority; source: 'prism' | 'deterministic'; confidence: number | null};
  blocker: {category: string; source: 'prism' | 'deterministic'; confidence: number | null};
}

async function postDecision<T>(path: string, body: unknown): Promise<T> {
  const response = await fetch(path, {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)});
  const result = await response.json().catch(() => null) as {error?: unknown} | T | null;
  if (!response.ok) throw new Error('Decision service unavailable.');
  return result as T;
}

function fallbackBlocker(analysis: TaskAnalysis, rawInput: string): string {
  const text = `${rawInput} ${analysis.potentialBlockers.join(' ')}`.toLowerCase();
  if (/wait|reply|response|someone|information|approval/.test(text)) return 'waiting_for_information';
  if (/unclear|don't know|not sure|where to start|next step/.test(text)) return 'unclear_next_step';
  if (/too big|overwhelm|too many|large task|break down/.test(text)) return 'too_many_steps';
  if (/perfect|mistake|fear of/.test(text)) return 'perfectionism';
  if (/tired|energy|exhaust/.test(text)) return 'low_energy';
  return 'other';
}

export async function assessTaskDecision(input: {rawInput: string; deadline?: string; analysis: TaskAnalysis}): Promise<TaskPrismAssessment> {
  const fallback: TaskPrismAssessment = {
    urgency: {level: input.analysis.suggestedPriority, source: 'deterministic', confidence: null},
    blocker: {category: fallbackBlocker(input.analysis, input.rawInput), source: 'deterministic', confidence: null},
  };
  try {
    const result = await postDecision<{urgency: {level: TaskPriority; confidence: number} | null; blocker: {category: string; confidence: number} | null}>('/api/decisions/task-assessment', {
      task: input.rawInput, deadline: input.deadline, analysis: {suggestedPriority: input.analysis.suggestedPriority, potentialBlockers: input.analysis.potentialBlockers},
    });
    return {
      urgency: result.urgency ? {...result.urgency, source: 'prism'} : fallback.urgency,
      blocker: result.blocker ? {...result.blocker, source: 'prism'} : fallback.blocker,
    };
  } catch { return fallback; }
}

export async function prioritizeInternshipAction(task: Responsibility): Promise<{actionStepId: string | null; source: 'prism' | 'deterministic'; confidence: number | null}> {
  const incomplete = task.steps.filter((step) => !step.completed);
  if (incomplete.length < 2) return {actionStepId: null, source: 'deterministic', confidence: null};
  try {
    const result = await postDecision<{actionStepId: string | null; confidence: number | null}>('/api/decisions/internship-action', {
      taskTitle: task.title, progress: task.progress,
      actions: incomplete.map(({id, title, notes}) => ({id, title, notes})),
    });
    const valid = incomplete.some((step) => step.id === result.actionStepId);
    return valid && typeof result.confidence === 'number'
      ? {actionStepId: result.actionStepId, source: 'prism', confidence: result.confidence}
      : {actionStepId: null, source: 'deterministic', confidence: null};
  } catch { return {actionStepId: null, source: 'deterministic', confidence: null}; }
}

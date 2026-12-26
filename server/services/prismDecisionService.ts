import {SarvamClientError} from './sarvamClient.ts';
import {decideWithPrism, type PrismAnswer, type PrismDecisionRequest} from './sarvamPrismClient.ts';

type Decide = typeof decideWithPrism;
const MIN_CONFIDENCE = 0.8;
const MIN_PROBABILITY = 0.75;
const MIN_MARGIN = 0.2;

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
function text(value: unknown, field: string, max: number): string {
  if (typeof value !== 'string' || !value.trim() || value.length > max) throw new SarvamClientError(`${field} must be a non-empty string of at most ${max} characters.`, 400);
  return value.trim();
}
function confidentChoice(answer: PrismAnswer | undefined, allowed: string[]): {choice: string; confidence: number} | null {
  if (!answer || answer.type !== 'choice' || typeof answer.choice !== 'string' || !allowed.includes(answer.choice) ||
      typeof answer.confidence !== 'number' || !Number.isFinite(answer.confidence) || !answer.probabilities) return null;
  const sorted = Object.entries(answer.probabilities).filter(([, p]) => Number.isFinite(p)).sort((a, b) => b[1] - a[1]);
  const top = sorted[0];
  if (!top || top[0] !== answer.choice || answer.confidence < MIN_CONFIDENCE || top[1] < MIN_PROBABILITY || top[1] - (sorted[1]?.[1] ?? 0) < MIN_MARGIN) return null;
  return {choice: answer.choice, confidence: answer.confidence};
}
function confidentScore(answer: PrismAnswer | undefined): {score: number; confidence: number} | null {
  if (!answer || answer.type !== 'score' || typeof answer.score !== 'number' || typeof answer.confidence !== 'number' || !answer.probabilities) return null;
  const sorted = Object.entries(answer.probabilities).filter(([, p]) => Number.isFinite(p)).sort((a, b) => b[1] - a[1]);
  if (!sorted[0] || answer.confidence < MIN_CONFIDENCE || sorted[0][1] < MIN_PROBABILITY || sorted[0][1] - (sorted[1]?.[1] ?? 0) < MIN_MARGIN) return null;
  const probableLevel = Number(sorted[0][0]);
  if (!Number.isInteger(probableLevel) || probableLevel < 0 || probableLevel > 4) return null;
  return {score: probableLevel, confidence: answer.confidence};
}

export async function assessTaskWithPrism(body: unknown, decide: Decide = decideWithPrism) {
  if (!record(body)) throw new SarvamClientError('Request body must be an object.', 400);
  const task = text(body.task, 'task', 2000);
  const deadline = typeof body.deadline === 'string' ? body.deadline.slice(0, 32) : '';
  const analysis = record(body.analysis) ? body.analysis : {};
  const blockers = Array.isArray(analysis.potentialBlockers) ? analysis.potentialBlockers.filter((x): x is string => typeof x === 'string').slice(0, 5) : [];
  const state = JSON.stringify({task, deadline: deadline || null, existingAnalysis: {suggestedPriority: analysis.suggestedPriority, blockers}});
  const request: PrismDecisionRequest = {state, questions: {
    urgency: {type: 'score', instructions: 'Choose urgency based only on the provided deadline and task details. 0 means not time-sensitive; 1 means due in several weeks; 2 means due within two weeks; 3 means due within three days; 4 means due today or overdue. Do not infer a deadline that is absent.', criteria: ['Not time-sensitive or no deadline stated', 'Due in several weeks', 'Due within two weeks', 'Due within three days', 'Due today or overdue']},
    blocker: {type: 'choice', instructions: 'Select the best-supported current blocker from these options. If the state does not support a specific type, choose other.', criteria: {
      unclear_next_step: 'The next action is unclear or not concrete.', waiting_for_information: 'Progress depends on information or a response from someone else.', too_many_steps: 'The task feels too large or has too many parts to begin.', perfectionism: 'Fear of making an imperfect result is delaying action.', low_energy: 'Low energy is the stated barrier.', external_dependency: 'A tool, access, or outside event is blocking progress.', other: 'No specific listed blocker is supported.'
    }},
  }};
  const result = await decide(request);
  const urgency = confidentScore(result.answers.urgency);
  const categories = ['unclear_next_step', 'waiting_for_information', 'too_many_steps', 'perfectionism', 'low_energy', 'external_dependency', 'other'];
  const blocker = confidentChoice(result.answers.blocker, categories);
  return {
    model: result.model,
    urgency: urgency ? {level: urgency.score <= 1 ? 'low' : urgency.score === 2 ? 'medium' : 'high', confidence: urgency.confidence} : null,
    blocker: blocker ? {category: blocker.choice, confidence: blocker.confidence} : null,
    thresholds: {confidence: MIN_CONFIDENCE, topProbability: MIN_PROBABILITY, margin: MIN_MARGIN},
  };
}

export async function prioritizeInternshipActionWithPrism(body: unknown, decide: Decide = decideWithPrism) {
  if (!record(body) || !Array.isArray(body.actions)) throw new SarvamClientError('actions must be an array.', 400);
  const actions = body.actions.slice(0, 30).map((item, index) => {
    if (!record(item)) throw new SarvamClientError(`actions[${index}] must be an object.`, 400);
    return {id: text(item.id, `actions[${index}].id`, 100), title: text(item.title, `actions[${index}].title`, 300), notes: typeof item.notes === 'string' ? item.notes.slice(0, 500) : ''};
  });
  if (actions.length < 2) return {actionStepId: null, confidence: null, reason: 'deterministic'};
  const allowed = actions.map((action) => action.id);
  if (new Set(allowed).size !== allowed.length) throw new SarvamClientError('Action IDs must be unique.', 400);
  const state = JSON.stringify({taskTitle: typeof body.taskTitle === 'string' ? body.taskTitle.slice(0, 200) : '', progress: typeof body.progress === 'number' ? Math.max(0, Math.min(100, body.progress)) : null, unfinishedActions: actions});
  const request: PrismDecisionRequest = {state, questions: {next_action: {type: 'choice', instructions: 'Choose the most useful concrete unfinished action to make progress now. Only choose one of the supplied unfinished action IDs. Prefer addressing a confirmed missing requirement, clarifying uncertain evidence, improving materials, or preparing/reviewing application materials. Never imply submission.', criteria: Object.fromEntries(actions.map(({id, title, notes}) => [id, `${title}${notes ? ` — ${notes}` : ''}`]))}}};
  const result = await decide(request);
  const accepted = confidentChoice(result.answers.next_action, allowed);
  return accepted ? {actionStepId: accepted.choice, confidence: accepted.confidence, reason: 'prism'} : {actionStepId: null, confidence: null, reason: 'deterministic'};
}

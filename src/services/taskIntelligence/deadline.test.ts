import assert from 'node:assert/strict';
import test from 'node:test';
import {parseStrictIsoDate, resolveTaskDeadline} from './deadline.ts';
import {createStructuredTask, setTaskIntelligenceProvider, getTaskIntelligenceProvider} from './index.ts';
import {runTaskAnalysis} from '../../../server/services/taskIntelligenceService.ts';
import type {TaskAnalysis} from '../../types/execution.ts';

function analysisWithDeadline(possibleDeadline: string | null): TaskAnalysis {
  return {
    objective: 'Apply for an internship.',
    category: 'Career',
    possibleDeadline,
    deadlineNote: 'Deadline note.',
    keyRequirements: ['Prepare materials.'],
    missingInformation: [],
    potentialBlockers: [],
    suggestedPriority: 'medium',
    priorityRationale: 'Rationale.',
    actionableSteps: [{id: 'step-1', title: 'Draft the email.', completed: false, priority: 'medium', estimatedMinutes: 10}],
    recommendedNextAction: 'Draft the email.',
    deliverableLabel: 'Email',
    suggestedDeliverableType: 'internship-email',
    analyzedAt: '2026-01-01T00:00:00.000Z',
    providerLabel: 'test',
  } as TaskAnalysis;
}

async function createWithAiDeadline(aiDate: string | null, userDeadline: string | undefined) {
  const base = getTaskIntelligenceProvider();
  setTaskIntelligenceProvider({...base, analyzeTask: async () => analysisWithDeadline(aiDate)} as typeof base);
  try {
    return await createStructuredTask({rawInput: 'Apply for the data internship', category: 'Career', deadline: userDeadline});
  } finally {
    setTaskIntelligenceProvider(base);
  }
}

test('parseStrictIsoDate accepts only real YYYY-MM-DD calendar dates', () => {
  assert.equal(parseStrictIsoDate('2026-03-01'), '2026-03-01');
  assert.equal(parseStrictIsoDate('2024-02-29'), '2024-02-29');
  assert.equal(parseStrictIsoDate(' 2026-03-01 '), '2026-03-01');
  assert.equal(parseStrictIsoDate('2026-02-30'), null, 'impossible day of month');
  assert.equal(parseStrictIsoDate('2025-02-29'), null, 'non-leap-year February 29');
  assert.equal(parseStrictIsoDate('2026-13-01'), null, 'impossible month');
  assert.equal(parseStrictIsoDate('2026-00-10'), null, 'month zero');
  assert.equal(parseStrictIsoDate('2026-3-1'), null, 'not zero-padded');
  assert.equal(parseStrictIsoDate('01/03/2026'), null, 'non-ISO format');
  assert.equal(parseStrictIsoDate('next Friday'), null, 'free text');
  assert.equal(parseStrictIsoDate('2026-03-01T10:00:00Z'), null, 'datetime, not a date');
  assert.equal(parseStrictIsoDate(''), null);
  assert.equal(parseStrictIsoDate(null), null);
  assert.equal(parseStrictIsoDate(20260301), null);
});

test('resolveTaskDeadline: user deadline wins over a conflicting AI date', () => {
  assert.equal(resolveTaskDeadline('2026-03-01', '2026-04-15'), '2026-03-01');
});

test('resolveTaskDeadline: user deadline is kept when the AI returns null', () => {
  assert.equal(resolveTaskDeadline('2026-03-01', null), '2026-03-01');
});

test('resolveTaskDeadline: valid AI date is used only when the user gave no deadline', () => {
  assert.equal(resolveTaskDeadline(undefined, '2026-04-15'), '2026-04-15');
  assert.equal(resolveTaskDeadline('', '2026-04-15'), '2026-04-15');
});

test('resolveTaskDeadline: invalid AI date is never stored, even with no user deadline', () => {
  assert.equal(resolveTaskDeadline(undefined, '2026-02-30'), undefined);
  assert.equal(resolveTaskDeadline(undefined, 'soon'), undefined);
  assert.equal(resolveTaskDeadline(undefined, null), undefined);
});

test('createStructuredTask keeps the user deadline when the AI returns null', async () => {
  const task = await createWithAiDeadline(null, '2026-03-01');
  assert.equal(task.deadline, '2026-03-01');
});

test('createStructuredTask keeps the user deadline when the AI date conflicts', async () => {
  const task = await createWithAiDeadline('2026-04-15', '2026-03-01');
  assert.equal(task.deadline, '2026-03-01');
});

test('createStructuredTask uses a valid AI date when the user gave no deadline', async () => {
  const task = await createWithAiDeadline('2026-04-15', undefined);
  assert.equal(task.deadline, '2026-04-15');
});

test('createStructuredTask rejects an impossible AI date when the user gave no deadline', async () => {
  const task = await createWithAiDeadline('2026-02-30', undefined);
  assert.equal(task.deadline, undefined);
});

test('createStructuredTask keeps no deadline when neither source provides one', async () => {
  const task = await createWithAiDeadline(null, undefined);
  assert.equal(task.deadline, undefined);
});

test('server task analysis returns null for an impossible model date', async () => {
  const modelOutput = (possibleDeadline: string) => async () => ({
    content: JSON.stringify({
      objective: 'Apply for an internship.',
      category: 'Career',
      possibleDeadline,
      deadlineNote: 'Model suggested a date.',
      keyRequirements: ['Prepare materials.'],
      missingInformation: ['Recipient.'],
      potentialBlockers: ['Unclear next step.'],
      suggestedPriority: 'medium',
      priorityRationale: 'Rationale.',
      actionableSteps: [{title: 'Draft the email.', priority: 'medium', estimatedMinutes: 10}],
      recommendedNextAction: 'Draft the email.',
      deliverableLabel: 'Email',
      suggestedDeliverableType: 'internship-email',
    }),
    model: 'mock-sarvam',
  });
  const body = {rawInput: 'Apply for the data internship', category: 'Career'};
  const impossible = await runTaskAnalysis(body, modelOutput('2026-02-30'));
  assert.equal(impossible.possibleDeadline, null);
  const valid = await runTaskAnalysis(body, modelOutput('2026-04-15'));
  assert.equal(valid.possibleDeadline, '2026-04-15');
});

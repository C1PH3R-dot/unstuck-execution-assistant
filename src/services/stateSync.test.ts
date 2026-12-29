import assert from 'node:assert/strict';
import test from 'node:test';
import {
  MAX_ACTIVITY_ENTRIES,
  MAX_RESCUE_SESSIONS,
  compareVersions,
  mergeSyncedStates,
  parseAppState,
  type SyncedState,
} from './stateSync.ts';
import {ExecutionStatus} from '../types/execution.ts';
import type {ActivityEntry, Deliverable, RescueSessionRecord, Responsibility, Tombstone} from '../types/execution.ts';

function task(id: string, overrides: Partial<Responsibility> = {}): Responsibility {
  return {
    id,
    title: `Task ${id}`,
    description: 'd',
    category: 'Career',
    priority: 'medium',
    estimatedMinutes: 5,
    progress: 0,
    nextStep: 'next',
    deliverableLabel: 'Draft',
    attachments: [],
    status: ExecutionStatus.NotStarted,
    steps: [],
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    version: 1,
    writerId: 'tab-seed',
    ...overrides,
  } as Responsibility;
}

function deliverable(id: string, responsibilityId: string | null, overrides: Partial<Deliverable> = {}): Deliverable {
  return {
    id,
    responsibilityId,
    taskTitle: 'Parent',
    title: `Deliverable ${id}`,
    type: 'report-outline',
    content: 'c',
    origin: 'ai-draft',
    externallyCompleted: false,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    version: 1,
    writerId: 'tab-seed',
    providerLabel: 'test',
    ...overrides,
  } as Deliverable;
}

function activity(id: string, timestamp: string): ActivityEntry {
  return {id, kind: 'task_updated', message: `m-${id}`, timestamp};
}

function rescue(id: string, completedAt: string): RescueSessionRecord {
  return {id, taskTitle: `t-${id}`, likelyBlocker: 'b', actionCompleted: 'a', completedAt};
}

function state(overrides: Partial<SyncedState> = {}): SyncedState {
  return {
    tasks: [],
    deliverables: [],
    rescueSessions: [],
    activityLog: [],
    taskTombstones: [],
    deliverableTombstones: [],
    ...overrides,
  };
}

function ids(items: readonly {id: string}[]): string[] {
  return items.map((item) => item.id).sort();
}

test('independent task creation in two tabs is preserved in both merge orders', () => {
  const base = state({tasks: [task('X')]});
  const tabA = state({tasks: [task('X'), task('A', {version: 1, writerId: 'tab-a'})]});
  const tabB = state({tasks: [task('X'), task('B', {version: 1, writerId: 'tab-b'})]});
  const ab = mergeSyncedStates(tabA, tabB);
  const ba = mergeSyncedStates(tabB, tabA);
  assert.deepEqual(ids(ab.tasks), ['A', 'B', 'X']);
  assert.deepEqual(ab, ba, 'merge is order-independent');
  assert.deepEqual(mergeSyncedStates(ab, ab), ab, 'merge is idempotent');
  assert.equal(base.tasks.length, 1);
});

test('concurrent updates to different tasks both survive', () => {
  const left = state({tasks: [task('X', {title: 'X edited', version: 2, writerId: 'tab-a'}), task('Y')]});
  const right = state({tasks: [task('X'), task('Y', {progress: 50, version: 2, writerId: 'tab-b'})]});
  const merged = mergeSyncedStates(left, right);
  assert.equal(merged.tasks.find((t) => t.id === 'X')?.title, 'X edited');
  assert.equal(merged.tasks.find((t) => t.id === 'Y')?.progress, 50);
});

test('deleting a task also records deletion of its deliverables', () => {
  const tombstones: Tombstone[] = [{id: 'X', version: 2, writerId: 'tab-b', deletedAt: '2026-01-02T00:00:00.000Z'}];
  const merged = mergeSyncedStates(
    state({tasks: [task('X')], deliverables: [deliverable('D1', 'X')]}),
    state({taskTombstones: tombstones, deliverableTombstones: [{id: 'D1', version: 2, writerId: 'tab-b', deletedAt: '2026-01-02T00:00:00.000Z'}]}),
  );
  assert.deepEqual(merged.tasks, []);
  assert.deepEqual(merged.deliverables, []);
});

test('a stale snapshot cannot resurrect a deleted task', () => {
  const stale = state({tasks: [task('X')], deliverables: [deliverable('D1', 'X')]});
  const deleted = state({
    taskTombstones: [{id: 'X', version: 2, writerId: 'tab-b', deletedAt: '2026-01-02T00:00:00.000Z'}],
    deliverableTombstones: [{id: 'D1', version: 2, writerId: 'tab-b', deletedAt: '2026-01-02T00:00:00.000Z'}],
  });
  const merged = mergeSyncedStates(stale, deleted);
  assert.equal(merged.tasks.some((t) => t.id === 'X'), false);
  assert.equal(merged.deliverables.some((d) => d.id === 'D1'), false);
  assert.deepEqual(mergeSyncedStates(deleted, stale), merged, 'stale arriving first gives the same result');
});

test('a stale snapshot cannot resurrect a deleted deliverable on a live task', () => {
  const stale = state({tasks: [task('X')], deliverables: [deliverable('D1', 'X')]});
  const deletedDeliverable = state({
    tasks: [task('X')],
    deliverableTombstones: [{id: 'D1', version: 2, writerId: 'tab-b', deletedAt: '2026-01-02T00:00:00.000Z'}],
  });
  const merged = mergeSyncedStates(stale, deletedDeliverable);
  assert.deepEqual(merged.deliverables, []);
  assert.deepEqual(ids(merged.tasks), ['X'], 'the parent task itself is kept');
});

test('tombstones defeat higher-version edits in both merge orders', () => {
  const tombstone: Tombstone = {id: 'X', version: 2, writerId: 'tab-a', deletedAt: '2026-01-02T00:00:00.000Z'};
  const higherVersion = task('X', {version: 5, writerId: 'tab-z', title: 'Should stay deleted'});
  const ab = mergeSyncedStates(state({tasks: [higherVersion]}), state({taskTombstones: [tombstone]}));
  const ba = mergeSyncedStates(state({taskTombstones: [tombstone]}), state({tasks: [higherVersion]}));
  assert.deepEqual(ab.tasks, []);
  assert.deepEqual(ba, ab);
});

test('tombstones defeat equal-version concurrent edits even with higher writerId', () => {
  const taskTombstone: Tombstone = {id: 'X', version: 2, writerId: 'tab-a', deletedAt: '2026-01-02T00:00:00.000Z'};
  const concurrentTaskEdit = task('X', {version: 2, writerId: 'tab-z', title: 'Concurrent edit'});
  const delTombstone: Tombstone = {id: 'D1', version: 2, writerId: 'tab-a', deletedAt: '2026-01-02T00:00:00.000Z'};
  const concurrentDelEdit = deliverable('D1', 'Y', {version: 2, writerId: 'tab-z', title: 'Concurrent del edit'});

  const ab = mergeSyncedStates(
    state({tasks: [task('Y'), concurrentTaskEdit], deliverables: [concurrentDelEdit]}),
    state({tasks: [task('Y')], taskTombstones: [taskTombstone], deliverableTombstones: [delTombstone]}),
  );
  const ba = mergeSyncedStates(
    state({tasks: [task('Y')], taskTombstones: [taskTombstone], deliverableTombstones: [delTombstone]}),
    state({tasks: [task('Y'), concurrentTaskEdit], deliverables: [concurrentDelEdit]}),
  );

  assert.deepEqual(ids(ab.tasks), ['Y']);
  assert.deepEqual(ab.deliverables, []);
  assert.deepEqual(ba, ab);
});

test('task tombstone prevents linked deliverable resurrection even without a deliverable tombstone', () => {
  const taskTombstone: Tombstone = {id: 'X', version: 2, writerId: 'tab-a', deletedAt: '2026-01-02T00:00:00.000Z'};
  const editedTask = task('X', {version: 4, writerId: 'tab-z'});
  const orphanDeliverable = deliverable('D1', 'X', {version: 5, writerId: 'tab-z'});
  const ab = mergeSyncedStates(
    state({tasks: [editedTask], deliverables: [orphanDeliverable]}),
    state({taskTombstones: [taskTombstone]}),
  );
  const ba = mergeSyncedStates(
    state({taskTombstones: [taskTombstone]}),
    state({tasks: [editedTask], deliverables: [orphanDeliverable]}),
  );
  assert.deepEqual(ab.tasks, []);
  assert.deepEqual(ab.deliverables, []);
  assert.deepEqual(ba, ab);
});

test('same-entity conflicts resolve identically regardless of merge order', () => {
  const edit1 = task('X', {title: 'From A', version: 2, writerId: 'tab-a'});
  const edit2 = task('X', {title: 'From B', version: 2, writerId: 'tab-b'});
  const ab = mergeSyncedStates(state({tasks: [edit1]}), state({tasks: [edit2]}));
  const ba = mergeSyncedStates(state({tasks: [edit2]}), state({tasks: [edit1]}));
  assert.deepEqual(ab, ba);
  assert.equal(ab.tasks[0]?.title, 'From B', 'writerId tie-break: tab-b sorts after tab-a');
});

test('higher version wins over a later wall-clock timestamp', () => {
  const higherVersion = task('X', {title: 'v3', version: 3, writerId: 'tab-a', updatedAt: '2026-01-01T00:00:00.000Z'});
  const laterClock = task('X', {title: 'clock', version: 2, writerId: 'tab-b', updatedAt: '2026-01-09T00:00:00.000Z'});
  const merged = mergeSyncedStates(state({tasks: [laterClock]}), state({tasks: [higherVersion]}));
  assert.equal(merged.tasks[0]?.title, 'v3');
});

test('equal version and writer is a stable no-op', () => {
  const a = task('X', {title: 'same', version: 2, writerId: 'tab-a'});
  const b = task('X', {title: 'same', version: 2, writerId: 'tab-a'});
  assert.equal(compareVersions(a, b), 0);
  assert.deepEqual(mergeSyncedStates(state({tasks: [a]}), state({tasks: [b]})).tasks, [a]);
});

test('activity log is deduplicated, sorted newest first and capped at 60', () => {
  const left = Array.from({length: 45}, (_, i) => activity(`L${i}`, `2026-01-01T00:${String(i).padStart(2, '0')}:00.000Z`));
  const right = Array.from({length: 45}, (_, i) => activity(`R${i}`, `2026-01-02T00:${String(i).padStart(2, '0')}:00.000Z`));
  const merged = mergeSyncedStates(state({activityLog: left}), state({activityLog: [...right, left[0]]}));
  assert.equal(merged.activityLog.length, MAX_ACTIVITY_ENTRIES);
  assert.equal(new Set(merged.activityLog.map((e) => e.id)).size, merged.activityLog.length, 'no duplicate ids');
  assert.equal(merged.activityLog[0].id, 'R44', 'newest first');
  assert.ok(merged.activityLog.every((entry, index, all) => index === 0 || all[index - 1].timestamp >= entry.timestamp));
});

test('rescue sessions are deduplicated by id and capped at 40', () => {
  const left = Array.from({length: 30}, (_, i) => rescue(`L${i}`, `2026-01-01T00:${String(i).padStart(2, '0')}:00.000Z`));
  const right = Array.from({length: 30}, (_, i) => rescue(`R${i}`, `2026-01-02T00:${String(i).padStart(2, '0')}:00.000Z`));
  const merged = mergeSyncedStates(state({rescueSessions: left}), state({rescueSessions: [...right, left[0]]}));
  assert.equal(merged.rescueSessions.length, MAX_RESCUE_SESSIONS);
  assert.equal(new Set(merged.rescueSessions.map((s) => s.id)).size, merged.rescueSessions.length);
  assert.equal(merged.rescueSessions[0].id, 'R29');
});

test('tombstones are never discarded or limited', () => {
  const many: Tombstone[] = Array.from({length: 500}, (_, i) => ({
    id: `T${i}`,
    version: 2,
    writerId: 'tab-a',
    deletedAt: `2026-01-01T00:00:${String(i % 60).padStart(2, '0')}.000Z`,
  }));
  const merged = mergeSyncedStates(state({taskTombstones: many.slice(0, 250)}), state({taskTombstones: many.slice(250)}));
  assert.equal(merged.taskTombstones.length, 500);
});

test('parseAppState rejects malformed or invalid JSON without throwing', () => {
  assert.equal(parseAppState(null), null);
  assert.equal(parseAppState(''), null);
  assert.equal(parseAppState('{not json'), null);
  assert.equal(parseAppState('"just a string"'), null);
  assert.equal(parseAppState(JSON.stringify({tasks: 'nope'})), null);
  assert.equal(parseAppState(JSON.stringify({tasks: [{id: 1}]})), null);
});

test('parseAppState accepts valid state and defaults missing optional fields', () => {
  const parsed = parseAppState(JSON.stringify({tasks: [task('X')], updatedAt: '2026-01-01T00:00:00.000Z'}));
  assert.ok(parsed);
  assert.equal(parsed.tasks.length, 1);
  assert.deepEqual(parsed.deliverables, []);
  assert.deepEqual(parsed.taskTombstones, []);
  assert.deepEqual(parsed.deliverableTombstones, []);
});

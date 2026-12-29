import assert from "node:assert/strict";
import test from "node:test";
import {
  appStateReducer,
  type TasksAppAction,
  type TasksAppState,
} from "./useTasks.ts";
import { ExecutionStatus } from "../types/execution.ts";
import type {
  PersistedAppState,
  Responsibility,
  Deliverable,
} from "../types/execution.ts";
import {
  mergeSyncedStates,
  parseAppState,
  serializeSyncedState,
} from "../services/stateSync.ts";
import { SAMPLE_DELIVERABLES, SAMPLE_TASKS } from "../data/sampleTasks.ts";

const NOW = "2026-02-01T00:00:00.000Z";

function task(
  id: string,
  overrides: Partial<Responsibility> = {},
): Responsibility {
  return {
    id,
    title: `Task ${id}`,
    description: "d",
    category: "Career",
    priority: "medium",
    estimatedMinutes: 5,
    progress: 0,
    nextStep: "next",
    deliverableLabel: "Draft",
    attachments: [],
    status: ExecutionStatus.NotStarted,
    steps: [
      {
        id: `s-${id}`,
        title: "Step",
        completed: false,
        priority: "high",
        estimatedMinutes: 5,
      },
    ],
    createdAt: NOW,
    updatedAt: NOW,
    version: 1,
    writerId: "tab-seed",
    ...overrides,
  } as Responsibility;
}

function deliverable(id: string, responsibilityId: string): Deliverable {
  return {
    id,
    responsibilityId,
    taskTitle: "Parent",
    title: `Deliverable ${id}`,
    type: "report-outline",
    content: "c",
    origin: "ai-draft",
    externallyCompleted: false,
    createdAt: NOW,
    updatedAt: NOW,
    version: 1,
    writerId: "tab-seed",
    providerLabel: "test",
  } as Deliverable;
}

function emptyState(overrides: Partial<TasksAppState> = {}): TasksAppState {
  return {
    tasks: [],
    deliverables: [],
    rescueSessions: [],
    activityLog: [],
    taskTombstones: [],
    deliverableTombstones: [],
    writerId: "tab-local",
    ...overrides,
  };
}

function incomingFrom(state: Partial<PersistedAppState>): PersistedAppState {
  return {
    schemaVersion: 1,
    tasks: [],
    deliverables: [],
    rescueSessions: [],
    activityLog: [],
    taskTombstones: [],
    deliverableTombstones: [],
    updatedAt: NOW,
    ...state,
  } as PersistedAppState;
}

let sequence = 0;
function action(overrides: Record<string, unknown>): TasksAppAction {
  return {
    nowIso: NOW,
    activityId: `sync-act-${sequence++}`,
    ...overrides,
  } as TasksAppAction;
}

test("hydrating an incoming creation keeps the local task and adds the remote one", () => {
  const local = emptyState({
    tasks: [task("LOCAL", { version: 2, writerId: "tab-local" })],
  });
  const next = appStateReducer(local, {
    type: "state_hydrated",
    incoming: incomingFrom({
      tasks: [task("REMOTE", { version: 2, writerId: "tab-remote" })],
    }),
  });
  assert.deepEqual(
    next.tasks.map((t) => t.id),
    ["LOCAL", "REMOTE"].sort(),
  );
});

test("hydrating a snapshot that lacks a local task does not delete the local task", () => {
  const local = emptyState({
    tasks: [task("LOCAL", { version: 2, writerId: "tab-local" })],
  });
  const next = appStateReducer(local, {
    type: "state_hydrated",
    incoming: incomingFrom({ tasks: [] }),
  });
  assert.equal(
    next.tasks.some((t) => t.id === "LOCAL"),
    true,
    "absence from a snapshot is not deletion",
  );
});

test("a deleted task is removed from the reducer state and its deliverables are tombstoned", () => {
  const start = emptyState({
    tasks: [task("X")],
    deliverables: [deliverable("D1", "X")],
  });
  const deleted = appStateReducer(
    start,
    action({ type: "task_deleted", taskId: "X" }),
  );
  assert.equal(deleted.tasks.length, 0);
  assert.equal(deleted.deliverables.length, 0);
  assert.deepEqual(
    deleted.taskTombstones?.map((t) => t.id),
    ["X"],
  );
  assert.deepEqual(
    deleted.deliverableTombstones?.map((t) => t.id),
    ["D1"],
    "deliverable deletion is recorded",
  );
});

test("hydrating a stale snapshot does not resurrect a locally deleted task or deliverable", () => {
  const start = emptyState({
    tasks: [task("X")],
    deliverables: [deliverable("D1", "X")],
  });
  const deleted = appStateReducer(
    start,
    action({ type: "task_deleted", taskId: "X" }),
  );
  // Another tab still holds the pre-delete snapshot.
  const stale = incomingFrom({
    tasks: [task("X")],
    deliverables: [deliverable("D1", "X")],
  });
  const next = appStateReducer(deleted, {
    type: "state_hydrated",
    incoming: stale,
  });
  assert.equal(
    next.tasks.some((t) => t.id === "X"),
    false,
  );
  assert.equal(
    next.deliverables.some((d) => d.id === "D1"),
    false,
  );
});

test("hydrating a remote deletion removes the task here", () => {
  const local = emptyState({ tasks: [task("X"), task("Y")] });
  const remoteDeletion = incomingFrom({
    tasks: [task("Y")],
    taskTombstones: [
      { id: "X", version: 2, writerId: "tab-remote", deletedAt: NOW },
    ],
  });
  const next = appStateReducer(local, {
    type: "state_hydrated",
    incoming: remoteDeletion,
  });
  assert.deepEqual(
    next.tasks.map((t) => t.id),
    ["Y"],
  );
});

test("ordinary edits bump the entity version and stamp the writer", () => {
  const start = emptyState({
    tasks: [task("X", { version: 4, writerId: "tab-old" })],
  });
  const edited = appStateReducer(
    start,
    action({ type: "task_updated", taskId: "X", patch: { title: "Renamed" } }),
  );
  assert.equal(edited.tasks[0].version, 5);
  assert.equal(edited.tasks[0].writerId, "tab-local");
});

test("hydrating the same snapshot twice is idempotent and does not change state", () => {
  const start = emptyState({
    tasks: [task("LOCAL", { version: 2, writerId: "tab-local" })],
  });
  const incoming = incomingFrom({
    tasks: [task("REMOTE", { version: 2, writerId: "tab-remote" })],
  });
  const once = appStateReducer(start, { type: "state_hydrated", incoming });
  const twice = appStateReducer(once, { type: "state_hydrated", incoming });
  assert.equal(
    serializeSyncedState(twice as never),
    serializeSyncedState(once as never),
  );
});

test("the listener-recorded echo payload matches the reducer state it hydrates into", () => {
  // The storage listener records serializeSyncedState(merged) before dispatching. The persist
  // effect then serializes the reducer's state. Equality here means no write-back occurs.
  const start = emptyState({
    tasks: [task("LOCAL", { version: 2, writerId: "tab-local" })],
  });
  const incoming = incomingFrom({
    tasks: [task("REMOTE", { version: 2, writerId: "tab-remote" })],
  });
  const hydrated = appStateReducer(start, { type: "state_hydrated", incoming });
  const recorded = mergeSyncedStates(
    {
      tasks: start.tasks,
      deliverables: start.deliverables,
      rescueSessions: start.rescueSessions,
      activityLog: start.activityLog,
      taskTombstones: start.taskTombstones ?? [],
      deliverableTombstones: start.deliverableTombstones ?? [],
    },
    {
      tasks: incoming.tasks,
      deliverables: incoming.deliverables,
      rescueSessions: incoming.rescueSessions,
      activityLog: incoming.activityLog,
      taskTombstones: incoming.taskTombstones ?? [],
      deliverableTombstones: incoming.deliverableTombstones ?? [],
    },
  );
  assert.equal(serializeSyncedState(hydrated as never), serializeSyncedState(recorded));
});

test("hydration preserves the local writer identity", () => {
  const start = emptyState({ writerId: "tab-local" });
  const next = appStateReducer(start, {
    type: "state_hydrated",
    incoming: incomingFrom({}),
  });
  assert.equal(next.writerId, "tab-local");
});

test("reset_all preserves writerId and subsequent mutations do not stamp empty writerId", () => {
  const start = emptyState({
    tasks: [task("X", { version: 3, writerId: "tab-local" })],
    writerId: "tab-local",
  });
  const reset = appStateReducer(start, { type: "reset_all" });
  assert.equal(reset.writerId, "tab-local");

  const firstTask = reset.tasks[0];
  assert.ok(firstTask);
  const edited = appStateReducer(
    reset,
    action({
      type: "task_updated",
      taskId: firstTask.id,
      patch: { title: "After reset" },
    }),
  );
  const updated = edited.tasks.find((t) => t.id === firstTask.id);
  assert.equal(updated?.writerId, "tab-local");
  assert.notEqual(updated?.writerId, "");
});

test("renaming a task bumps version and stamps writerId on changed linked deliverables while preserving other fields", () => {
  const start = emptyState({
    tasks: [task("X", { version: 2, writerId: "tab-old" })],
    deliverables: [
      {
        ...deliverable("D1", "X"),
        taskTitle: "Task X",
        content: "Keep me",
        externalNote: "Submitted",
        version: 3,
        writerId: "tab-old",
      },
      {
        ...deliverable("D2", "Y"),
        taskTitle: "Other task",
        version: 5,
        writerId: "tab-other",
      },
    ],
  });
  const renamed = appStateReducer(
    start,
    action({ type: "task_updated", taskId: "X", patch: { title: "Renamed X" } }),
  );
  const d1 = renamed.deliverables.find((d) => d.id === "D1");
  const d2 = renamed.deliverables.find((d) => d.id === "D2");
  assert.equal(d1?.taskTitle, "Renamed X");
  assert.equal(d1?.version, 4);
  assert.equal(d1?.writerId, "tab-local");
  assert.equal(d1?.content, "Keep me");
  assert.equal(d1?.externalNote, "Submitted");
  assert.equal(d2?.version, 5);
  assert.equal(d2?.writerId, "tab-other");
});

test("task_created and deliverable_created stamp missing version metadata without double-bumping already-stamped entities", () => {
  const unstampedTask = { ...task("T1") };
  delete unstampedTask.version;
  delete unstampedTask.writerId;

  const afterTask = appStateReducer(
    emptyState(),
    action({ type: "task_created", task: unstampedTask }),
  );
  assert.equal(afterTask.tasks[0].version, 1);
  assert.equal(afterTask.tasks[0].writerId, "tab-local");

  const prestampedTask = task("T2", { version: 1, writerId: "tab-origin" });
  const afterPrestampedTask = appStateReducer(
    afterTask,
    action({ type: "task_created", task: prestampedTask }),
  );
  const t2 = afterPrestampedTask.tasks.find((t) => t.id === "T2");
  assert.equal(t2?.version, 1);
  assert.equal(t2?.writerId, "tab-origin");

  const unstampedDeliverable = { ...deliverable("D1", "T1") };
  delete unstampedDeliverable.version;
  delete unstampedDeliverable.writerId;

  const afterDeliverable = appStateReducer(
    afterTask,
    action({
      type: "deliverable_created",
      deliverable: unstampedDeliverable,
      taskTitle: "Task T1",
    }),
  );
  assert.equal(afterDeliverable.deliverables[0].version, 1);
  assert.equal(afterDeliverable.deliverables[0].writerId, "tab-local");

  const prestampedDeliverable = {
    ...deliverable("D2", "T1"),
    version: 1,
    writerId: "tab-origin",
  };
  const afterPrestampedDeliverable = appStateReducer(
    afterDeliverable,
    action({
      type: "deliverable_created",
      deliverable: prestampedDeliverable,
      taskTitle: "Task T1",
    }),
  );
  const d2 = afterPrestampedDeliverable.deliverables.find((d) => d.id === "D2");
  assert.equal(d2?.version, 1);
  assert.equal(d2?.writerId, "tab-origin");
});

test("every remaining task and deliverable mutation branch stamps version and writerId", () => {
  const start = emptyState({
    tasks: [task("X", { version: 1, writerId: "tab-old" })],
    deliverables: [
      { ...deliverable("D1", "X"), version: 1, writerId: "tab-old" },
    ],
  });

  const statusChanged = appStateReducer(
    start,
    action({
      type: "task_status_changed",
      taskId: "X",
      nextStatus: ExecutionStatus.WaitingForInfo,
    }),
  );
  assert.equal(statusChanged.tasks[0].version, 2);
  assert.equal(statusChanged.tasks[0].writerId, "tab-local");

  const stepToggled = appStateReducer(
    statusChanged,
    action({ type: "action_step_toggled", taskId: "X", stepId: "s-X" }),
  );
  assert.equal(stepToggled.tasks[0].version, 3);
  assert.equal(stepToggled.tasks[0].writerId, "tab-local");

  const stepAdded = appStateReducer(
    stepToggled,
    action({
      type: "action_step_added",
      taskId: "X",
      step: {
        id: "s-X-2",
        title: "Second",
        completed: false,
        priority: "medium",
        estimatedMinutes: 5,
      },
    }),
  );
  assert.equal(stepAdded.tasks[0].version, 4);
  assert.equal(stepAdded.tasks[0].writerId, "tab-local");

  const delUpdated = appStateReducer(
    stepAdded,
    action({
      type: "deliverable_updated",
      deliverableId: "D1",
      patch: { content: "Updated content" },
    }),
  );
  assert.equal(delUpdated.deliverables[0].version, 2);
  assert.equal(delUpdated.deliverables[0].writerId, "tab-local");

  const rescueDel = { ...deliverable("D-rescue", "X") };
  delete rescueDel.version;
  delete rescueDel.writerId;
  const rescued = appStateReducer(
    delUpdated,
    action({
      type: "rescue_sprint_completed",
      deliverable: rescueDel,
      session: {
        id: "rs-1",
        taskId: "X",
        taskTitle: "Task X",
        likelyBlocker: "blocker",
        actionCompleted: "action",
        deliverableId: "D-rescue",
        completedAt: NOW,
      },
      linkedTaskId: "X",
      targetStepId: "s-X-2",
    }),
  );
  assert.equal(rescued.tasks[0].version, 5);
  assert.equal(rescued.tasks[0].writerId, "tab-local");
  const createdRescueDel = rescued.deliverables.find((d) => d.id === "D-rescue");
  assert.equal(createdRescueDel?.version, 1);
  assert.equal(createdRescueDel?.writerId, "tab-local");

  const deleted = appStateReducer(
    rescued,
    action({ type: "task_deleted", taskId: "X", writerId: "tab-local" }),
  );
  assert.equal(deleted.taskTombstones?.[0].version, 6);
  assert.equal(deleted.taskTombstones?.[0].writerId, "tab-local");
  assert.equal(
    deleted.deliverableTombstones?.find((t) => t.id === "D1")?.version,
    3,
  );
  assert.equal(
    deleted.deliverableTombstones?.find((t) => t.id === "D-rescue")?.version,
    2,
  );
});

test("no-op and duplicate actions do not increment versions", () => {
  const start = emptyState({
    tasks: [task("X", { version: 2, writerId: "tab-old" })],
    deliverables: [
      { ...deliverable("D1", "X"), taskTitle: "Task X", version: 2, writerId: "tab-old" },
    ],
  });

  const noopTask = appStateReducer(
    start,
    action({ type: "task_updated", taskId: "X", patch: { title: "Task X" } }),
  );
  assert.equal(noopTask, start);

  const dupTaskUpdate = action({
    type: "task_updated",
    taskId: "X",
    patch: { title: "Once" },
    activityId: "dup-task-act",
  });
  const onceTask = appStateReducer(start, dupTaskUpdate);
  const twiceTask = appStateReducer(onceTask, dupTaskUpdate);
  assert.equal(twiceTask, onceTask);
  assert.equal(twiceTask.tasks[0].version, 3);

  const dupDelUpdate = action({
    type: "deliverable_updated",
    deliverableId: "D1",
    patch: { content: "Once" },
    activityId: "dup-del-act",
  });
  const onceDel = appStateReducer(start, dupDelUpdate);
  const twiceDel = appStateReducer(onceDel, dupDelUpdate);
  assert.equal(twiceDel, onceDel);
  assert.equal(twiceDel.deliverables[0].version, 3);

  const noopDel = appStateReducer(
    start,
    action({ type: "deliverable_updated", deliverableId: "D1", patch: { content: "c" } }),
  );
  assert.equal(noopDel, start);
});

test("back-to-back remote hydrations preserve both remote updates and match chained echo payload", () => {
  const start = emptyState({
    tasks: [task("LOCAL", { version: 1, writerId: "tab-local" })],
  });
  const r1 = incomingFrom({
    tasks: [task("R1", { version: 1, writerId: "tab-r1" })],
  });
  const r2 = incomingFrom({
    tasks: [task("R2", { version: 1, writerId: "tab-r2" })],
  });

  // Simulates onStorage advancing syncedStateRef with each merged snapshot before commit.
  const asSynced = (s: TasksAppState | PersistedAppState) => ({
    tasks: s.tasks,
    deliverables: s.deliverables,
    rescueSessions: s.rescueSessions,
    activityLog: s.activityLog,
    taskTombstones: s.taskTombstones ?? [],
    deliverableTombstones: s.deliverableTombstones ?? [],
  });
  const chained1 = mergeSyncedStates(asSynced(start), asSynced(r1));
  const chained2 = mergeSyncedStates(chained1, asSynced(r2));

  // React processes both queued state_hydrated actions in order.
  const afterR1 = appStateReducer(start, { type: "state_hydrated", incoming: r1 });
  const afterR2 = appStateReducer(afterR1, { type: "state_hydrated", incoming: r2 });

  assert.deepEqual(
    afterR2.tasks.map((t) => t.id),
    ["LOCAL", "R1", "R2"],
  );
  assert.equal(serializeSyncedState(afterR2 as never), serializeSyncedState(chained2));
});

test("pending local update survives an incoming storage event and still triggers persistence", () => {
  const start = emptyState({
    tasks: [task("LOCAL", { version: 1, writerId: "tab-local" })],
  });
  const remote = incomingFrom({
    tasks: [task("REMOTE", { version: 1, writerId: "tab-remote" })],
  });

  // onStorage merges against committed state (before pending local action commits).
  const recordedEcho = mergeSyncedStates(
    {
      tasks: start.tasks,
      deliverables: start.deliverables,
      rescueSessions: start.rescueSessions,
      activityLog: start.activityLog,
      taskTombstones: start.taskTombstones ?? [],
      deliverableTombstones: start.deliverableTombstones ?? [],
    },
    {
      tasks: remote.tasks,
      deliverables: remote.deliverables,
      rescueSessions: remote.rescueSessions,
      activityLog: remote.activityLog,
      taskTombstones: remote.taskTombstones ?? [],
      deliverableTombstones: remote.deliverableTombstones ?? [],
    },
  );

  // React commits the pending local edit first, then the queued hydration.
  const afterLocal = appStateReducer(
    start,
    action({
      type: "task_updated",
      taskId: "LOCAL",
      patch: { title: "Local Pending Edit" },
    }),
  );
  const committed = appStateReducer(afterLocal, {
    type: "state_hydrated",
    incoming: remote,
  });

  assert.equal(
    committed.tasks.find((t) => t.id === "LOCAL")?.title,
    "Local Pending Edit",
  );
  assert.ok(committed.tasks.some((t) => t.id === "REMOTE"));
  assert.notEqual(
    serializeSyncedState(committed as never),
    serializeSyncedState(recordedEcho),
    "committed state differs from pre-edit echo payload so persist effect saves it",
  );
});

test("reset_all does not reintroduce tombstoned sample tasks or linked deliverables", () => {
  const start = emptyState({
    tasks: [...SAMPLE_TASKS],
    deliverables: [...SAMPLE_DELIVERABLES],
    writerId: "tab-local",
  });

  // Delete sample task-1 (which owns sample del-1).
  const afterDelete = appStateReducer(
    start,
    action({ type: "task_deleted", taskId: "task-1", writerId: "tab-local" }),
  );
  assert.equal(afterDelete.tasks.some((t) => t.id === "task-1"), false);
  assert.equal(afterDelete.deliverables.some((d) => d.id === "del-1"), false);

  // Run reset_all: deleted sample records must stay absent immediately, non-deleted remain.
  const afterReset = appStateReducer(afterDelete, { type: "reset_all" });
  assert.equal(afterReset.writerId, "tab-local");
  assert.equal(afterReset.tasks.some((t) => t.id === "task-1"), false);
  assert.equal(afterReset.deliverables.some((d) => d.id === "del-1"), false);
  assert.deepEqual(
    afterReset.tasks.map((t) => t.id).sort(),
    SAMPLE_TASKS.filter((t) => t.id !== "task-1").map((t) => t.id).sort(),
  );
  assert.deepEqual(
    afterReset.deliverables.map((d) => d.id).sort(),
    SAMPLE_DELIVERABLES.filter((d) => d.id !== "del-1").map((d) => d.id).sort(),
  );

  // Serialized payload (what gets persisted) contains no live tombstoned IDs, and reload matches.
  const persistedJson = serializeSyncedState(afterReset as never);
  const reloaded = parseAppState(persistedJson);
  assert.ok(reloaded);
  assert.equal(reloaded.tasks.some((t) => t.id === "task-1"), false);
  assert.equal(reloaded.deliverables.some((d) => d.id === "del-1"), false);
  assert.deepEqual(
    reloaded.taskTombstones?.map((t) => t.id),
    ["task-1"],
  );
  assert.deepEqual(
    reloaded.deliverableTombstones?.map((t) => t.id),
    ["del-1"],
  );

  // Cross-tab merge with a stale tab holding all sample records keeps the same result in both orders.
  const staleTab = {
    tasks: [...SAMPLE_TASKS],
    deliverables: [...SAMPLE_DELIVERABLES],
    rescueSessions: [],
    activityLog: [],
    taskTombstones: [],
    deliverableTombstones: [],
  };
  const resetSynced = {
    tasks: afterReset.tasks,
    deliverables: afterReset.deliverables,
    rescueSessions: afterReset.rescueSessions,
    activityLog: afterReset.activityLog,
    taskTombstones: afterReset.taskTombstones ?? [],
    deliverableTombstones: afterReset.deliverableTombstones ?? [],
  };
  const mergedAB = mergeSyncedStates(resetSynced, staleTab);
  const mergedBA = mergeSyncedStates(staleTab, resetSynced);
  assert.deepEqual(mergedAB.tasks.map((t) => t.id), afterReset.tasks.map((t) => t.id).sort());
  assert.deepEqual(mergedAB.deliverables.map((d) => d.id), afterReset.deliverables.map((d) => d.id).sort());
  assert.deepEqual(mergedBA, mergedAB);
});

test("reset_all filters sample deliverables against deliverable tombstones and parent task tombstones independently", () => {
  // Parent task-1 tombstoned without a del-1 tombstone -> del-1 must still be excluded.
  // Deliverable del-2 tombstoned while parent task-4 is live -> del-2 excluded, task-4 kept.
  const start = emptyState({
    taskTombstones: [{ id: "task-1", version: 2, writerId: "tab-other", deletedAt: NOW }],
    deliverableTombstones: [{ id: "del-2", version: 2, writerId: "tab-other", deletedAt: NOW }],
    writerId: "tab-local",
  });
  const afterReset = appStateReducer(start, { type: "reset_all" });
  assert.equal(afterReset.tasks.some((t) => t.id === "task-1"), false);
  assert.equal(afterReset.tasks.some((t) => t.id === "task-4"), true);
  assert.equal(afterReset.deliverables.some((d) => d.id === "del-1"), false);
  assert.equal(afterReset.deliverables.some((d) => d.id === "del-2"), false);
});

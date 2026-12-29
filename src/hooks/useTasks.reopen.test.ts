import assert from "node:assert/strict";
import test from "node:test";
import {
  appStateReducer,
  type TasksAppAction,
  type TasksAppState,
} from "./useTasks.ts";
import { ExecutionStatus } from "../types/execution.ts";
import { loadAppState, STATE_STORAGE_KEY } from "../services/storage.ts";
import type { Responsibility } from "../types/execution.ts";

const STEP_ID = "step-reopen";

function makeTask(): Responsibility {
  return {
    id: "task-reopen",
    title: "Reopen regression",
    description: "Checks reopening after the activity log is capped.",
    category: "Career",
    priority: "medium",
    estimatedMinutes: 10,
    progress: 0,
    nextStep: "Check the first action",
    deliverableLabel: "Email",
    attachments: [],
    status: ExecutionStatus.NotStarted,
    steps: [
      {
        id: STEP_ID,
        title: "Check the first action",
        completed: false,
        priority: "high",
        estimatedMinutes: 5,
      },
      {
        id: "step-other",
        title: "Second action",
        completed: false,
        priority: "medium",
        estimatedMinutes: 5,
      },
    ],
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  } as Responsibility;
}

function makeActionFactory() {
  let sequence = 0;
  return (
    overrides: Record<string, unknown>,
    nowIso = "2026-01-02T00:00:00.000Z",
  ) =>
    ({
      nowIso,
      activityId: `act-${sequence++}`,
      ...overrides,
    }) as TasksAppAction;
}

test("reopening a completed step works after the confirmation entry is evicted from the capped log", () => {
  const action = makeActionFactory();
  let state: TasksAppState = {
    tasks: [makeTask()],
    deliverables: [],
    rescueSessions: [],
    activityLog: [],
  };

  // 1. Complete both steps, then confirm the parent task.
  state = appStateReducer(
    state,
    action(
      { type: "action_step_toggled", taskId: "task-reopen", stepId: STEP_ID },
      "2026-01-02T08:00:00.000Z",
    ),
  );
  state = appStateReducer(
    state,
    action(
      {
        type: "action_step_toggled",
        taskId: "task-reopen",
        stepId: "step-other",
      },
      "2026-01-02T08:01:00.000Z",
    ),
  );
  state = appStateReducer(
    state,
    action({
      type: "task_status_changed",
      taskId: "task-reopen",
      nextStatus: ExecutionStatus.Completed,
      confirmedCompleted: true,
      nowIso: "2026-01-02T09:00:00.000Z",
    }),
  );
  const confirmedTask = state.tasks[0];
  assert.equal(confirmedTask.status, ExecutionStatus.Completed);
  assert.equal(confirmedTask.completedAt, "2026-01-02T09:00:00.000Z");
  assert.equal(confirmedTask.steps[0].completedAt, "2026-01-02T08:00:00.000Z");

  // 2. Push more than 60 later events so the confirmation entry is evicted.
  for (let index = 0; index < 65; index++) {
    state = appStateReducer(
      state,
      action(
        {
          type: "task_updated",
          taskId: "task-reopen",
          patch: { title: `Renamed ${index}` },
        },
        `2026-01-03T00:${String(index % 60).padStart(2, "0")}:00.000Z`,
      ),
    );
  }
  assert.equal(state.activityLog.length, 60, "log is capped at 60 entries");
  assert.equal(
    state.activityLog.some((entry) =>
      entry.message.startsWith("Confirmed completion"),
    ),
    false,
    "confirmation entry has been evicted",
  );

  // 3. Reopen the completed step. Previously this silently returned the state unchanged.
  const reopened = appStateReducer(
    state,
    action(
      { type: "action_step_toggled", taskId: "task-reopen", stepId: STEP_ID },
      "2026-01-04T10:00:00.000Z",
    ),
  );
  assert.notEqual(reopened, state, "reopen must produce a new state");
  const reopenedTask = reopened.tasks[0];
  const reopenedStep = reopenedTask.steps.find((step) => step.id === STEP_ID);
  assert.equal(reopenedStep?.completed, false);
  assert.equal(
    reopenedStep?.completedAt,
    undefined,
    "reopened step clears its completion timestamp",
  );
  assert.equal(
    reopenedTask.status,
    ExecutionStatus.InProgress,
    "parent leaves Completed when a step is reopened",
  );
  assert.equal(
    reopenedTask.completedAt,
    undefined,
    "parent completion timestamp is cleared",
  );
  assert.equal(
    reopenedTask.progress,
    50,
    "progress reflects one of two steps done",
  );
  assert.equal(reopenedTask.nextStep, "Check the first action");
  assert.equal(reopenedTask.updatedAt, "2026-01-04T10:00:00.000Z");
  assert.equal(
    reopened.activityLog[0].kind,
    "action_reopened",
    "reopen is logged",
  );

  // 4. Completing the step again works and keeps the task in progress until confirmed.
  const completedAgain = appStateReducer(
    reopened,
    action(
      { type: "action_step_toggled", taskId: "task-reopen", stepId: STEP_ID },
      "2026-01-04T10:05:00.000Z",
    ),
  );
  const completedAgainTask = completedAgain.tasks[0];
  assert.equal(
    completedAgainTask.steps.find((step) => step.id === STEP_ID)?.completedAt,
    "2026-01-04T10:05:00.000Z",
  );
  assert.equal(
    completedAgainTask.status,
    ExecutionStatus.InProgress,
    "completing a step never auto-completes the parent",
  );
});

test("toggling a step on a confirmed task reopens the parent only when other steps are open", () => {
  const action = makeActionFactory();
  const task = makeTask();
  task.steps = [
    {
      id: STEP_ID,
      title: "Only action",
      completed: true,
      completedAt: "2026-01-02T08:00:00.000Z",
      priority: "high",
      estimatedMinutes: 5,
    },
    {id: "step-other", title: "Second action", completed: true, completedAt: "2026-01-02T08:01:00.000Z", priority: "medium", estimatedMinutes: 5},
  ];
  task.status = ExecutionStatus.Completed;
  task.completedAt = "2026-01-02T09:00:00.000Z";
  task.progress = 100;
  const state: TasksAppState = {
    tasks: [task],
    deliverables: [],
    rescueSessions: [],
    activityLog: [],
  };

  // Reopening one step of a confirmed task moves the parent to InProgress.
  const reopened = appStateReducer(
    state,
    action(
      { type: "action_step_toggled", taskId: task.id, stepId: STEP_ID },
      "2026-01-03T00:00:00.000Z",
    ),
  );
  assert.equal(reopened.tasks[0].steps[0].completed, false);
  assert.equal(reopened.tasks[0].status, ExecutionStatus.InProgress);
  assert.equal(reopened.tasks[0].completedAt, undefined);
  assert.equal(reopened.tasks[0].progress, 50);

  // Re-checking the last open step keeps the parent InProgress until confirmed again.
  const rechecked = appStateReducer(
    reopened,
    action(
      { type: "action_step_toggled", taskId: task.id, stepId: STEP_ID },
      "2026-01-03T00:05:00.000Z",
    ),
  );
  assert.equal(rechecked.tasks[0].steps[0].completed, true);
  assert.equal(rechecked.tasks[0].status, ExecutionStatus.InProgress);

  // A duplicate dispatch with the same activityId must not change anything.
  const first = action(
    { type: "action_step_toggled", taskId: task.id, stepId: STEP_ID },
    "2026-01-03T00:10:00.000Z",
  );
  const once = appStateReducer(state, first);
  assert.equal(appStateReducer(once, first), once, "duplicate event is ignored");
});

test("reopening the only completed step after confirmation and log eviction moves the parent to InProgress", () => {
  const action = makeActionFactory();
  const task = makeTask();
  task.steps = [
    {
      id: STEP_ID,
      title: "Only action",
      completed: false,
      priority: "high",
      estimatedMinutes: 5,
    },
  ];
  const state: TasksAppState = {
    tasks: [task],
    deliverables: [],
    rescueSessions: [],
    activityLog: [],
  };
  const completed = appStateReducer(
    state,
    action({ type: "action_step_toggled", taskId: task.id, stepId: STEP_ID }),
  );
  const confirmed = appStateReducer(
    completed,
    action({
      type: "task_status_changed",
      taskId: task.id,
      nextStatus: ExecutionStatus.Completed,
      confirmedCompleted: true,
    }),
  );
  assert.equal(confirmed.tasks[0].status, ExecutionStatus.Completed);

  // Filler events evict the confirmation entry before the reopen.
  let filler = confirmed;
  for (let index = 0; index < 65; index++) {
    filler = appStateReducer(
      filler,
      action({
        type: "task_updated",
        taskId: task.id,
        patch: { title: `Title ${index}` },
      }),
    );
  }
  const reopened = appStateReducer(
    filler,
    action({ type: "action_step_toggled", taskId: task.id, stepId: STEP_ID }),
  );
  assert.equal(reopened.tasks[0].steps[0].completed, false);
  assert.equal(reopened.tasks[0].status, ExecutionStatus.InProgress);
});

test("legacy confirmed tasks saved without a task-level completedAt can still reopen a step", () => {
  // Older builds could persist status Completed without completedAt. The loader does not
  // require it, so this record must survive a round trip and still be reopenable.
  const values = new Map<string, string>();
  const previousWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: {
      localStorage: {
        getItem: (key: string) => values.get(key) ?? null,
        setItem: (key: string, value: string) => {
          values.set(key, value);
        },
        removeItem: (key: string) => {
          values.delete(key);
        },
      },
    },
  });

  try {
    const legacy = {
      ...makeTask(),
      status: ExecutionStatus.Completed,
      progress: 100,
      steps: [
        {
          id: STEP_ID,
          title: "Legacy action",
          completed: true,
          priority: "high" as const,
          estimatedMinutes: 5,
        },
      ],
    } as Responsibility;
    values.set(
      STATE_STORAGE_KEY,
      JSON.stringify({
        schemaVersion: 1,
        tasks: [legacy],
        deliverables: [],
        rescueSessions: [],
        activityLog: [],
        updatedAt: "2026-01-01T00:00:00.000Z",
      }),
    );

    const loaded = loadAppState();
    assert.equal(loaded.recoveredFromCorruption, false, "legacy record is not treated as corrupt");
    assert.ok(loaded.state, "legacy record loads");
    const loadedTask = loaded.state.tasks[0];
    assert.equal(loadedTask.status, ExecutionStatus.Completed);
    assert.equal(loadedTask.completedAt, undefined, "legacy record has no task-level completedAt");
    assert.deepEqual(
      loadedTask.steps,
      legacy.steps,
      "legacy task retains its original steps after loadAppState",
    );

    const reopened = appStateReducer(
      {
        tasks: loaded.state.tasks,
        deliverables: [],
        rescueSessions: [],
        activityLog: [],
      },
      {
        type: "action_step_toggled",
        taskId: legacy.id,
        stepId: STEP_ID,
        nowIso: "2026-02-01T00:00:00.000Z",
        activityId: "legacy-reopen",
      },
    );
    const reopenedTask = reopened.tasks[0];
    assert.equal(reopenedTask.steps[0].completed, false, "legacy step reopens");
    assert.equal(
      reopenedTask.steps[0].completedAt,
      undefined,
      "reopened legacy step has no completion timestamp",
    );
    assert.equal(reopenedTask.status, ExecutionStatus.InProgress, "parent is no longer stuck Completed");
    assert.equal(reopenedTask.progress, 0);
    assert.equal(
      reopenedTask.completedAt,
      undefined,
      "reopened legacy task has no completion timestamp",
    );
    assert.equal(reopened.activityLog[0].kind, "action_reopened");

    // Accepted legacy behaviour: a previously Completed task without completedAt stays
    // confirmed when its last open step is checked. No historical timestamp is invented
    // for the task; completedAt remains undefined in that case.
    const legacyOpenStep = {
      ...legacy,
      steps: [
        {id: "legacy-open", title: "Open legacy action", completed: false, priority: "high" as const, estimatedMinutes: 5},
      ],
    } as Responsibility;
    const checked = appStateReducer(
      {tasks: [legacyOpenStep], deliverables: [], rescueSessions: [], activityLog: []},
      {
        type: "action_step_toggled",
        taskId: legacyOpenStep.id,
        stepId: "legacy-open",
        nowIso: "2026-02-01T00:05:00.000Z",
        activityId: "legacy-check",
      },
    );
    assert.equal(checked.tasks[0].steps[0].completed, true);
    assert.equal(checked.tasks[0].status, ExecutionStatus.Completed);
    assert.equal(checked.tasks[0].completedAt, undefined, "no historical timestamp is invented");
  } finally {
    if (previousWindow) Object.defineProperty(globalThis, "window", previousWindow);
    else Reflect.deleteProperty(globalThis, "window");
  }
});

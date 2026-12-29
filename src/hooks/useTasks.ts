import {useCallback, useEffect, useMemo, useReducer, useRef, useState} from 'react';
import {SAMPLE_ACTIVITY, SAMPLE_DELIVERABLES, SAMPLE_TASKS} from '../data';
import {
  clearAppState,
  createStructuredTask,
  generateDeliverableDraft,
  loadAppState,
  saveAppState,
} from '../services';
import {ExecutionStatus, STATUS_LABELS} from '../types';
import type {
  ActivityEntry,
  CreateTaskInput,
  Deliverable,
  DeliverableType,
  ExecutionStep,
  InternshipCvAnalysis,
  PersistedAppState,
  RescuePlan,
  RescueSessionRecord,
  Responsibility,
  TaskCategory,
  TaskPriority,
  Tombstone,
} from '../types';
import {
  entityVersion,
  mergeSyncedStates,
  mergeTombstones,
  parseAppState,
  serializeSyncedState,
  type SyncedState,
} from '../services/stateSync';
import {STATE_STORAGE_KEY} from '../services/storage';

function createId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function createWriterId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `tab-${crypto.randomUUID()}`;
  }
  return `tab-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/** Stamps a changed entity with the next version and the writer that made the change. */
function stamp<T extends {version?: number; writerId?: string}>(
  previous: {version?: number},
  next: T,
  writerId: string
): T {
  return {...next, version: entityVersion(previous) + 1, writerId};
}

/** Ensures a newly created entity has initial version metadata without double-bumping already-stamped entities. */
function ensureInitialStamp<T extends {version?: number; writerId?: string}>(
  entity: T,
  writerId: string
): T {
  const version = entityVersion(entity);
  if (version >= 1 && entity.writerId) {
    return entity;
  }
  return {
    ...entity,
    version: version >= 1 ? version : 1,
    writerId: entity.writerId || writerId,
  };
}

function computeProgress(steps: readonly ExecutionStep[], currentStatus: ExecutionStatus): number {
  if (currentStatus === ExecutionStatus.Completed) {
    return 100;
  }
  if (steps.length === 0) {
    return 0;
  }
  const done = steps.filter((step) => step.completed).length;
  return Math.round((done / steps.length) * 100);
}

function buildActivity(
  id: string,
  kind: ActivityEntry['kind'],
  message: string,
  timestamp: string,
  meta?: {taskId?: string; deliverableId?: string}
): ActivityEntry {
  return {
    id,
    kind,
    message,
    taskId: meta?.taskId,
    deliverableId: meta?.deliverableId,
    timestamp,
  };
}

function prependActivity(
  activityLog: readonly ActivityEntry[],
  entry: ActivityEntry
): ActivityEntry[] {
  if (activityLog.some((item) => item.id === entry.id)) {
    return [...activityLog];
  }
  return [entry, ...activityLog].slice(0, 60);
}

export interface TasksAppState {
  tasks: Responsibility[];
  deliverables: Deliverable[];
  rescueSessions: RescueSessionRecord[];
  activityLog: ActivityEntry[];
  taskTombstones?: Tombstone[];
  deliverableTombstones?: Tombstone[];
  /** This tab's stable identity, stamped on every entity it changes. */
  writerId?: string;
}

export interface UpdateTaskPatch {
  title?: string;
  description?: string;
  category?: TaskCategory;
  deadline?: string | undefined;
  priority?: TaskPriority;
  appendSteps?: ExecutionStep[];
  internshipCvAnalysis?: InternshipCvAnalysis;
}

export interface UpdateDeliverablePatch {
  title?: string;
  content?: string;
  externallyCompleted?: boolean;
  externalNote?: string;
}

export type TasksAppAction =
  | {type: 'task_created'; task: Responsibility; nowIso: string; activityId: string}
  | {
      type: 'task_updated';
      taskId: string;
      patch: UpdateTaskPatch;
      nowIso: string;
      activityId: string;
    }
  | {
      type: 'task_status_changed';
      taskId: string;
      nextStatus: ExecutionStatus;
      confirmedCompleted?: boolean;
      nowIso: string;
      activityId: string;
    }
  | {
      type: 'action_step_toggled';
      taskId: string;
      stepId: string;
      nowIso: string;
      activityId: string;
    }
  | {
      type: 'action_step_added';
      taskId: string;
      step: ExecutionStep;
      nowIso: string;
      activityId: string;
    }
  | {
      type: 'state_hydrated';
      incoming: PersistedAppState;
    }
  | {type: 'task_deleted'; taskId: string; nowIso: string; activityId: string; writerId: string}
  | {
      type: 'deliverable_created';
      deliverable: Deliverable;
      taskTitle: string;
      nowIso: string;
      activityId: string;
    }
  | {
      type: 'deliverable_updated';
      deliverableId: string;
      patch: UpdateDeliverablePatch;
      nowIso: string;
      activityId: string;
    }
  | {
      type: 'rescue_sprint_completed';
      deliverable: Deliverable;
      session: RescueSessionRecord;
      linkedTaskId?: string;
      targetStepId?: string;
      nowIso: string;
      activityId: string;
    }
  | {type: 'reset_all'};

/**
 * Pure state reducer coordinating tasks, deliverables, rescue sessions, and
 * activity logs atomically. Keeping all transitions pure ensures React 19
 * batching and StrictMode double-invocations never drop, reorder, or duplicate
 * activity entries or deliverable taskTitle updates.
 */
export function appStateReducer(
  state: TasksAppState,
  action: TasksAppAction
): TasksAppState {
  switch (action.type) {
    case 'task_created': {
      if (state.tasks.some((task) => task.id === action.task.id) || state.activityLog.some((entry) => entry.id === action.activityId)) return state;
      const stampedTask = ensureInitialStamp(action.task, state.writerId ?? '');
      const entry = buildActivity(
        action.activityId,
        'task_created',
        `Created and analyzed "${stampedTask.title}" (${stampedTask.category}).`,
        action.nowIso,
        {taskId: stampedTask.id}
      );
      return {
        ...state,
        tasks: [stampedTask, ...state.tasks],
        activityLog: prependActivity(state.activityLog, entry),
      };
    }

    case 'task_updated': {
      const target = state.tasks.find((task) => task.id === action.taskId);
      if (!target || state.activityLog.some((entry) => entry.id === action.activityId)) {
        return state;
      }
      const {patch} = action;
      const {appendSteps, ...taskPatch} = patch;
      const existingStepIds = new Set(target.steps.map((step) => step.id));
      const uniqueNewSteps = appendSteps?.filter((step) => !existingStepIds.has(step.id)) ?? [];
      const nextSteps = uniqueNewSteps.length && target.status !== ExecutionStatus.Completed
        ? [...target.steps, ...uniqueNewSteps]
        : target.steps;
      const nextTask: Responsibility = stamp(target, {
        ...target,
        ...taskPatch,
        ...(nextSteps !== target.steps && target.status === ExecutionStatus.Completed
          ? {status: ExecutionStatus.InProgress, completedAt: undefined}
          : {}),
        ...(nextSteps !== target.steps && nextSteps.length > 0
          ? {nextStep: nextSteps.find((step) => !step.completed)?.title ?? 'All actions checked off. Confirm when required work is finished.'}
          : {}),
        steps: nextSteps,
        ...(uniqueNewSteps.length > 0 && target.status !== ExecutionStatus.Completed
          ? {
              estimatedMinutes: nextSteps.reduce((total, step) => total + step.estimatedMinutes, 0),
              progress: computeProgress(nextSteps, target.status),
            }
          : {}),
        updatedAt: action.nowIso,
      }, state.writerId ?? '');

      const taskChanged =
        (patch.title !== undefined && patch.title !== target.title) ||
        (patch.description !== undefined && patch.description !== target.description) ||
        (patch.category !== undefined && patch.category !== target.category) ||
        ('deadline' in patch && patch.deadline !== target.deadline) ||
        (patch.priority !== undefined && patch.priority !== target.priority) ||
        (uniqueNewSteps.length > 0 && target.status !== ExecutionStatus.Completed) ||
        (patch.internshipCvAnalysis !== undefined && patch.internshipCvAnalysis !== target.internshipCvAnalysis);

      const needsDeliverableSync = state.deliverables.some(
        (item) =>
          item.responsibilityId === action.taskId &&
          item.taskTitle !== nextTask.title
      );

      if (!taskChanged && !needsDeliverableSync) {
        return state;
      }

      const nextTasks = taskChanged
        ? state.tasks.map((task) => (task.id === action.taskId ? nextTask : task))
        : state.tasks;

      const nextDeliverables = needsDeliverableSync
        ? state.deliverables.map((item) =>
            item.responsibilityId === action.taskId && item.taskTitle !== nextTask.title
              ? stamp(
                  item,
                  {...item, taskTitle: nextTask.title, updatedAt: action.nowIso},
                  state.writerId ?? ''
                )
              : item
          )
        : state.deliverables;

      const entry = buildActivity(
        action.activityId,
        'task_updated',
        `Updated details for "${nextTask.title}".`,
        action.nowIso,
        {taskId: action.taskId}
      );

      return {
        ...state,
        tasks: nextTasks,
        deliverables: nextDeliverables,
        activityLog: prependActivity(state.activityLog, entry),
      };
    }

    case 'task_status_changed': {
      if (
        action.nextStatus === ExecutionStatus.Completed &&
        !action.confirmedCompleted
      ) {
        return state;
      }

      const target = state.tasks.find((task) => task.id === action.taskId);
      if (!target || target.status === action.nextStatus || state.activityLog.some((entry) => entry.id === action.activityId)) {
        return state;
      }

      const nextProgress =
        action.nextStatus === ExecutionStatus.Completed
          ? 100
          : computeProgress(target.steps, action.nextStatus);

      const nextTask: Responsibility = stamp(target, {
        ...target,
        status: action.nextStatus,
        progress: nextProgress,
        completedAt:
          action.nextStatus === ExecutionStatus.Completed
            ? action.nowIso
            : undefined,
        updatedAt: action.nowIso,
      }, state.writerId ?? '');

      const entry = buildActivity(
        action.activityId,
        'status_changed',
        action.nextStatus === ExecutionStatus.Completed
          ? `Confirmed completion of "${target.title}".`
          : `Moved "${target.title}" to ${STATUS_LABELS[action.nextStatus]}.`,
        action.nowIso,
        {taskId: action.taskId}
      );

      return {
        ...state,
        tasks: state.tasks.map((task) =>
          task.id === action.taskId ? nextTask : task
        ),
        activityLog: prependActivity(state.activityLog, entry),
      };
    }

    case 'action_step_toggled': {
      const target = state.tasks.find((task) => task.id === action.taskId);
      // Confirmation is the task's own Completed status (stable state, never activity-log text).
      // completedAt is only a timestamp and may be absent on records saved by older builds,
      // so it must not gate reopening.
      const isConfirmedComplete = target?.status === ExecutionStatus.Completed;
      if (!target) {
        return state;
      }

      // Deduplicate the same dispatched event, but allow later fresh events to
      // toggle this step in either direction regardless of its history.
      if (state.activityLog.some((entry) => entry.id === action.activityId)) return state;
      const targetStep = target.steps.find((step) => step.id === action.stepId);
      if (!targetStep) {
        return state;
      }

      const nextCompleted = !targetStep.completed;
      const nextSteps = target.steps.map((step) =>
        step.id === action.stepId
          ? {...step, completed: nextCompleted, completedAt: nextCompleted ? action.nowIso : undefined}
          : step
      );
      const nextIncomplete = nextSteps.find((step) => !step.completed);
      // Never auto-complete the parent task; keep status in progress until user confirms.
      const nextStatus =
        isConfirmedComplete && !nextIncomplete
          ? ExecutionStatus.Completed
          : target.status === ExecutionStatus.NotStarted && nextSteps.some((step) => step.completed)
            ? ExecutionStatus.InProgress
            : isConfirmedComplete && nextIncomplete
              ? ExecutionStatus.InProgress
              : target.status;

      const nextTask: Responsibility = stamp(target, {
        ...target,
        steps: nextSteps,
        status: nextStatus,
        progress: computeProgress(nextSteps, nextStatus),
        completedAt: nextStatus === ExecutionStatus.Completed ? target.completedAt : undefined,
        nextStep: nextIncomplete
          ? nextIncomplete.title
          : 'All actions checked off. Confirm when required work is finished.',
        updatedAt: action.nowIso,
      }, state.writerId ?? '');

      const entry = buildActivity(
        action.activityId,
        nextCompleted ? 'action_completed' : 'action_reopened',
        nextCompleted
          ? `Completed "${targetStep.title}" on ${target.title} on step ${action.stepId}.`
          : `Reopened "${targetStep.title}" on ${target.title} on step ${action.stepId}.`,
        action.nowIso,
        {taskId: action.taskId}
      );

      return {
        ...state,
        tasks: state.tasks.map((task) =>
          task.id === action.taskId ? nextTask : task
        ),
        activityLog: prependActivity(state.activityLog, entry),
      };
    }

    case 'action_step_added': {
      const target = state.tasks.find((task) => task.id === action.taskId);
      if (!target || target.steps.some((step) => step.id === action.step.id) || state.activityLog.some((entry) => entry.id === action.activityId)) {
        return state;
      }

      const nextSteps = [...target.steps, action.step];
      const nextStatus =
        target.status === ExecutionStatus.Completed
          ? ExecutionStatus.InProgress
          : target.status;

      const nextTask: Responsibility = stamp(target, {
        ...target,
        steps: nextSteps,
        status: nextStatus,
        progress: computeProgress(nextSteps, nextStatus),
        updatedAt: action.nowIso,
      }, state.writerId ?? '');

      const entry = buildActivity(
        action.activityId,
        'task_updated',
        `Added action "${action.step.title}".`,
        action.nowIso,
        {taskId: action.taskId}
      );

      return {
        ...state,
        tasks: state.tasks.map((task) =>
          task.id === action.taskId ? nextTask : task
        ),
        activityLog: prependActivity(state.activityLog, entry),
      };
    }

    case 'task_deleted': {
      const target = state.tasks.find((task) => task.id === action.taskId);
      if (!target || state.activityLog.some((entry) => entry.id === action.activityId)) {
        return state;
      }

      const entry = buildActivity(
        action.activityId,
        'task_updated',
        `Removed task "${target.title}".`,
        action.nowIso
      );

      const removedDeliverables = state.deliverables.filter(
        (item) => item.responsibilityId === action.taskId
      );
      const tombstoneWriterId = action.writerId || state.writerId || '';
      const tombstoneVersion = entityVersion(target) + 1;
      return {
        ...state,
        tasks: state.tasks.filter((task) => task.id !== action.taskId),
        deliverables: state.deliverables.filter(
          (item) => item.responsibilityId !== action.taskId
        ),
        taskTombstones: mergeTombstones(state.taskTombstones ?? [], [
          {id: target.id, version: tombstoneVersion, writerId: tombstoneWriterId, deletedAt: action.nowIso},
        ]),
        deliverableTombstones: mergeTombstones(
          state.deliverableTombstones ?? [],
          removedDeliverables.map((item) => ({
            id: item.id,
            version: entityVersion(item) + 1,
            writerId: tombstoneWriterId,
            deletedAt: action.nowIso,
          }))
        ),
        activityLog: prependActivity(state.activityLog, entry),
      };
    }

    case 'deliverable_created': {
      if (
        state.activityLog.some((entry) => entry.id === action.activityId) ||
        state.deliverables.some((item) => item.id === action.deliverable.id) ||
        (action.deliverable.responsibilityId && !state.tasks.some((task) => task.id === action.deliverable.responsibilityId))
      ) return state;
      const stampedDeliverable = ensureInitialStamp(action.deliverable, state.writerId ?? '');
      const entry = buildActivity(
        action.activityId,
        'deliverable_created',
        `Generated draft "${stampedDeliverable.title}" for ${action.taskTitle}.`,
        action.nowIso,
        {
          taskId: stampedDeliverable.responsibilityId ?? undefined,
          deliverableId: stampedDeliverable.id,
        }
      );

      return {
        ...state,
        deliverables: [stampedDeliverable, ...state.deliverables],
        activityLog: prependActivity(state.activityLog, entry),
      };
    }

    case 'deliverable_updated': {
      const target = state.deliverables.find(
        (item) => item.id === action.deliverableId
      );
      if (!target || state.activityLog.some((entry) => entry.id === action.activityId)) {
        return state;
      }

      const {patch} = action;
      const externalChanged =
        typeof patch.externallyCompleted === 'boolean' &&
        patch.externallyCompleted !== target.externallyCompleted;
      const editChanged =
        (patch.title !== undefined && patch.title !== target.title) ||
        (patch.content !== undefined && patch.content !== target.content) ||
        ('externalNote' in patch && patch.externalNote !== target.externalNote);

      if (!externalChanged && !editChanged) {
        return state;
      }
      if ('content' in patch && !patch.content?.trim()) return state;

      const updated: Deliverable = stamp(target, {
        ...target,
        ...patch,
        taskTitle: target.responsibilityId
          ? state.tasks.find((task) => task.id === target.responsibilityId)?.title ?? target.taskTitle
          : target.taskTitle,
        updatedAt: action.nowIso,
      }, state.writerId ?? '');

      const entry = externalChanged
        ? buildActivity(
            action.activityId,
            'deliverable_external',
            updated.externallyCompleted
              ? `Marked "${updated.title}" as sent/submitted externally.`
              : `Marked "${updated.title}" back as local draft.`,
            action.nowIso,
            {
              taskId: updated.responsibilityId ?? undefined,
              deliverableId: updated.id,
            }
          )
        : buildActivity(
            action.activityId,
            'deliverable_saved',
            `Saved edits to "${updated.title}".`,
            action.nowIso,
            {
              taskId: updated.responsibilityId ?? undefined,
              deliverableId: updated.id,
            }
          );

      return {
        ...state,
        deliverables: state.deliverables.map((item) =>
          item.id === action.deliverableId ? updated : item
        ),
        activityLog: prependActivity(state.activityLog, entry),
      };
    }

    case 'rescue_sprint_completed': {
      if (state.activityLog.some((entry) => entry.id === action.activityId) || state.deliverables.some((item) => item.id === action.deliverable.id) || state.rescueSessions.some((session) => session.id === action.session.id)) return state;
      let nextTasks = state.tasks;
      let completedStep: ExecutionStep | undefined;

      if (action.linkedTaskId && action.targetStepId) {
        const linkedTask = state.tasks.find(
          (task) => task.id === action.linkedTaskId
        );
        const targetStep = linkedTask?.status !== ExecutionStatus.Completed ? linkedTask?.steps.find(
          (step) => step.id === action.targetStepId && !step.completed
        ) : undefined;

        if (linkedTask && targetStep) {
          completedStep = targetStep;
          const updatedSteps = linkedTask.steps.map((step) =>
            step.id === targetStep.id ? {...step, completed: true} : step
          );
          const nextStatus =
            linkedTask.status === ExecutionStatus.Completed
              ? ExecutionStatus.Completed
              : ExecutionStatus.InProgress;
          const nextIncomplete = updatedSteps.find((s) => !s.completed);

          const updatedTask: Responsibility = stamp(linkedTask, {
            ...linkedTask,
            steps: updatedSteps,
            status: nextStatus,
            progress: computeProgress(updatedSteps, nextStatus),
            nextStep: nextIncomplete
              ? nextIncomplete.title
              : 'All actions checked off. Confirm when required work is finished.',
            updatedAt: action.nowIso,
          }, state.writerId ?? '');

          nextTasks = state.tasks.map((task) =>
            task.id === linkedTask.id ? updatedTask : task
          );
        }
      }

      const {actionStepId: _omittedStepId, ...sessionBase} = action.session;
      const nextSession: RescueSessionRecord = completedStep
        ? {...sessionBase, actionStepId: completedStep.id}
        : sessionBase;

      const entry = buildActivity(
        action.activityId,
        'rescue_completed',
        completedStep
          ? `Completed a 10-Minute Rescue sprint on "${completedStep.title}" for "${nextSession.taskTitle}".`
          : `Completed a 10-Minute Rescue sprint for "${nextSession.taskTitle}".`,
        action.nowIso,
        {
          taskId: action.linkedTaskId,
          deliverableId: action.deliverable.id,
        }
      );

      const stampedDeliverable = ensureInitialStamp(action.deliverable, state.writerId ?? '');

      return {
        ...state,
        tasks: nextTasks,
        deliverables: [stampedDeliverable, ...state.deliverables],
        rescueSessions: [nextSession, ...state.rescueSessions].slice(0, 40),
        activityLog: prependActivity(state.activityLog, entry),
      };
    }

    case 'reset_all': {
      // Deletion history and tab writer identity are never discarded, so a stale tab
      // cannot reintroduce removed records and subsequent mutations stay stamped.
      // Filter seeded sample records against existing tombstones so deleted sample items
      // never reappear locally or persist live alongside their own tombstones.
      const taskTombstones = state.taskTombstones ?? [];
      const deliverableTombstones = state.deliverableTombstones ?? [];
      const taskTombstoneIds = new Set(taskTombstones.map((item) => item.id));
      const deliverableTombstoneIds = new Set(deliverableTombstones.map((item) => item.id));
      return {
        tasks: SAMPLE_TASKS.filter((task) => !taskTombstoneIds.has(task.id)),
        deliverables: SAMPLE_DELIVERABLES.filter(
          (item) =>
            !deliverableTombstoneIds.has(item.id) &&
            (!item.responsibilityId || !taskTombstoneIds.has(item.responsibilityId))
        ),
        rescueSessions: [],
        activityLog: [...SAMPLE_ACTIVITY],
        taskTombstones,
        deliverableTombstones,
        writerId: state.writerId,
      };
    }

    case 'state_hydrated': {
      const merged = mergeSyncedStates(
        {
          tasks: state.tasks,
          deliverables: state.deliverables,
          rescueSessions: state.rescueSessions,
          activityLog: state.activityLog,
          taskTombstones: state.taskTombstones ?? [],
          deliverableTombstones: state.deliverableTombstones ?? [],
        },
        {
          tasks: action.incoming.tasks,
          deliverables: action.incoming.deliverables,
          rescueSessions: action.incoming.rescueSessions,
          activityLog: action.incoming.activityLog,
          taskTombstones: action.incoming.taskTombstones ?? [],
          deliverableTombstones: action.incoming.deliverableTombstones ?? [],
        }
      );
      return {...state, ...merged};
    }
  }
}

interface InitialSnapshot extends TasksAppState {
  recoveredFromCorruption: boolean;
  /** True when valid saved state existed at startup. False means sample data is being seeded. */
  hadStoredState: boolean;
}

function getInitialSnapshot(): InitialSnapshot {
  const {state, recoveredFromCorruption} = loadAppState();
  if (state) {
    return {
      tasks: state.tasks,
      deliverables: state.deliverables,
      rescueSessions: state.rescueSessions,
      activityLog: state.activityLog,
      taskTombstones: state.taskTombstones ?? [],
      deliverableTombstones: state.deliverableTombstones ?? [],
      recoveredFromCorruption,
      hadStoredState: true,
    };
  }
  return {
    tasks: [...SAMPLE_TASKS],
    deliverables: [...SAMPLE_DELIVERABLES],
    rescueSessions: [],
    activityLog: [...SAMPLE_ACTIVITY],
    taskTombstones: [],
    deliverableTombstones: [],
    recoveredFromCorruption,
    hadStoredState: false,
  };
}

export function useTasks() {
  const [initial] = useState<InitialSnapshot>(() => getInitialSnapshot());
  // Stable per-tab identity. It breaks ties between equal entity versions identically in every tab.
  const [writerId] = useState<string>(() => createWriterId());
  const [state, dispatch] = useReducer(appStateReducer, {
    tasks: initial.tasks,
    deliverables: initial.deliverables,
    rescueSessions: initial.rescueSessions,
    activityLog: initial.activityLog,
    taskTombstones: initial.taskTombstones,
    deliverableTombstones: initial.deliverableTombstones,
    writerId,
  });
  const [recoveredFromCorruption, setRecoveredFromCorruption] = useState<boolean>(
    initial.recoveredFromCorruption
  );

  const {tasks, deliverables, rescueSessions, activityLog, taskTombstones, deliverableTombstones} = state;
  const latestTasksRef = useRef(tasks);
  latestTasksRef.current = tasks;

  // Serialized payload last written or hydrated. Equal payloads are never written again,
  // which is what stops a hydrated snapshot from echoing back into storage.
  const lastPayloadRef = useRef<string | null>(null);
  const hasMountedRef = useRef(false);

  // Latest reducer state for the storage listener, which is registered once and must not read stale values.
  const syncedStateRef = useRef<SyncedState>({
    tasks,
    deliverables,
    rescueSessions,
    activityLog,
    taskTombstones: taskTombstones ?? [],
    deliverableTombstones: deliverableTombstones ?? [],
  });
  syncedStateRef.current = {
    tasks,
    deliverables,
    rescueSessions,
    activityLog,
    taskTombstones: taskTombstones ?? [],
    deliverableTombstones: deliverableTombstones ?? [],
  };

  useEffect(() => {
    const isFirstRun = !hasMountedRef.current;
    hasMountedRef.current = true;
    // On mount, write only when storage was genuinely empty so sample data is seeded once.
    // Otherwise a reload would rewrite identical state and notify every other open tab.
    if (isFirstRun && initial.hadStoredState) {
      return;
    }
    const payload = serializeSyncedState(syncedStateRef.current);
    if (payload === lastPayloadRef.current) return;
    lastPayloadRef.current = payload;
    saveAppState(syncedStateRef.current);
  }, [tasks, deliverables, rescueSessions, activityLog, taskTombstones, deliverableTombstones, initial.hadStoredState]);

  // Cross-tab sync. Only the app-state key is handled. Malformed or missing values are ignored,
  // and nothing is deleted or overwritten, so valid local data is never lost to a bad event.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onStorage = (event: StorageEvent) => {
      if (event.key !== STATE_STORAGE_KEY) return;
      const incoming = parseAppState(event.newValue);
      if (!incoming) return;
      // Merge against the latest known synced state and advance it immediately so
      // back-to-back storage events arriving before React commits chain cleanly
      // without echoing back to localStorage. Pending local reducer actions are
      // still applied first in React's queue and therefore survive intact.
      const merged = mergeSyncedStates(syncedStateRef.current, {
        tasks: incoming.tasks,
        deliverables: incoming.deliverables,
        rescueSessions: incoming.rescueSessions,
        activityLog: incoming.activityLog,
        taskTombstones: incoming.taskTombstones ?? [],
        deliverableTombstones: incoming.deliverableTombstones ?? [],
      });
      syncedStateRef.current = merged;
      lastPayloadRef.current = serializeSyncedState(merged);
      dispatch({type: 'state_hydrated', incoming});
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const createTask = useCallback(
    async (input: CreateTaskInput): Promise<Responsibility> => {
      const task = await createStructuredTask(input);
      if (latestTasksRef.current.some((existing) => existing.id === task.id)) return task;
      dispatch({
        type: 'task_created',
        task,
        nowIso: new Date().toISOString(),
        activityId: createId('act'),
      });
      return task;
    },
    []
  );

  const updateTask = useCallback((taskId: string, patch: UpdateTaskPatch) => {
    dispatch({
      type: 'task_updated',
      taskId,
      patch,
      nowIso: new Date().toISOString(),
      activityId: createId('act'),
    });
  }, []);

  /**
   * Changes a task's status. Completing a task requires `confirmedCompleted: true`
   * so tasks never silently mark themselves finished without user confirmation.
   */
  const setTaskStatus = useCallback(
    (
      taskId: string,
      nextStatus: ExecutionStatus,
      options?: {confirmedCompleted?: boolean}
    ): boolean => {
      if (nextStatus === ExecutionStatus.Completed && !options?.confirmedCompleted) {
        return false;
      }

      dispatch({
        type: 'task_status_changed',
        taskId,
        nextStatus,
        confirmedCompleted: options?.confirmedCompleted,
        nowIso: new Date().toISOString(),
        activityId: createId('act'),
      });

      return true;
    },
    []
  );

  const toggleActionStep = useCallback((taskId: string, stepId: string) => {
    dispatch({
      type: 'action_step_toggled',
      taskId,
      stepId,
      nowIso: new Date().toISOString(),
      activityId: createId('act'),
    });
  }, []);

  const addActionStep = useCallback(
    (
      taskId: string,
      title: string,
      priority: TaskPriority = 'medium',
      estimatedMinutes = 10
    ) => {
      const trimmed = title.trim();
      if (!trimmed) return;
      const task = state.tasks.find((item) => item.id === taskId);
      if (!task || task.status === ExecutionStatus.Completed) return;
      dispatch({
        type: 'action_step_added',
        taskId,
        step: {
          id: createId('step'),
          title: trimmed,
          completed: false,
          priority,
          estimatedMinutes,
        },
        nowIso: new Date().toISOString(),
        activityId: createId('act'),
      });
    },
    [state.tasks]
  );

  const deleteTask = useCallback((taskId: string) => {
    dispatch({
      type: 'task_deleted',
      taskId,
      nowIso: new Date().toISOString(),
      activityId: createId('act'),
      writerId,
    });
  }, [writerId]);

  const createDeliverableFromTask = useCallback(
    async (taskId: string, type: DeliverableType): Promise<Deliverable | null> => {
      const task = latestTasksRef.current.find((item) => item.id === taskId);
      if (!task) return null;

      const draft = await generateDeliverableDraft(task, type);
      const latestTask = latestTasksRef.current.find((item) => item.id === taskId);
      if (!latestTask) return null;
      const nowIso = new Date().toISOString();
      const record: Deliverable = {
        id: createId('del'),
        responsibilityId: latestTask.id,
        taskTitle: latestTask.title,
        title: draft.title,
        type: draft.type,
        content: draft.content,
        origin: 'ai-draft',
        externallyCompleted: false,
        createdAt: nowIso,
        updatedAt: nowIso,
        version: 1,
        writerId,
        providerLabel: draft.providerLabel,
      };

      dispatch({
        type: 'deliverable_created',
        deliverable: record,
        taskTitle: latestTask.title,
        nowIso,
        activityId: createId('act'),
      });
      return record;
    },
    [writerId]
  );

  const updateDeliverable = useCallback(
    (deliverableId: string, patch: UpdateDeliverablePatch) => {
      dispatch({
        type: 'deliverable_updated',
        deliverableId,
        patch,
        nowIso: new Date().toISOString(),
        activityId: createId('act'),
      });
    },
    []
  );

  const completeRescueSprint = useCallback(
    (
      plan: RescuePlan,
      editedContent: string,
      selectedActionStepId?: string
    ): {deliverableId: string; completedStepId?: string} => {
      const nowIso = new Date().toISOString();

      const linkedTask = plan.taskId
        ? tasks.find((task) => task.id === plan.taskId)
        : undefined;

      // Only complete a step that was explicitly selected, belongs to the linked task,
      // and is still incomplete. Never fall back to completing another step.
      const validTargetStep =
        linkedTask && selectedActionStepId
          ? linkedTask.steps.find(
              (step) => step.id === selectedActionStepId && !step.completed
            )
          : undefined;

      const deliverable: Deliverable = {
        id: createId('del'),
        ...(linkedTask
          ? {responsibilityId: linkedTask.id, taskTitle: linkedTask.title}
          : {}),
        title: plan.deliverable.title,
        type: plan.deliverable.type,
        content: editedContent,
        origin: 'rescue-sprint',
        externallyCompleted: false,
        createdAt: nowIso,
        updatedAt: nowIso,
        version: 1,
        writerId,
        providerLabel: plan.providerLabel,
      };

      const session: RescueSessionRecord = {
        id: createId('rs'),
        taskId: linkedTask?.id,
        taskTitle: linkedTask?.title ?? plan.struggleSummary,
        actionStepId: validTargetStep?.id,
        likelyBlocker: plan.likelyBlocker,
        actionCompleted: plan.tenMinuteAction,
        deliverableId: deliverable.id,
        completedAt: nowIso,
      };

      dispatch({
        type: 'rescue_sprint_completed',
        deliverable,
        session,
        linkedTaskId: linkedTask?.id,
        targetStepId: validTargetStep?.id,
        nowIso,
        activityId: createId('act'),
      });

      return {
        deliverableId: deliverable.id,
        completedStepId: validTargetStep?.id,
      };
    },
    [tasks, writerId]
  );

  const dismissRecoveryNotice = useCallback(() => {
    setRecoveredFromCorruption(false);
  }, []);

  const resetAllData = useCallback(() => {
    clearAppState();
    dispatch({type: 'reset_all'});
    setRecoveredFromCorruption(false);
  }, []);

  const metrics = useMemo(() => {
    const activeTasks = tasks.filter(
      (task) => task.status !== ExecutionStatus.Completed
    );
    const completedTasks = tasks.filter(
      (task) => task.status === ExecutionStatus.Completed
    );
    const totalActions = tasks.reduce((sum, task) => sum + task.steps.length, 0);
    const completedActions = tasks.reduce(
      (sum, task) => sum + task.steps.filter((s) => s.completed).length,
      0
    );
    const outstandingActions = totalActions - completedActions;

    return {
      totalTasks: tasks.length,
      activeCount: activeTasks.length,
      completedCount: completedTasks.length,
      completedActions,
      outstandingActions,
      totalActions,
      rescueCount: rescueSessions.length,
    };
  }, [tasks, rescueSessions]);

  const nextBestAction = useMemo(() => {
    const active = tasks.filter(
      (task) => task.status !== ExecutionStatus.Completed
    );
    if (active.length === 0) return null;

    const priorityRank: Record<TaskPriority, number> = {
      high: 0,
      medium: 1,
      low: 2,
    };
    return [...active].sort((a, b) => {
      const pDiff = priorityRank[a.priority] - priorityRank[b.priority];
      if (pDiff !== 0) return pDiff;
      if (a.deadline && b.deadline) return a.deadline.localeCompare(b.deadline);
      if (a.deadline) return -1;
      if (b.deadline) return 1;
      return a.estimatedMinutes - b.estimatedMinutes;
    })[0];
  }, [tasks]);

  return {
    tasks,
    deliverables,
    rescueSessions,
    activityLog,
    metrics,
    nextBestAction,
    recoveredFromCorruption,
    dismissRecoveryNotice,
    createTask,
    updateTask,
    setTaskStatus,
    toggleActionStep,
    addActionStep,
    deleteTask,
    createDeliverableFromTask,
    updateDeliverable,
    completeRescueSprint,
    resetAllData,
  };
}

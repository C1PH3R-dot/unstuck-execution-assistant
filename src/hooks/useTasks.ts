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
  RescuePlan,
  RescueSessionRecord,
  Responsibility,
  TaskCategory,
  TaskPriority,
} from '../types';

function createId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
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
  | {type: 'task_deleted'; taskId: string; nowIso: string; activityId: string}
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
      const entry = buildActivity(
        action.activityId,
        'task_created',
        `Created and analyzed "${action.task.title}" (${action.task.category}).`,
        action.nowIso,
        {taskId: action.task.id}
      );
      return {
        ...state,
        tasks: [action.task, ...state.tasks],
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
      const nextTask: Responsibility = {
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
      };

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
            item.responsibilityId === action.taskId
              ? {...item, taskTitle: nextTask.title}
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

      const nextTask: Responsibility = {
        ...target,
        status: action.nextStatus,
        progress: nextProgress,
        completedAt:
          action.nextStatus === ExecutionStatus.Completed
            ? action.nowIso
            : undefined,
        updatedAt: action.nowIso,
      };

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
      if (!target || (target.status === ExecutionStatus.Completed && target.completedAt && !state.activityLog.some((item) => item.kind === 'status_changed' && item.taskId === target.id && item.message.startsWith('Confirmed completion')))) {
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
        step.id === action.stepId ? {...step, completed: nextCompleted} : step
      );
      const nextIncomplete = nextSteps.find((step) => !step.completed);
      // Never auto-complete the parent task; keep status in progress until user confirms.
      const nextStatus =
        target.status === ExecutionStatus.Completed && target.completedAt && !state.activityLog.some((item) => item.kind === 'status_changed' && item.taskId === target.id && item.message.startsWith('Confirmed completion'))
          ? ExecutionStatus.Completed
          : target.status === ExecutionStatus.NotStarted && nextSteps.some((step) => step.completed)
            ? ExecutionStatus.InProgress
            : target.status === ExecutionStatus.Completed && nextIncomplete
              ? ExecutionStatus.InProgress
              : target.status;

      const nextTask: Responsibility = {
        ...target,
        steps: nextSteps,
        status: nextStatus,
        progress: computeProgress(nextSteps, nextStatus),
        completedAt: nextStatus === ExecutionStatus.Completed ? target.completedAt : undefined,
        nextStep: nextIncomplete
          ? nextIncomplete.title
          : 'All actions checked off. Confirm when required work is finished.',
        updatedAt: action.nowIso,
      };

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

      const nextTask: Responsibility = {
        ...target,
        steps: nextSteps,
        status: nextStatus,
        progress: computeProgress(nextSteps, nextStatus),
        updatedAt: action.nowIso,
      };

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

      return {
        ...state,
        tasks: state.tasks.filter((task) => task.id !== action.taskId),
        deliverables: state.deliverables.filter(
          (item) => item.responsibilityId !== action.taskId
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
      const entry = buildActivity(
        action.activityId,
        'deliverable_created',
        `Generated draft "${action.deliverable.title}" for ${action.taskTitle}.`,
        action.nowIso,
        {
          taskId: action.deliverable.responsibilityId ?? undefined,
          deliverableId: action.deliverable.id,
        }
      );

      return {
        ...state,
        deliverables: [action.deliverable, ...state.deliverables],
        activityLog: prependActivity(state.activityLog, entry),
      };
    }

    case 'deliverable_updated': {
      const target = state.deliverables.find(
        (item) => item.id === action.deliverableId
      );
      if (!target) {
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

      const updated: Deliverable = {
        ...target,
        ...patch,
        taskTitle: target.responsibilityId
          ? state.tasks.find((task) => task.id === target.responsibilityId)?.title ?? target.taskTitle
          : target.taskTitle,
        updatedAt: action.nowIso,
      };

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

          const updatedTask: Responsibility = {
            ...linkedTask,
            steps: updatedSteps,
            status: nextStatus,
            progress: computeProgress(updatedSteps, nextStatus),
            nextStep: nextIncomplete
              ? nextIncomplete.title
              : 'All actions checked off. Confirm when required work is finished.',
            updatedAt: action.nowIso,
          };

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

      return {
        ...state,
        tasks: nextTasks,
        deliverables: [action.deliverable, ...state.deliverables],
        rescueSessions: [nextSession, ...state.rescueSessions].slice(0, 40),
        activityLog: prependActivity(state.activityLog, entry),
      };
    }

    case 'reset_all': {
      return {
        tasks: [...SAMPLE_TASKS],
        deliverables: [...SAMPLE_DELIVERABLES],
        rescueSessions: [],
        activityLog: [...SAMPLE_ACTIVITY],
      };
    }
  }
}

interface InitialSnapshot extends TasksAppState {
  recoveredFromCorruption: boolean;
}

function getInitialSnapshot(): InitialSnapshot {
  const {state, recoveredFromCorruption} = loadAppState();
  if (state) {
    return {
      tasks: state.tasks,
      deliverables: state.deliverables,
      rescueSessions: state.rescueSessions,
      activityLog: state.activityLog,
      recoveredFromCorruption,
    };
  }
  return {
    tasks: [...SAMPLE_TASKS],
    deliverables: [...SAMPLE_DELIVERABLES],
    rescueSessions: [],
    activityLog: [...SAMPLE_ACTIVITY],
    recoveredFromCorruption,
  };
}

export function useTasks() {
  const [initial] = useState<InitialSnapshot>(() => getInitialSnapshot());
  const [state, dispatch] = useReducer(appStateReducer, {
    tasks: initial.tasks,
    deliverables: initial.deliverables,
    rescueSessions: initial.rescueSessions,
    activityLog: initial.activityLog,
  });
  const [recoveredFromCorruption, setRecoveredFromCorruption] = useState<boolean>(
    initial.recoveredFromCorruption
  );

  const {tasks, deliverables, rescueSessions, activityLog} = state;
  const latestTasksRef = useRef(tasks);
  latestTasksRef.current = tasks;

  useEffect(() => {
    saveAppState({
      tasks,
      deliverables,
      rescueSessions,
      activityLog,
    });
  }, [tasks, deliverables, rescueSessions, activityLog]);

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
    });
  }, []);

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
    []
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
    [tasks]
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

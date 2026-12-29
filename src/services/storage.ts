import {ExecutionStatus} from '../types';
import type {PersistedAppState, Responsibility} from '../types';

export const STATE_STORAGE_KEY = 'unstuck:app-state:v1';
export const CURRENT_SCHEMA_VERSION = 1;

export interface LoadStateResult {
  state: PersistedAppState | null;
  recoveredFromCorruption: boolean;
}

const VALID_STATUSES = new Set<string>(Object.values(ExecutionStatus));

function isValidTask(candidate: unknown): candidate is Responsibility {
  if (!candidate || typeof candidate !== 'object') {
    return false;
  }
  const task = candidate as Partial<Responsibility>;
  return (
    typeof task.id === 'string' &&
    typeof task.title === 'string' &&
    typeof task.description === 'string' &&
    typeof task.category === 'string' &&
    typeof task.status === 'string' &&
    VALID_STATUSES.has(task.status) &&
    Array.isArray(task.steps) &&
    typeof task.progress === 'number'
  );
}

/**
 * Safely reads persisted UNSTUCK state from localStorage with schema validation
 * and graceful handling for missing or corrupted JSON data.
 */
export function loadAppState(): LoadStateResult {
  if (typeof window === 'undefined') {
    return {state: null, recoveredFromCorruption: false};
  }

  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(STATE_STORAGE_KEY);
  } catch {
    return {state: null, recoveredFromCorruption: false};
  }

  if (raw === null) {
    return {state: null, recoveredFromCorruption: false};
  }

  try {
    const parsed = JSON.parse(raw) as Partial<PersistedAppState>;
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      !Array.isArray(parsed.tasks) ||
      !parsed.tasks.every(isValidTask)
    ) {
      window.localStorage.removeItem(STATE_STORAGE_KEY);
      return {state: null, recoveredFromCorruption: true};
    }

    return {
      state: {
        schemaVersion: CURRENT_SCHEMA_VERSION,
        tasks: parsed.tasks,
        deliverables: Array.isArray(parsed.deliverables) ? parsed.deliverables : [],
        rescueSessions: Array.isArray(parsed.rescueSessions)
          ? parsed.rescueSessions
          : [],
        activityLog: Array.isArray(parsed.activityLog) ? parsed.activityLog : [],
        taskTombstones: Array.isArray(parsed.taskTombstones) ? parsed.taskTombstones : [],
        deliverableTombstones: Array.isArray(parsed.deliverableTombstones) ? parsed.deliverableTombstones : [],
        updatedAt:
          typeof parsed.updatedAt === 'string'
            ? parsed.updatedAt
            : new Date().toISOString(),
      },
      recoveredFromCorruption: false,
    };
  } catch {
    try {
      window.localStorage.removeItem(STATE_STORAGE_KEY);
    } catch {
      // Ignore storage cleanup errors in restricted contexts.
    }
    return {state: null, recoveredFromCorruption: true};
  }
}

export function saveAppState(state: Omit<PersistedAppState, 'schemaVersion' | 'updatedAt'>): boolean {
  if (typeof window === 'undefined') {
    return false;
  }

  const payload: PersistedAppState = {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    tasks: state.tasks,
    deliverables: state.deliverables,
    rescueSessions: state.rescueSessions,
    activityLog: state.activityLog.slice(0, 60),
    taskTombstones: state.taskTombstones ?? [],
    deliverableTombstones: state.deliverableTombstones ?? [],
    updatedAt: new Date().toISOString(),
  };

  try {
    window.localStorage.setItem(STATE_STORAGE_KEY, JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}

export function clearAppState(): void {
  if (typeof window === 'undefined') {
    return;
  }
  try {
    window.localStorage.removeItem(STATE_STORAGE_KEY);
  } catch {
    // Ignore storage removal errors.
  }
}

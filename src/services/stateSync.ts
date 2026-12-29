import { ExecutionStatus } from "../types";
import type {
  ActivityEntry,
  Deliverable,
  PersistedAppState,
  RescueSessionRecord,
  Responsibility,
  Tombstone,
} from "../types";

/**
 * Pure cross-tab state helpers. Nothing in this module reads or writes
 * localStorage, so parsing and merging can be tested deterministically.
 *
 * Convergence model:
 * - Every task and deliverable carries a `version` (a per-entity counter) and a
 *   `writerId` (the tab that made the last change). Equal versions are ordered by
 *   writerId, a stable string, so every tab picks the same winner regardless of
 *   the order in which it receives snapshots.
 * - Absence from a snapshot is never treated as deletion. Deletions are recorded
 *   explicitly as tombstones, which are kept as an append-only, id-keyed set.
 * - Tombstones are authoritative: once a task or deliverable is tombstoned, no
 *   stale or concurrent snapshot (even with a higher version or writerId) can
 *   resurrect it. This matches the current product, which has no restore action.
 */

export const MAX_ACTIVITY_ENTRIES = 60;
export const MAX_RESCUE_SESSIONS = 40;

export interface SyncedState {
  tasks: Responsibility[];
  deliverables: Deliverable[];
  rescueSessions: RescueSessionRecord[];
  activityLog: ActivityEntry[];
  taskTombstones: Tombstone[];
  deliverableTombstones: Tombstone[];
}

export function entityVersion(entity: { version?: number }): number {
  return typeof entity.version === "number" &&
    Number.isFinite(entity.version) &&
    entity.version > 0
    ? Math.floor(entity.version)
    : 0;
}

/** Stable total order over (version, writerId). Returns >0 if `a` is newer than `b`. */
export function compareVersions(
  a: { version?: number; writerId?: string },
  b: { version?: number; writerId?: string },
): number {
  const versionDiff = entityVersion(a) - entityVersion(b);
  if (versionDiff !== 0) return versionDiff;
  const writerA = a.writerId ?? "";
  const writerB = b.writerId ?? "";
  if (writerA === writerB) return 0;
  return writerA < writerB ? -1 : 1;
}

/** Keeps the greater of two entities. Equal versions and writers are identical edits. */
function pickNewer<
  T extends { id: string; version?: number; writerId?: string },
>(a: T, b: T): T {
  return compareVersions(b, a) > 0 ? b : a;
}

function mergeById<
  T extends { id: string; version?: number; writerId?: string },
>(left: readonly T[], right: readonly T[]): Map<string, T> {
  const merged = new Map<string, T>();
  for (const item of [...left, ...right]) {
    const existing = merged.get(item.id);
    merged.set(item.id, existing ? pickNewer(existing, item) : item);
  }
  return merged;
}

/**
 * Tombstones are kept without limit or expiry. Losing one could let a stale tab
 * reintroduce the deleted record, so the only safe removal is to keep it.
 * When an id appears twice, the tombstone that outranks the other is kept.
 */
export function mergeTombstones(
  left: readonly Tombstone[],
  right: readonly Tombstone[],
): Tombstone[] {
  const merged = new Map<string, Tombstone>();
  for (const tombstone of [...left, ...right]) {
    const existing = merged.get(tombstone.id);
    if (!existing || compareVersions(tombstone, existing) > 0) {
      merged.set(tombstone.id, tombstone);
    }
  }
  return [...merged.values()];
}

/** Tombstones are authoritative: any entity with a tombstone is removed regardless of version. */
function isDeleted(
  entity: { id: string; version?: number; writerId?: string },
  tombstones: Map<string, Tombstone>,
): boolean {
  return tombstones.has(entity.id);
}

/** Canonical order by id, so the merge result never depends on which side was merged first. */
function sortById<T extends {id: string}>(items: T[]): T[] {
  return items.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

function sortActivityNewestFirst(
  entries: readonly ActivityEntry[],
): ActivityEntry[] {
  return [...entries].sort((a, b) => {
    if (a.timestamp !== b.timestamp) return a.timestamp < b.timestamp ? 1 : -1;
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  });
}

export function mergeActivityLog(
  left: readonly ActivityEntry[],
  right: readonly ActivityEntry[],
): ActivityEntry[] {
  const seen = new Set<string>();
  const unique: ActivityEntry[] = [];
  for (const entry of sortActivityNewestFirst([...left, ...right])) {
    if (seen.has(entry.id)) continue;
    seen.add(entry.id);
    unique.push(entry);
  }
  return unique.slice(0, MAX_ACTIVITY_ENTRIES);
}

export function mergeRescueSessions(
  left: readonly RescueSessionRecord[],
  right: readonly RescueSessionRecord[],
): RescueSessionRecord[] {
  const byId = new Map<string, RescueSessionRecord>();
  for (const session of [...left, ...right]) {
    const existing = byId.get(session.id);
    if (!existing || session.completedAt > existing.completedAt)
      byId.set(session.id, session);
  }
  return [...byId.values()]
    .sort((a, b) =>
      a.completedAt < b.completedAt
        ? 1
        : a.completedAt > b.completedAt
          ? -1
          : a.id < b.id
            ? -1
            : a.id > b.id
              ? 1
              : 0,
    )
    .slice(0, MAX_RESCUE_SESSIONS);
}

/**
 * Deterministic, order-independent merge of two synced states.
 *
 * - Tasks and deliverables: per id, the entity with the greater (version, writerId)
 *   wins. Tombstones are applied afterwards, so deletions are never lost.
 * - A deliverable is also removed when its parent task is tombstoned, which keeps
 *   deleting a task from leaving orphans behind.
 */
export function mergeSyncedStates(
  left: SyncedState,
  right: SyncedState,
): SyncedState {
  const taskTombstones = mergeTombstones(
    left.taskTombstones,
    right.taskTombstones,
  );
  const deliverableTombstones = mergeTombstones(
    left.deliverableTombstones,
    right.deliverableTombstones,
  );
  const taskTombstoneMap = new Map(
    taskTombstones.map((item) => [item.id, item]),
  );
  const deliverableTombstoneMap = new Map(
    deliverableTombstones.map((item) => [item.id, item]),
  );

  const tasks = sortById([...mergeById(left.tasks, right.tasks).values()]).filter(
    (task) => !isDeleted(task, taskTombstoneMap),
  );
  const deliverables = sortById([
    ...mergeById(left.deliverables, right.deliverables).values(),
  ]).filter(
    (deliverable) =>
      !isDeleted(deliverable, deliverableTombstoneMap) &&
      (!deliverable.responsibilityId ||
        !taskTombstoneMap.has(deliverable.responsibilityId)),
  );

  return {
    tasks,
    deliverables,
    rescueSessions: mergeRescueSessions(
      left.rescueSessions,
      right.rescueSessions,
    ),
    activityLog: mergeActivityLog(left.activityLog, right.activityLog),
    taskTombstones,
    deliverableTombstones,
  };
}

/**
 * Parses serialized app state without touching localStorage. Returns null for any
 * input that is missing, malformed or structurally invalid, so callers can ignore it
 * without deleting valid local data.
 */
export function parseAppState(raw: string | null): PersistedAppState | null {
  if (typeof raw !== "string" || raw.length === 0) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (
    !isRecord(parsed) ||
    !Array.isArray(parsed.tasks) ||
    !parsed.tasks.every(isValidTask)
  ) {
    return null;
  }
  return {
    schemaVersion: 1,
    tasks: parsed.tasks as Responsibility[],
    deliverables: Array.isArray(parsed.deliverables)
      ? (parsed.deliverables as Deliverable[])
      : [],
    rescueSessions: Array.isArray(parsed.rescueSessions)
      ? (parsed.rescueSessions as RescueSessionRecord[])
      : [],
    activityLog: Array.isArray(parsed.activityLog)
      ? (parsed.activityLog as ActivityEntry[])
      : [],
    updatedAt:
      typeof parsed.updatedAt === "string"
        ? parsed.updatedAt
        : new Date(0).toISOString(),
    taskTombstones: parseTombstones(parsed.taskTombstones),
    deliverableTombstones: parseTombstones(parsed.deliverableTombstones),
  } as PersistedAppState;
}

const VALID_STATUSES = new Set<string>(Object.values(ExecutionStatus));

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isValidTask(candidate: unknown): candidate is Responsibility {
  if (!isRecord(candidate)) return false;
  return (
    typeof candidate.id === "string" &&
    typeof candidate.title === "string" &&
    typeof candidate.description === "string" &&
    typeof candidate.category === "string" &&
    typeof candidate.status === "string" &&
    VALID_STATUSES.has(candidate.status) &&
    Array.isArray(candidate.steps) &&
    typeof candidate.progress === "number"
  );
}

function parseTombstones(value: unknown): Tombstone[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (item): item is Tombstone =>
      isRecord(item) &&
      typeof item.id === "string" &&
      typeof item.deletedAt === "string" &&
      typeof item.writerId === "string" &&
      typeof item.version === "number" &&
      Number.isFinite(item.version),
  );
}

/**
 * Canonical serialization of the synced portion of state. The persist effect and the
 * storage listener both use this, so the echo guard compares identical strings.
 */
export function serializeSyncedState(state: SyncedState): string {
  return JSON.stringify({
    tasks: state.tasks,
    deliverables: state.deliverables,
    rescueSessions: state.rescueSessions,
    activityLog: state.activityLog,
    taskTombstones: state.taskTombstones,
    deliverableTombstones: state.deliverableTombstones,
  });
}

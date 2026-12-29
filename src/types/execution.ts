export enum ExecutionStatus {
  NotStarted = 'not_started',
  InProgress = 'in_progress',
  WaitingForInfo = 'waiting_for_info',
  Completed = 'completed',
}

export const STATUS_LABELS: Record<ExecutionStatus, string> = {
  [ExecutionStatus.NotStarted]: 'Not started',
  [ExecutionStatus.InProgress]: 'In progress',
  [ExecutionStatus.WaitingForInfo]: 'Waiting for information',
  [ExecutionStatus.Completed]: 'Completed',
};

export type TaskCategory = 'Academics' | 'Career' | 'Personal Admin';

export type TaskPriority = 'high' | 'medium' | 'low';

export type DeliverableType =
  | 'internship-email'
  | 'study-plan'
  | 'report-outline';

export const DELIVERABLE_TYPE_LABELS: Record<DeliverableType, string> = {
  'internship-email': 'Internship application email draft',
  'study-plan': 'Study plan & revision checklist',
  'report-outline': 'Report outline & project checklist',
};

export type DocumentExtractionStatus =
  | 'pending'
  | 'extracted'
  | 'failed'
  | 'pending_integration';

export type DocumentRole = 'cv' | 'job_description' | 'general';

export interface TaskAttachment {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  sizeLabel: string;
  uploadedAt: string;
  extractionStatus: DocumentExtractionStatus;
  note: string;
  documentRole?: DocumentRole;
  extractedText?: string;
  extractionError?: string;
  providerLabel?: string;
}

export interface ExecutionStep {
  id: string;
  title: string;
  completed: boolean;
  /** Set when the step is checked off; cleared when reopened. Absent on steps saved before this field existed. */
  completedAt?: string;
  priority: TaskPriority;
  estimatedMinutes: number;
  notes?: string;
}

export interface TaskAnalysis {
  objective: string;
  category: TaskCategory;
  possibleDeadline: string | null;
  deadlineNote: string;
  keyRequirements: string[];
  missingInformation: string[];
  potentialBlockers: string[];
  suggestedPriority: TaskPriority;
  priorityRationale: string;
  actionableSteps: ExecutionStep[];
  recommendedNextAction: string;
  deliverableLabel: string;
  suggestedDeliverableType: DeliverableType;
  analyzedAt: string;
  providerLabel: string;
}

export interface InternshipRequirement {
  qualification: string;
  jobDescriptionEvidence: string;
}

export interface MatchedInternshipQualification {
  qualification: string;
  cvEvidence: string;
}

export interface UnclearInternshipQualification {
  qualification: string;
  reason: string;
}

export interface PartialInternshipQualification {
  qualification: string;
  cvEvidence: string;
  reason: string;
}

export type CvJdRequirementStatus = 'matched' | 'partial' | 'missing' | 'unable_to_verify';

export interface CvJdRequirementComparison {
  qualification: string;
  jobDescriptionEvidence: string;
  status: CvJdRequirementStatus;
  cvEvidence?: string;
  explanation: string;
}

export interface CvJdSuitabilityAssessment {
  verdict: 'Strong fit' | 'Partial fit' | 'Weak fit';
  reasoning: string;
}

export interface PrioritizedCvRecommendation {
  qualification: string;
  status: Exclude<CvJdRequirementStatus, 'matched'>;
  priority: 'high' | 'medium';
  cvEvidence?: string;
  recommendation: string;
}

export interface CvImprovementSuggestion {
  qualification: string;
  suggestion: string;
}

export interface InternshipCvAnalysis {
  requiredQualifications: InternshipRequirement[];
  matchedQualifications: MatchedInternshipQualification[];
  missingQualifications: string[];
  unclearQualifications: UnclearInternshipQualification[];
  partialQualifications?: PartialInternshipQualification[];
  cvImprovementSuggestions: CvImprovementSuggestion[];
  requirementComparisons?: CvJdRequirementComparison[];
  suitabilityAssessment?: CvJdSuitabilityAssessment;
  prioritizedRecommendations?: PrioritizedCvRecommendation[];
  analyzedAt: string;
  providerLabel: string;
}

export interface RescueDeliverable {
  title: string;
  type: DeliverableType;
  content: string;
}

export interface RescuePlan {
  id: string;
  taskId?: string;
  struggleSummary: string;
  situationSummary: string;
  likelyBlocker: string;
  blockerExplanation: string;
  tenMinuteAction: string;
  actionSteps: string[];
  deliverable: RescueDeliverable;
  estimatedMinutes: number;
  createdAt: string;
  providerLabel: string;
}

export interface RescueSessionRecord {
  id: string;
  taskId?: string;
  taskTitle: string;
  actionStepId?: string;
  likelyBlocker: string;
  actionCompleted: string;
  deliverableId?: string;
  completedAt: string;
}

export interface Deliverable {
  id: string;
  responsibilityId?: string | null;
  taskTitle?: string;
  title: string;
  type: DeliverableType;
  content: string;
  origin: 'ai-draft' | 'rescue-sprint' | 'manual';
  /** Explicitly tracks whether the user has personally sent/submitted this work outside UNSTUCK. */
  externallyCompleted: boolean;
  externalNote?: string;
  createdAt: string;
  updatedAt: string;
  /** Per-entity edit counter for cross-tab sync. Absent on records saved before sync existed (treated as 0). */
  version?: number;
  /** Stable id of the tab that made the latest edit. Breaks ties between equal versions. */
  writerId?: string;
  providerLabel: string;
}

export interface ActivityEntry {
  id: string;
  kind:
    | 'task_created'
    | 'task_updated'
    | 'status_changed'
    | 'action_completed'
    | 'action_reopened'
    | 'deliverable_created'
    | 'deliverable_saved'
    | 'deliverable_external'
    | 'rescue_completed';
  message: string;
  taskId?: string;
  deliverableId?: string;
  timestamp: string;
}

export interface CreateTaskInput {
  rawInput: string;
  category: TaskCategory;
  deadline?: string;
  attachments?: TaskAttachment[];
  internshipCvAnalysis?: InternshipCvAnalysis;
}

export interface RescueRequestInput {
  struggle: string;
  frictionHint?: string;
  task?: Responsibility;
  recommendedActionStepId?: string;
}

export interface Responsibility {
  id: string;
  title: string;
  description: string;
  category: TaskCategory;
  priority: TaskPriority;
  estimatedMinutes: number;
  progress: number;
  nextStep: string;
  deliverableLabel: string;
  deadline?: string;
  completedAt?: string;
  attachments: TaskAttachment[];
  internshipCvAnalysis?: InternshipCvAnalysis;
  prismAssessment?: {
    urgency: {level: TaskPriority; source: 'prism' | 'deterministic'; confidence: number | null};
    blocker: {category: string; source: 'prism' | 'deterministic'; confidence: number | null};
  };
  status: ExecutionStatus;
  steps: ExecutionStep[];
  analysis?: TaskAnalysis;
  createdAt: string;
  updatedAt: string;
  /** Per-entity edit counter for cross-tab sync. Absent on records saved before sync existed (treated as 0). */
  version?: number;
  /** Stable id of the tab that made the latest edit. Breaks ties between equal versions. */
  writerId?: string;
}

export interface PersistedAppState {
  schemaVersion: number;
  tasks: Responsibility[];
  deliverables: Deliverable[];
  rescueSessions: RescueSessionRecord[];
  activityLog: ActivityEntry[];
  /** Append-only deletion records. Optional so older saved state still loads. */
  taskTombstones?: Tombstone[];
  deliverableTombstones?: Tombstone[];
  updatedAt: string;
}

export interface Tombstone {
  id: string;
  version: number;
  writerId: string;
  deletedAt: string;
}

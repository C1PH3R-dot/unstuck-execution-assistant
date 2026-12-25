import type {
  CreateTaskInput,
  DeliverableType,
  InternshipCvAnalysis,
  RescuePlan,
  RescueRequestInput,
  Responsibility,
  TaskAnalysis,
  TaskAttachment,
} from '../../types';

export interface GeneratedDeliverableDraft {
  title: string;
  type: DeliverableType;
  content: string;
  providerLabel: string;
}

/**
 * Provider contract for UNSTUCK task intelligence, Rescue Mode, and deliverables.
 *
 * Swap `mockTaskIntelligenceProvider` with a Sarvam 105B implementation
 * (via a server-side proxy route) without changing UI or hook consumers.
 */
export interface TaskIntelligenceProvider {
  readonly id: string;
  readonly displayName: string;
  analyzeTask(input: CreateTaskInput): Promise<TaskAnalysis>;
  analyzeInternshipCv(
    attachments: TaskAttachment[]
  ): Promise<InternshipCvAnalysis>;
  generateRescuePlan(input: RescueRequestInput): Promise<RescuePlan>;
  generateDeliverable(
    task: Responsibility,
    type: DeliverableType
  ): Promise<GeneratedDeliverableDraft>;
}

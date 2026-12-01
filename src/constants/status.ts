import type {
  ComplaintStatus,
  HypothesisReviewStatus,
  InterventionStatus,
  LanguageCode,
  RecommendationStatus,
  UserRole,
} from '@/types/domain';

export type BadgeTone = 'neutral' | 'info' | 'success' | 'warning' | 'danger';

export const ROLE_LABELS: Record<UserRole, string> = {
  system_admin: 'System Administrator',
  department_officer: 'Department Officer',
  analyst: 'Analyst / Senior Officer',
};

export const LANGUAGE_LABELS: Record<LanguageCode, string> = {
  hi: 'Hindi (हिन्दी)',
  en: 'English',
  hinglish: 'Hinglish',
};

export const COMPLAINT_STATUS_META: Record<
  ComplaintStatus,
  { label: string; tone: BadgeTone }
> = {
  open: { label: 'Open', tone: 'info' },
  in_progress: { label: 'In Progress', tone: 'warning' },
  resolved: { label: 'Resolved', tone: 'success' },
  reopened: { label: 'Reopened', tone: 'danger' },
  escalated: { label: 'Escalated', tone: 'danger' },
};

export const HYPOTHESIS_STATUS_META: Record<
  HypothesisReviewStatus,
  { label: string; tone: BadgeTone }
> = {
  pending_review: { label: 'Pending Review', tone: 'warning' },
  accepted: { label: 'Accepted by Officer', tone: 'success' },
  modified: { label: 'Modified by Officer', tone: 'info' },
  rejected: { label: 'Rejected', tone: 'danger' },
};

export const RECOMMENDATION_STATUS_META: Record<
  RecommendationStatus,
  { label: string; tone: BadgeTone }
> = {
  pending_review: { label: 'Pending Review', tone: 'warning' },
  approved: { label: 'Approved', tone: 'success' },
  rejected: { label: 'Rejected', tone: 'danger' },
  converted_to_intervention: { label: 'Intervention Created', tone: 'info' },
};

export const INTERVENTION_STATUS_META: Record<
  InterventionStatus,
  { label: string; tone: BadgeTone }
> = {
  proposed: { label: 'Proposed', tone: 'info' },
  under_review: { label: 'Under Review', tone: 'warning' },
  approved: { label: 'Approved', tone: 'info' },
  in_progress: { label: 'In Progress', tone: 'warning' },
  completed: { label: 'Completed', tone: 'success' },
  rejected: { label: 'Rejected', tone: 'danger' },
};

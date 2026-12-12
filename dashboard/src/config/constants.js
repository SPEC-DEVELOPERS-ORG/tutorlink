export const ADMIN_ROUTES = {
  LOGIN: '/login',
  CHANGE_PASSWORD: '/change-password',
  OVERVIEW: '/',
  USERS: '/users',
  TUTOR_PROFILES: '/tutor-profiles',
  DOCUMENTS: '/documents',
  REPORTS: '/reports',
  REVIEWS: '/reviews',
  ACCOUNTS: '/accounts',
  STATISTICS: '/statistics',
};

export const USER_ROLES = ['parent', 'tutor', 'admin'];

export const ACCOUNT_STATUSES = ['active', 'warned', 'suspended', 'deactivated'];

export const PROFILE_APPROVAL_STATUSES = [
  'pending',
  'approved',
  'rejected',
  'corrections_requested',
];

export const CREDENTIAL_STATUSES = [
  'unsubmitted',
  'pending',
  'verified',
  'rejected',
  'corrections_requested',
];

export const REPORT_STATUSES = ['pending', 'under_review', 'resolved', 'dismissed'];

export const REPORT_CATEGORY_LABELS = {
  safety_concern: 'Safety Concern',
  inappropriate_behavior: 'Inappropriate Behavior',
  misleading_profile: 'Misleading Profile',
  no_show: 'No Show / Reliability',
  harassment: 'Harassment',
  spam: 'Spam',
  other: 'Other',
};

export const REVIEW_MODERATION_STATUSES = ['published', 'flagged', 'hidden', 'removed'];

export const STATUS_LABELS = {
  active: 'Active',
  warned: 'Warned',
  suspended: 'Suspended',
  deactivated: 'Deactivated',
  pending: 'Pending',
  approved: 'Approved',
  rejected: 'Rejected',
  corrections_requested: 'Corrections Requested',
  unsubmitted: 'Not Submitted',
  verified: 'Verified',
  under_review: 'Under Review',
  resolved: 'Resolved',
  dismissed: 'Dismissed',
  published: 'Published',
  flagged: 'Flagged',
  hidden: 'Hidden',
  removed: 'Removed',
};

import { GitFork, Table2, ClipboardCheck } from 'lucide-react';

export const OTP_LENGTH = 6;

export const NAV_TABS = [
  { id: 'tree', label: 'Family Tree', icon: GitFork },
  { id: 'ledger', label: 'Generation Ledger', icon: Table2 },
  { id: 'checklist', label: 'Research Checklist', icon: ClipboardCheck },
];

export const BRANCH_OPTIONS = [
  { id: 'all', label: 'All' },
  { id: 'paternal', label: 'Paternal' },
  { id: 'maternal', label: 'Maternal' },
];

export const CHECKLIST_CATEGORIES = [
  { id: 'family_oral_history', label: 'Oral History' },
  { id: 'archive_research', label: 'Archive Research' },
  { id: 'other', label: 'Other' },
];

export const GENDER_OPTIONS = [
  { value: 'Unknown', label: 'Unknown' },
  { value: 'M', label: 'Male' },
  { value: 'F', label: 'Female' },
  { value: 'Other', label: 'Other' },
];

export const ONBOARDING_GENDER_OPTIONS = [
  { value: 'Unknown', label: 'Prefer not to say / Unknown' },
  { value: 'M', label: 'Male' },
  { value: 'F', label: 'Female' },
  { value: 'Other', label: 'Other' },
];

export const VERIFICATION_STATUS_OPTIONS = [
  { value: 'pending', label: 'Pending Verification' },
  { value: 'verified', label: 'Verified' },
];

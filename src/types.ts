export type Sensitivity = 'green' | 'yellow' | 'red';
export type Role = 'teacher' | 'staff' | 'admin';
export type DocType = 'plan' | 'report' | 'draft' | 'letter' | 'notice';
export type SourceType = 'regulation' | 'guideline' | 'manual' | 'curriculum';
export type TaskStatus = 'todo' | 'doing' | 'done';
export type TaskPriority = 'high' | 'medium' | 'low';
export type DraftStatus = 'draft' | 'review' | 'exported' | 'archived';

export interface Session {
  uid: string;
  name: string;
  role: Role;
  signedInAt: string;
  demo: boolean;
  email?: string;
  isMaster?: boolean;
}

export interface School {
  id: string;
  name: string;
  district: string;
  createdAt: string;
}

export interface SchoolAffiliation {
  schoolName: string;
  district: string;
}

export interface Member {
  uid: string;
  schoolId: string;
  role: Role;
  displayName: string;
  department: string;
  email?: string;
  createdAt: string;
}

export interface DocumentTemplate {
  id: string;
  schoolId: string;
  type: DocType;
  title: string;
  description: string;
  requiredSections: string[];
  hwpxPreset: string;
  sensitivity: Sensitivity;
  updatedAt: string;
}

export interface SourceDocument {
  id: string;
  schoolId: string;
  type: SourceType;
  title: string;
  publisher: string;
  documentNumber?: string;
  effectiveDate?: string;
  expiresDate?: string;
  department?: string;
  sensitivity: Sensitivity;
  pageCount?: number;
  chunkCount: number;
  summary?: string;
  updatedAt: string;
}

export interface SourceChunk {
  id: string;
  sourceId: string;
  heading: string;
  clause?: string;
  page?: number;
  text: string;
  answer?: string;
  conditions?: string[];
  exceptions?: string[];
  keywords?: string[];
}

export interface Citation {
  sourceId: string;
  title: string;
  clause?: string;
  page?: number;
  quote: string;
}

export interface ChecklistItem {
  id: string;
  label: string;
  checked: boolean;
  required?: boolean;
}

export interface ScheduleItem {
  date: string;
  item: string;
  note?: string;
}

export interface BudgetItem {
  item: string;
  amount: number;
  note?: string;
}

export interface DraftVersion {
  id: string;
  label: string;
  createdAt: string;
  format: 'hwpx' | 'pdf' | 'markdown';
  filename: string;
  validation: 'pass' | 'warn';
}

export type DraftSnapshotSource = 'manual' | 'ai' | 'export' | 'restore' | 'auto';

export interface DraftSnapshot {
  id: string;
  label: string;
  createdAt: string;
  authorUid: string;
  source: DraftSnapshotSource;
  title: string;
  contentMarkdown: string;
}

export interface DocumentDraft {
  id: string;
  schoolId: string;
  authorUid: string;
  templateId: string;
  title: string;
  titleOptions: string[];
  type: DocType;
  topic: string;
  sensitivity: Sensitivity;
  status: DraftStatus;
  contentMarkdown: string;
  schedule: ScheduleItem[];
  budget: BudgetItem[];
  attachments: string[];
  citations: Citation[];
  checklist: ChecklistItem[];
  versions: DraftVersion[];
  snapshots: DraftSnapshot[];
  lastCheck?: FormatCheck;
  compareNotes?: string;
  memo?: string;
  aiGenerated: boolean;
  generationMasked?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PolicyQuery {
  id: string;
  schoolId: string;
  uid: string;
  question: string;
  answer: string;
  citations: Citation[];
  conditions: string[];
  exceptions: string[];
  confidence: 'high' | 'medium' | 'low' | 'none';
  needsHumanCheck: boolean;
  provider?: 'local' | 'remote' | 'guard';
  model?: string;
  feedback?: 'helpful' | 'not_helpful';
  createdAt: string;
}

export interface Notice {
  id: string;
  schoolId: string;
  title: string;
  publisher: string;
  receivedAt: string;
  rawText: string;
  storagePath?: string;
  sensitivity: Sensitivity;
  status: 'new' | 'extracted' | 'confirmed';
  extractedTaskIds: string[];
  createdAt: string;
}

export interface Task {
  id: string;
  schoolId: string;
  title: string;
  dueDate: string;
  dueTime?: string;
  ownerUid: string;
  status: TaskStatus;
  priority: TaskPriority;
  sourceNoticeId?: string;
  linkedDraftId?: string;
  sourceQuote?: string;
  submissionTo?: string;
  format?: string;
  requiredDocuments?: string[];
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export type AuditAction =
  | 'login'
  | 'logout'
  | 'draft.create'
  | 'draft.update'
  | 'draft.delete'
  | 'draft.snapshot'
  | 'draft.restore'
  | 'ai.generate'
  | 'ai.check'
  | 'ai.ask'
  | 'ai.extract'
  | 'ai.briefing'
  | 'doc.export'
  | 'task.create'
  | 'task.update'
  | 'task.delete'
  | 'policy.feedback'
  | 'source.create'
  | 'source.delete'
  | 'template.create'
  | 'template.delete'
  | 'quality.feedback'
  | 'settings.update'
  | 'data.reset';

export interface AuditLog {
  id: string;
  schoolId: string;
  actorUid: string;
  actorName: string;
  action: AuditAction;
  targetType: string;
  targetId?: string;
  targetTitle?: string;
  model?: string;
  tokensIn?: number;
  tokensOut?: number;
  detail?: string;
  createdAt: string;
}

export type AiOperation =
  | 'docGenerate'
  | 'docCheck'
  | 'docCompare'
  | 'policyAsk'
  | 'noticeExtract'
  | 'briefingGenerate';

export interface AiUsageRecord {
  id: string;
  schoolId: string;
  uid: string;
  date: string;
  operation: AiOperation;
  tokensIn: number;
  tokensOut: number;
  costUsd: number;
  createdAt: string;
}

export interface HwpxFormTemplate {
  id: string;
  name: string;
  size: number;
  base64: string;
  fields: string[];
  uploadedAt: string;
  lastUsedAt?: string;
}

export interface ManagedUser {
  id: string;
  email: string;
  displayName: string;
  role: Role;
  department: string;
  schoolName?: string;
  district?: string;
  active: boolean;
  isMaster: boolean;
  uid?: string;
  createdAt: string;
  updatedAt: string;
  lastLoginAt?: string;
}

export interface QualityFeedback {
  id: string;
  uid: string;
  targetType: 'draft' | 'notice';
  targetId: string;
  targetTitle: string;
  rating: 'helpful' | 'not_helpful';
  comment?: string;
  createdAt: string;
}

export interface FormatCheckIssue {
  severity: 'major' | 'minor' | 'info';
  field: string;
  message: string;
  fix?: string;
}

export interface FormatCheck {
  score: number;
  issues: FormatCheckIssue[];
  rules: Record<'numbering' | 'margins' | 'font' | 'date' | 'attachments', 'pass' | 'warn' | 'fail'>;
  checkedAt: string;
}

export interface DateCandidate {
  date: string;
  time?: string;
  quote: string;
  sourceIndex: number;
}

export interface ExtractedTask {
  title: string;
  dueDate: string;
  dueTime?: string;
  submissionTo?: string;
  format?: string;
  requiredDocuments: string[];
  priority: TaskPriority;
  sourceQuote: string;
}

export interface NoticeExtraction {
  noticeTitle: string;
  publisher: string;
  receivedAt: string;
  tasks: ExtractedTask[];
  dateCandidates: DateCandidate[];
  ambiguities: string[];
}

export interface PolicyAnswer {
  answer: string;
  citations: Citation[];
  conditions: string[];
  exceptions: string[];
  confidence: 'high' | 'medium' | 'low' | 'none';
  needsHumanCheck: boolean;
  relatedSourceIds: string[];
}

export interface GeneratedTone {
  tone: 'formal' | 'concise' | 'warm';
  label: string;
  body: string;
}

export interface GeneratedDraft {
  titleOptions: string[];
  title: string;
  topic: string;
  contentMarkdown: string;
  schedule: ScheduleItem[];
  budget: BudgetItem[];
  attachments: string[];
  citations: Citation[];
  checklist: ChecklistItem[];
  toneVariants?: GeneratedTone[];
  notes: string[];
}

export interface Toast {
  id: string;
  tone: 'success' | 'info' | 'warn' | 'danger';
  title: string;
  message?: string;
}

export interface AppSettings {
  fontScale: 100 | 115 | 130;
  dailyAiQuota: number;
  retentionYears: number;
  aiProvider: 'auto' | 'local';
}

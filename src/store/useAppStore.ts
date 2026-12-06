import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type {
  AiOperation,
  AiUsageRecord,
  AppSettings,
  AuditAction,
  AuditLog,
  Citation,
  DocumentDraft,
  DocumentTemplate,
  DraftSnapshot,
  DraftSnapshotSource,
  FormatCheck,
  GeneratedDraft,
  HwpxFormTemplate,
  ManagedUser,
  Member,
  QualityFeedback,
  Notice,
  NoticeExtraction,
  PolicyQuery,
  Role,
  School,
  SchoolAffiliation,
  Sensitivity,
  Session,
  SourceChunk,
  SourceDocument,
  Task,
  Toast,
} from '../types';
import { buildSeedData, type SeedData } from '../data/seed';
import { DEMO_SCHOOL_ID } from '../lib/constants';
import { nowISO, todayISO } from '../lib/dates';
import { uid } from '../lib/utils';
import { addSnapshotToList, defaultSnapshotLabel, snapshotCharCount } from '../lib/versionHistory';
import { REAL_FIELDTRIP_CHUNKS, REAL_FIELDTRIP_SOURCE } from '../data/realFieldTripGuide';

interface CreateDraftInput {
  template: DocumentTemplate;
  generated: GeneratedDraft;
  memo: string;
  masked: boolean;
  sensitivity?: Sensitivity;
  manual?: boolean;
}

interface TaskInput {
  title: string;
  dueDate: string;
  dueTime?: string;
  ownerUid: string;
  priority: Task['priority'];
  sourceNoticeId?: string;
  linkedDraftId?: string;
  sourceQuote?: string;
  submissionTo?: string;
  format?: string;
  requiredDocuments?: string[];
  notes?: string;
  status?: Task['status'];
}

interface AppState extends SeedData {
  session: Session | null;
  toasts: Toast[];
  lastBriefingAt: string | null;
  affiliation: SchoolAffiliation;
  workspaceSchool: Pick<School, 'name' | 'district'>;
  signIn: (input: { uid?: string; name: string; role: Role }) => void;
  setAuthSession: (profile: ManagedUser) => void;
  signOut: () => void;
  createDraft: (input: CreateDraftInput) => string;
  updateDraft: (id: string, patch: Partial<DocumentDraft>) => void;
  deleteDraft: (id: string) => void;
  applyGenerated: (id: string, generated: GeneratedDraft, memo: string, masked: boolean) => void;
  toggleChecklist: (draftId: string, itemId: string) => void;
  addChecklistItem: (draftId: string, label: string) => void;
  addCitationToDraft: (draftId: string, citation: Citation) => boolean;
  removeCitation: (draftId: string, index: number) => void;
  saveFormatCheck: (draftId: string, check: FormatCheck) => void;
  markExported: (
    draftId: string,
    version: { label: string; filename: string; format: 'hwpx' | 'pdf' | 'markdown'; validation: 'pass' | 'warn' },
  ) => void;
  createSnapshot: (input: {
    draftId: string;
    source: DraftSnapshotSource;
    label?: string;
    title?: string;
    contentMarkdown?: string;
  }) => DraftSnapshot | null;
  restoreSnapshot: (draftId: string, snapshotId: string) => DraftSnapshot | null;
  addPolicyQuery: (query: Omit<PolicyQuery, 'id' | 'schoolId' | 'uid' | 'createdAt'>) => string;
  givePolicyFeedback: (id: string, feedback: 'helpful' | 'not_helpful') => void;
  addNotice: (input: { title: string; publisher: string; receivedAt: string; rawText: string; sensitivity: Sensitivity }) => string;
  confirmExtraction: (noticeId: string, extraction: NoticeExtraction, tasks: ExtractedTaskInput[]) => string[];
  markNoticeExtracted: (noticeId: string) => void;
  addTask: (input: TaskInput) => string;
  updateTask: (id: string, patch: Partial<Task>) => void;
  deleteTask: (id: string) => void;
  addSource: (input: {
    document: Omit<SourceDocument, 'id' | 'schoolId' | 'chunkCount' | 'updatedAt'>;
    chunks: Array<Omit<SourceChunk, 'id' | 'sourceId'>>;
  }) => string;
  deleteSource: (id: string) => void;
  addFormTemplate: (input: { name: string; size: number; base64: string; fields: string[] }) => string;
  deleteFormTemplate: (id: string) => void;
  markFormTemplateUsed: (id: string) => void;
  submitQualityFeedback: (input: {
    targetType: QualityFeedback['targetType'];
    targetId: string;
    targetTitle: string;
    rating: QualityFeedback['rating'];
    comment?: string;
  }) => void;
  updateMemberRole: (memberUid: string, role: Role) => void;
  updateSchool: (patch: Partial<Pick<School, 'name' | 'district'>>) => void;
  setSchoolContext: (input: {
    workspace: Pick<School, 'name' | 'district'>;
    mine: SchoolAffiliation;
  }) => void;
  setMyAffiliation: (mine: SchoolAffiliation) => void;
  setWorkspaceSchool: (workspace: Pick<School, 'name' | 'district'>) => void;
  updateSettings: (patch: Partial<AppSettings>) => void;
  recordAiCall: (input: {
    action: AuditAction;
    operation: AiOperation;
    targetType: string;
    targetId?: string;
    targetTitle?: string;
    tokensIn: number;
    tokensOut: number;
    costUsd: number;
    model?: string;
    detail?: string;
  }) => void;
  addAudit: (input: {
    action: AuditAction;
    targetType: string;
    targetId?: string;
    targetTitle?: string;
    detail?: string;
    tokensIn?: number;
    tokensOut?: number;
    model?: string;
  }) => void;
  markBriefingGenerated: (meta?: { tokensIn?: number; tokensOut?: number; costUsd?: number; model?: string; detail?: string }) => void;
  resetDemo: () => void;
  showToast: (toast: Omit<Toast, 'id'>) => void;
  dismissToast: (id: string) => void;
}

type ExtractedTaskInput = Omit<Task, 'id' | 'schoolId' | 'createdAt' | 'updatedAt' | 'status'> & { status?: Task['status'] };

function actorOf(state: AppState): { uid: string; name: string } {
  if (state.session) return { uid: state.session.uid, name: state.session.name };
  return { uid: 'system', name: '시스템' };
}

function makeToast(tone: Toast['tone'], title: string, message?: string): Toast {
  return { id: uid('toast'), tone, title, message };
}

const seed = buildSeedData();

function makeSnapshot(input: {
  authorUid: string;
  source: DraftSnapshotSource;
  label?: string;
  title: string;
  contentMarkdown: string;
  createdAt?: string;
}): DraftSnapshot {
  return {
    id: uid('snap'),
    label: input.label?.trim() || defaultSnapshotLabel(input.source),
    createdAt: input.createdAt ?? nowISO(),
    authorUid: input.authorUid,
    source: input.source,
    title: input.title,
    contentMarkdown: input.contentMarkdown,
  };
}

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      ...seed,
      session: null,
      toasts: [],
      lastBriefingAt: null,
      affiliation: { schoolName: '', district: '' },
      workspaceSchool: { name: seed.school.name, district: seed.school.district },

      setAuthSession: (profile) => {
        const state = get();
        const memberUid = profile.uid ?? `google-${profile.email}`;
        const existing = state.members.find(
          (member) => member.uid === memberUid || (member.email && member.email.toLowerCase() === profile.email.toLowerCase()),
        );
        const member: Member = {
          uid: existing?.uid ?? memberUid,
          schoolId: DEMO_SCHOOL_ID,
          role: profile.role,
          displayName: profile.displayName,
          department: profile.department || (profile.role === 'admin' ? '관리자' : profile.role === 'staff' ? '교무행정실' : '교사'),
          email: profile.email,
          createdAt: existing?.createdAt ?? nowISO(),
        };
        set({
          members: existing
            ? state.members.map((item) => (item.uid === existing.uid ? member : item))
            : [member, ...state.members],
          session: {
            uid: member.uid,
            name: profile.displayName,
            role: profile.role,
            signedInAt: nowISO(),
            demo: false,
            email: profile.email,
            isMaster: profile.isMaster,
          },
        });
      },

      signIn: ({ uid: memberUid, name, role }) => {
        const state = get();
        let member = memberUid
          ? state.members.find((m) => m.uid === memberUid)
          : state.members.find((m) => m.displayName === name && m.role === role);
        if (!member) {
          member = {
            uid: uid('u'),
            schoolId: DEMO_SCHOOL_ID,
            role,
            displayName: name.trim() || '교사',
            department: role === 'admin' ? '관리자' : role === 'staff' ? '교무행정실' : '교사',
            createdAt: nowISO(),
          };
          set({ members: [...state.members, member] });
        }
        const session: Session = {
          uid: member.uid,
          name: member.displayName,
          role: member.role,
          signedInAt: nowISO(),
          demo: true,
          isMaster: false,
        };
        set({ session });
        get().addAudit({
          action: 'login',
          targetType: 'session',
          detail: `${role === 'teacher' ? '교사' : role === 'staff' ? '부장·행정' : '관리자'} 체험 로그인`,
        });
      },

      signOut: () => {
        const state = get();
        if (state.session) {
          get().addAudit({ action: 'logout', targetType: 'session' });
        }
        set({
          session: null,
          affiliation: { schoolName: '', district: '' },
          school: { ...state.school, ...state.workspaceSchool },
        });
      },

      createDraft: ({ template, generated, memo, masked, sensitivity, manual }) => {
        const state = get();
        const actor = actorOf(state);
        const id = uid('draft');
        const resolvedSensitivity = sensitivity ?? template.sensitivity;
        const draft: DocumentDraft = {
          id,
          schoolId: DEMO_SCHOOL_ID,
          authorUid: actor.uid,
          templateId: template.id,
          title: generated.title,
          titleOptions: generated.titleOptions,
          type: template.type,
          topic: generated.topic,
          sensitivity: resolvedSensitivity,
          status: 'draft',
          contentMarkdown: generated.contentMarkdown,
          schedule: generated.schedule,
          budget: generated.budget,
          attachments: generated.attachments,
          citations: generated.citations,
          checklist: generated.checklist,
          versions: [],
          snapshots: [],
          memo,
          aiGenerated: !manual,
          generationMasked: masked,
          createdAt: nowISO(),
          updatedAt: nowISO(),
        };
        set({ drafts: [draft, ...state.drafts] });
        get().addAudit({
          action: 'draft.create',
          targetType: 'draft',
          targetId: id,
          targetTitle: draft.title,
          detail: `${manual ? '빈 문서' : 'AI 초안'} · 민감도 ${resolvedSensitivity}${masked ? ' · 마스킹 적용' : ''}`,
        });
        get().showToast({ tone: 'success', title: '초안을 문서실에 저장했습니다', message: '이제 내용을 다듬고 서식을 확인하세요.' });
        return id;
      },

      updateDraft: (id, patch) => {
        const state = get();
        set({
          drafts: state.drafts.map((draft) => (draft.id === id ? { ...draft, ...patch, updatedAt: nowISO() } : draft)),
        });
      },

      deleteDraft: (id) => {
        const state = get();
        const target = state.drafts.find((draft) => draft.id === id);
        set({
          drafts: state.drafts.filter((draft) => draft.id !== id),
          tasks: state.tasks.map((task) => (task.linkedDraftId === id ? { ...task, linkedDraftId: undefined } : task)),
        });
        if (target) {
          get().addAudit({ action: 'draft.delete', targetType: 'draft', targetId: id, targetTitle: target.title });
          get().showToast({ tone: 'info', title: '문서를 삭제했습니다', message: target.title });
        }
      },

      applyGenerated: (id, generated, memo, masked) => {
        const state = get();
        const target = state.drafts.find((draft) => draft.id === id);
        const actor = actorOf(state);
        const previousContent = target?.contentMarkdown.trim() ?? '';
        const shouldSnapshot =
          Boolean(target) &&
          previousContent.length > 0 &&
          (target!.contentMarkdown !== generated.contentMarkdown || target!.title !== generated.title);
        const snapshot = shouldSnapshot && target
          ? makeSnapshot({
              authorUid: actor.uid,
              source: 'ai',
              label: 'AI 초안 교체 전',
              title: target.title,
              contentMarkdown: target.contentMarkdown,
            })
          : null;
        set({
          drafts: state.drafts.map((draft) =>
            draft.id === id
              ? {
                  ...draft,
                  title: generated.title,
                  titleOptions: generated.titleOptions,
                  contentMarkdown: generated.contentMarkdown,
                  schedule: generated.schedule,
                  budget: generated.budget,
                  attachments: generated.attachments,
                  citations: generated.citations,
                  checklist: generated.checklist,
                  snapshots: snapshot ? addSnapshotToList(draft.snapshots, snapshot) : draft.snapshots,
                  memo,
                  aiGenerated: true,
                  generationMasked: masked,
                  updatedAt: nowISO(),
                }
              : draft,
          ),
        });
        get().addAudit({
          action: 'ai.generate',
          targetType: 'draft',
          targetId: id,
          targetTitle: generated.title,
          detail: `${masked ? 'AI 초안 재생성 · 마스킹 적용' : 'AI 초안 재생성'}${snapshot ? ' · 이전 본문 자동 기록' : ''}`,
        });
      },

      toggleChecklist: (draftId, itemId) => {
        const state = get();
        set({
          drafts: state.drafts.map((draft) =>
            draft.id === draftId
              ? {
                  ...draft,
                  checklist: draft.checklist.map((item) =>
                    item.id === itemId ? { ...item, checked: !item.checked } : item,
                  ),
                  updatedAt: nowISO(),
                }
              : draft,
          ),
        });
      },

      addChecklistItem: (draftId, label) => {
        const state = get();
        if (!label.trim()) return;
        set({
          drafts: state.drafts.map((draft) =>
            draft.id === draftId
              ? {
                  ...draft,
                  checklist: [...draft.checklist, { id: uid('chk'), label: label.trim(), checked: false }],
                  updatedAt: nowISO(),
                }
              : draft,
          ),
        });
      },

      addCitationToDraft: (draftId, citation) => {
        const state = get();
        const draft = state.drafts.find((item) => item.id === draftId);
        if (!draft) return false;
        const duplicate = draft.citations.some(
          (item) => item.sourceId === citation.sourceId && item.clause === citation.clause && item.quote === citation.quote,
        );
        if (duplicate) {
          get().showToast({ tone: 'info', title: '이미 인용된 근거입니다' });
          return false;
        }
        get().updateDraft(draftId, { citations: [...draft.citations, citation] });
        get().addAudit({
          action: 'draft.update',
          targetType: 'draft',
          targetId: draftId,
          targetTitle: draft.title,
          detail: `규정 인용 추가 · ${citation.title}${citation.clause ? ` ${citation.clause}` : ''}`,
        });
        get().showToast({ tone: 'success', title: '문서에 인용을 넣었습니다', message: citation.title });
        return true;
      },

      removeCitation: (draftId, index) => {
        const state = get();
        const draft = state.drafts.find((item) => item.id === draftId);
        if (!draft) return;
        get().updateDraft(draftId, { citations: draft.citations.filter((_, i) => i !== index) });
      },

      saveFormatCheck: (draftId, check) => {
        get().updateDraft(draftId, { lastCheck: check });
      },

      markExported: (draftId, version) => {
        const state = get();
        const draft = state.drafts.find((item) => item.id === draftId);
        if (!draft) return;
        const actor = actorOf(state);
        const nextVersion = {
          id: uid('ver'),
          label: version.label,
          createdAt: nowISO(),
          format: version.format,
          filename: version.filename,
          validation: version.validation,
        };
        const snapshot = draft.contentMarkdown.trim()
          ? makeSnapshot({
              authorUid: actor.uid,
              source: 'export',
              label: `v${draft.versions.length + 1} 내보내기 전`,
              title: draft.title,
              contentMarkdown: draft.contentMarkdown,
            })
          : null;
        get().updateDraft(draftId, {
          versions: [...draft.versions, nextVersion],
          snapshots: snapshot ? addSnapshotToList(draft.snapshots, snapshot) : draft.snapshots,
          status: 'exported',
        });
        get().addAudit({
          action: 'doc.export',
          targetType: 'draft',
          targetId: draftId,
          targetTitle: draft.title,
          detail: `${version.label} · ${version.format.toUpperCase()} · 검증 ${version.validation === 'pass' ? '통과' : '경고'}${snapshot ? ' · 본문 자동 기록' : ''}`,
        });
      },

      createSnapshot: ({ draftId, source, label, title, contentMarkdown }) => {
        const state = get();
        const draft = state.drafts.find((item) => item.id === draftId);
        if (!draft) return null;
        const nextContent = contentMarkdown ?? draft.contentMarkdown;
        if (!nextContent.trim()) return null;
        const actor = actorOf(state);
        const snapshot = makeSnapshot({
          authorUid: actor.uid,
          source,
          label,
          title: title ?? draft.title,
          contentMarkdown: nextContent,
        });
        set({
          drafts: state.drafts.map((item) =>
            item.id === draftId
              ? { ...item, snapshots: addSnapshotToList(item.snapshots, snapshot) }
              : item,
          ),
        });
        get().addAudit({
          action: 'draft.snapshot',
          targetType: 'draft',
          targetId: draftId,
          targetTitle: snapshot.title,
          detail: `${snapshot.label} · ${snapshotCharCount(snapshot.contentMarkdown).toLocaleString('ko-KR')}자`,
        });
        return snapshot;
      },

      restoreSnapshot: (draftId, snapshotId) => {
        const state = get();
        const draft = state.drafts.find((item) => item.id === draftId);
        const snapshot = draft?.snapshots.find((item) => item.id === snapshotId);
        if (!draft || !snapshot) return null;
        const actor = actorOf(state);
        const changed =
          draft.title !== snapshot.title || draft.contentMarkdown !== snapshot.contentMarkdown;
        const backup = changed
          ? makeSnapshot({
              authorUid: actor.uid,
              source: 'restore',
              label: '복원 전 자동 저장',
              title: draft.title,
              contentMarkdown: draft.contentMarkdown,
            })
          : null;
        set({
          drafts: state.drafts.map((item) =>
            item.id === draftId
              ? {
                  ...item,
                  title: snapshot.title,
                  contentMarkdown: snapshot.contentMarkdown,
                  snapshots: backup ? addSnapshotToList(item.snapshots, backup) : item.snapshots,
                  updatedAt: nowISO(),
                }
              : item,
          ),
        });
        get().addAudit({
          action: 'draft.restore',
          targetType: 'draft',
          targetId: draftId,
          targetTitle: snapshot.title,
          detail: `"${snapshot.label}" 기록으로 복원${backup ? ' · 복원 전 자동 저장' : ''}`,
        });
        return snapshot;
      },

      addPolicyQuery: (query) => {
        const state = get();
        const actor = actorOf(state);
        const id = uid('q');
        const record: PolicyQuery = {
          ...query,
          id,
          schoolId: DEMO_SCHOOL_ID,
          uid: actor.uid,
          createdAt: nowISO(),
        };
        set({ policyQueries: [record, ...state.policyQueries] });
        return id;
      },

      givePolicyFeedback: (id, feedback) => {
        const state = get();
        const query = state.policyQueries.find((item) => item.id === id);
        set({ policyQueries: state.policyQueries.map((item) => (item.id === id ? { ...item, feedback } : item)) });
        if (query) {
          get().addAudit({
            action: 'policy.feedback',
            targetType: 'policy',
            targetId: id,
            targetTitle: query.question,
            detail: feedback === 'helpful' ? '도움됨' : '도움되지 않음',
          });
        }
      },

      addNotice: ({ title, publisher, receivedAt, rawText, sensitivity }) => {
        const state = get();
        const id = uid('notice');
        const notice: Notice = {
          id,
          schoolId: DEMO_SCHOOL_ID,
          title: title.trim() || '제목 없는 공지',
          publisher: publisher.trim() || '출처 미상',
          receivedAt,
          rawText,
          sensitivity,
          status: 'new',
          extractedTaskIds: [],
          createdAt: nowISO(),
        };
        set({ notices: [notice, ...state.notices] });
        get().showToast({ tone: 'success', title: '공지를 인박스에 넣었습니다', message: '이제 AI로 업무와 마감을 추출하세요.' });
        return id;
      },

      markNoticeExtracted: (noticeId) => {
        const state = get();
        set({ notices: state.notices.map((notice) => (notice.id === noticeId ? { ...notice, status: 'extracted' } : notice)) });
      },

      confirmExtraction: (noticeId, extraction, tasks) => {
        const state = get();
        const notice = state.notices.find((item) => item.id === noticeId);
        if (!notice) return [];
        const newTasks: Task[] = tasks.map((task) => ({
          ...task,
          id: uid('task'),
          schoolId: DEMO_SCHOOL_ID,
          sourceNoticeId: noticeId,
          status: task.status ?? 'todo',
          createdAt: nowISO(),
          updatedAt: nowISO(),
        }));
        set({
          tasks: [...newTasks, ...state.tasks],
          notices: state.notices.map((item) =>
            item.id === noticeId
              ? {
                  ...item,
                  status: 'confirmed',
                  extractedTaskIds: [...item.extractedTaskIds, ...newTasks.map((task) => task.id)],
                }
              : item,
          ),
        });
        get().addAudit({
          action: 'task.create',
          targetType: 'notice',
          targetId: noticeId,
          targetTitle: notice.title,
          detail: `교사 확인 후 업무 ${newTasks.length}건 생성 · ${extraction.tasks.map((task) => task.title).join(', ')}`,
        });
        get().showToast({ tone: 'success', title: '일정에 추가했습니다', message: `${newTasks.length}건의 업무가 캘린더에 들어갔습니다.` });
        return newTasks.map((task) => task.id);
      },

      addTask: (input) => {
        const state = get();
        const id = uid('task');
        const task: Task = {
          ...input,
          id,
          schoolId: DEMO_SCHOOL_ID,
          status: input.status ?? 'todo',
          createdAt: nowISO(),
          updatedAt: nowISO(),
        };
        set({ tasks: [task, ...state.tasks] });
        get().addAudit({
          action: 'task.create',
          targetType: 'task',
          targetId: id,
          targetTitle: task.title,
          detail: `마감 ${task.dueDate}${task.dueTime ? ` ${task.dueTime}` : ''}`,
        });
        get().showToast({ tone: 'success', title: '업무를 추가했습니다', message: `${task.title} · ${task.dueDate}` });
        return id;
      },

      updateTask: (id, patch) => {
        const state = get();
        const before = state.tasks.find((task) => task.id === id);
        set({
          tasks: state.tasks.map((task) => (task.id === id ? { ...task, ...patch, updatedAt: nowISO() } : task)),
        });
        if (before) {
          const target = { ...before, ...patch };
          get().addAudit({
            action: 'task.update',
            targetType: 'task',
            targetId: id,
            targetTitle: target.title,
            detail:
              patch.status === 'done'
                ? '완료 처리'
                : patch.status === 'todo' && before.status === 'done'
                  ? '완료 취소'
                  : '업무 정보 수정',
          });
        }
      },

      deleteTask: (id) => {
        const state = get();
        const target = state.tasks.find((task) => task.id === id);
        set({ tasks: state.tasks.filter((task) => task.id !== id) });
        if (target) {
          get().addAudit({ action: 'task.delete', targetType: 'task', targetId: id, targetTitle: target.title });
        }
      },

      addSource: ({ document, chunks }) => {
        const state = get();
        const sourceId = uid('src');
        const nextChunks: SourceChunk[] = chunks.map((chunk) => ({ ...chunk, id: uid('chunk'), sourceId }));
        const source: SourceDocument = {
          ...document,
          id: sourceId,
          schoolId: DEMO_SCHOOL_ID,
          chunkCount: nextChunks.length,
          updatedAt: nowISO(),
        };
        set({
          sources: [source, ...state.sources],
          chunks: [...nextChunks, ...state.chunks],
        });
        get().addAudit({
          action: 'source.create',
          targetType: 'source',
          targetId: sourceId,
          targetTitle: source.title,
          detail: `조항 ${nextChunks.length}개 색인`,
        });
        get().showToast({ tone: 'success', title: '규정 자료를 등록했습니다', message: `${nextChunks.length}개 조항을 검색할 수 있습니다.` });
        return sourceId;
      },

      deleteSource: (id) => {
        const state = get();
        const source = state.sources.find((item) => item.id === id);
        set({
          sources: state.sources.filter((item) => item.id !== id),
          chunks: state.chunks.filter((chunk) => chunk.sourceId !== id),
        });
        if (source) {
          get().addAudit({ action: 'source.delete', targetType: 'source', targetId: id, targetTitle: source.title });
          get().showToast({ tone: 'info', title: '자료를 삭제했습니다', message: source.title });
        }
      },

      addFormTemplate: ({ name, size, base64, fields }) => {
        const state = get();
        const MAX_STORED_FORM_BYTES = 2 * 1024 * 1024;
        const MAX_TOTAL_FORM_BYTES = 2.5 * 1024 * 1024;
        if (size > MAX_STORED_FORM_BYTES) {
          get().showToast({
            tone: 'warn',
            title: '양식은 채울 수 있지만 저장하지 않았습니다',
            message: '브라우저 저장은 2MB 이하 양식만 지원합니다.',
          });
          return '';
        }
        const currentTotal = state.formTemplates.reduce((sum, template) => sum + template.size, 0);
        if (currentTotal + size > MAX_TOTAL_FORM_BYTES) {
          get().showToast({
            tone: 'warn',
            title: '저장 공간이 부족합니다',
            message: '사용하지 않는 양식을 삭제한 뒤 다시 시도해 주세요.',
          });
          return '';
        }
        const existing = state.formTemplates.find((template) => template.name === name && template.size === size);
        const now = nowISO();
        if (existing) {
          set({
            formTemplates: state.formTemplates.map((template) =>
              template.id === existing.id
                ? { ...template, base64, fields, uploadedAt: now, lastUsedAt: now }
                : template,
            ),
          });
          get().addAudit({
            action: 'template.create',
            targetType: 'form-template',
            targetId: existing.id,
            targetTitle: name,
            detail: `HWPX 양식 갱신 · 필드 ${fields.length}개`,
          });
          get().showToast({ tone: 'success', title: 'HWPX 양식을 갱신했습니다', message: name });
          return existing.id;
        }
        if (state.formTemplates.length >= 8) {
          get().showToast({
            tone: 'warn',
            title: '양식은 최대 8개까지 저장할 수 있습니다',
            message: '사용하지 않는 양식을 삭제한 뒤 다시 시도해 주세요.',
          });
          return '';
        }
        const id = uid('form');
        const template: HwpxFormTemplate = {
          id,
          name,
          size,
          base64,
          fields,
          uploadedAt: now,
          lastUsedAt: now,
        };
        set({ formTemplates: [template, ...state.formTemplates] });
        get().addAudit({
          action: 'template.create',
          targetType: 'form-template',
          targetId: id,
          targetTitle: name,
          detail: `HWPX 양식 저장 · 필드 ${fields.length}개`,
        });
        get().showToast({ tone: 'success', title: 'HWPX 양식을 저장했습니다', message: name });
        return id;
      },

      deleteFormTemplate: (id) => {
        const state = get();
        const target = state.formTemplates.find((template) => template.id === id);
        set({ formTemplates: state.formTemplates.filter((template) => template.id !== id) });
        if (target) {
          get().addAudit({ action: 'template.delete', targetType: 'form-template', targetId: id, targetTitle: target.name });
          get().showToast({ tone: 'info', title: 'HWPX 양식을 삭제했습니다', message: target.name });
        }
      },

      markFormTemplateUsed: (id) => {
        const state = get();
        set({
          formTemplates: state.formTemplates.map((template) =>
            template.id === id ? { ...template, lastUsedAt: nowISO() } : template,
          ),
        });
      },

      submitQualityFeedback: ({ targetType, targetId, targetTitle, rating, comment }) => {
        const state = get();
        const actor = actorOf(state);
        const existing = state.qualityFeedback.find(
          (item) => item.uid === actor.uid && item.targetType === targetType && item.targetId === targetId,
        );
        const trimmedComment = comment?.trim();
        if (existing) {
          set({
            qualityFeedback: state.qualityFeedback.map((item) =>
              item.id === existing.id
                ? { ...item, targetTitle, rating, comment: trimmedComment, createdAt: nowISO() }
                : item,
            ),
          });
        } else {
          set({
            qualityFeedback: [
              {
                id: uid('qf'),
                uid: actor.uid,
                targetType,
                targetId,
                targetTitle,
                rating,
                comment: trimmedComment,
                createdAt: nowISO(),
              },
              ...state.qualityFeedback,
            ],
          });
        }
        get().addAudit({
          action: 'quality.feedback',
          targetType,
          targetId,
          targetTitle,
          detail: rating === 'helpful' ? '도움됨' : '도움되지 않음',
        });
        get().showToast({
          tone: 'success',
          title: '품질 의견을 남겼습니다',
          message: '파일럿 품질 콘솔에 반영됩니다.',
        });
      },

      updateMemberRole: (memberUid, role) => {
        const state = get();
        const member = state.members.find((item) => item.uid === memberUid);
        set({ members: state.members.map((item) => (item.uid === memberUid ? { ...item, role } : item)) });
        if (member) {
          get().addAudit({
            action: 'settings.update',
            targetType: 'member',
            targetId: memberUid,
            targetTitle: member.displayName,
            detail: `역할을 ${role}로 변경`,
          });
        }
      },

      updateSchool: (patch) => {
        const workspace = get().workspaceSchool;
        get().setWorkspaceSchool({
          name: patch.name ?? workspace.name,
          district: patch.district ?? workspace.district,
        });
        get().addAudit({ action: 'settings.update', targetType: 'school', targetTitle: get().school.name, detail: '학교 기본 정보 변경' });
        get().showToast({ tone: 'success', title: '학교 기본 정보를 저장했습니다' });
      },

      setSchoolContext: ({ workspace, mine }) => {
        set({
          affiliation: mine,
          workspaceSchool: workspace,
          school: {
            ...get().school,
            name: mine.schoolName.trim() || workspace.name,
            district: mine.district.trim() || workspace.district,
          },
        });
      },

      setMyAffiliation: (mine) => {
        const workspace = get().workspaceSchool;
        set({
          affiliation: mine,
          school: {
            ...get().school,
            name: mine.schoolName.trim() || workspace.name,
            district: mine.district.trim() || workspace.district,
          },
        });
      },

      setWorkspaceSchool: (workspace) => {
        const mine = get().affiliation;
        set({
          workspaceSchool: workspace,
          school: {
            ...get().school,
            name: mine.schoolName.trim() || workspace.name,
            district: mine.district.trim() || workspace.district,
          },
        });
      },

      updateSettings: (patch) => {
        set({ settings: { ...get().settings, ...patch } });
        get().addAudit({ action: 'settings.update', targetType: 'settings', detail: JSON.stringify(patch) });
      },

      recordAiCall: (input) => {
        const state = get();
        const actor = actorOf(state);
        const usage: AiUsageRecord = {
          id: uid('usage'),
          schoolId: DEMO_SCHOOL_ID,
          uid: actor.uid,
          date: todayISO(),
          operation: input.operation,
          tokensIn: input.tokensIn,
          tokensOut: input.tokensOut,
          costUsd: input.costUsd,
          createdAt: nowISO(),
        };
        set({ usage: [usage, ...state.usage] });
        get().addAudit({
          action: input.action,
          targetType: input.targetType,
          targetId: input.targetId,
          targetTitle: input.targetTitle,
          detail: input.detail,
          tokensIn: input.tokensIn,
          tokensOut: input.tokensOut,
          model: input.model ?? 'local-rule-v1',
        });
      },

      addAudit: (input) => {
        const state = get();
        const actor = actorOf(state);
        const log: AuditLog = {
          id: uid('log'),
          schoolId: DEMO_SCHOOL_ID,
          actorUid: actor.uid,
          actorName: actor.name,
          createdAt: nowISO(),
          ...input,
        };
        set({ auditLogs: [log, ...state.auditLogs].slice(0, 500) });
      },

      markBriefingGenerated: (meta) => {
        set({ lastBriefingAt: nowISO() });
        const state = get();
        const actor = actorOf(state);
        get().recordAiCall({
          action: 'ai.briefing',
          operation: 'briefingGenerate',
          targetType: 'briefing',
          targetTitle: '주간 브리핑',
          tokensIn: meta?.tokensIn ?? 1800,
          tokensOut: meta?.tokensOut ?? 420,
          costUsd: meta?.costUsd ?? 0.001,
          model: meta?.model ?? 'local-rule-v1',
          detail: meta?.detail ?? `${actor.name} 주간 브리핑 생성`,
        });
      },

      resetDemo: () => {
        const fresh = buildSeedData();
        set({
          ...fresh,
          session: null,
          toasts: [],
          lastBriefingAt: null,
          affiliation: { schoolName: '', district: '' },
          workspaceSchool: { name: fresh.school.name, district: fresh.school.district },
        });
      },

      showToast: (toast) => {
        set({ toasts: [...get().toasts, makeToast(toast.tone, toast.title, toast.message)] });
      },

      dismissToast: (id) => {
        set({ toasts: get().toasts.filter((toast) => toast.id !== id) });
      },
    }),
    {
      name: 'school-work-desk.v1',
      version: 2,
      storage: createJSONStorage(() => localStorage),
      migrate: (persisted, version) => {
        const data = persisted as Partial<AppState> | undefined;
        if (!data || version >= 2 || !Array.isArray(data.drafts)) return persisted;
        return {
          ...data,
          drafts: data.drafts.map((draft) => ({
            ...draft,
            snapshots: Array.isArray(draft.snapshots) ? draft.snapshots : [],
          })),
        };
      },
      partialize: (state) => {
        const {
          toasts,
          signIn,
          setAuthSession,
          signOut,
          createDraft,
          updateDraft,
          deleteDraft,
          applyGenerated,
          toggleChecklist,
          addChecklistItem,
          addCitationToDraft,
          removeCitation,
          saveFormatCheck,
          markExported,
          createSnapshot,
          restoreSnapshot,
          addPolicyQuery,
          givePolicyFeedback,
          addNotice,
          confirmExtraction,
          markNoticeExtracted,
          addTask,
          updateTask,
          deleteTask,
          addSource,
          deleteSource,
          addFormTemplate,
          deleteFormTemplate,
          markFormTemplateUsed,
          submitQualityFeedback,
          updateMemberRole,
          updateSchool,
          setSchoolContext,
          setMyAffiliation,
          setWorkspaceSchool,
          updateSettings,
          recordAiCall,
          addAudit,
          markBriefingGenerated,
          resetDemo,
          showToast,
          dismissToast,
          ...persisted
        } = state;
        return persisted;
      },
      merge: (persisted, current) => {
        const data = persisted as Partial<AppState> | undefined;
        if (!data) return current;
        const merged = { ...current, ...data };
        if (!merged.workspaceSchool) {
          merged.workspaceSchool = {
            name: current.school.name,
            district: current.school.district,
          };
        }
        if (!merged.affiliation) {
          merged.affiliation = { schoolName: '', district: '' };
        }
        if (!merged.session) {
          merged.school = { ...merged.school, ...merged.workspaceSchool };
        }
        const sources = merged.sources ?? [];
        if (!sources.some((source) => source.id === REAL_FIELDTRIP_SOURCE.id)) {
          merged.sources = [...sources, REAL_FIELDTRIP_SOURCE];
        }
        const chunks = merged.chunks ?? [];
        if (!chunks.some((chunk) => chunk.sourceId === REAL_FIELDTRIP_SOURCE.id)) {
          merged.chunks = [...chunks, ...REAL_FIELDTRIP_CHUNKS];
        }
        return merged;
      },
    },
  ),
);

export function useCurrentMember(): Member | undefined {
  return useAppStore((state) => state.members.find((member) => member.uid === state.session?.uid));
}

export function useMemberName(uidValue?: string): string {
  return useAppStore((state) => state.members.find((member) => member.uid === uidValue)?.displayName ?? '알 수 없음');
}

export function usageToday(usage: AiUsageRecord[], memberUid?: string): AiUsageRecord[] {
  const today = todayISO();
  return usage.filter((item) => item.date === today && (!memberUid || item.uid === memberUid));
}

export function canUseAi(state: Pick<AppState, 'usage' | 'settings' | 'session'>): boolean {
  return usageToday(state.usage, state.session?.uid).length < state.settings.dailyAiQuota;
}

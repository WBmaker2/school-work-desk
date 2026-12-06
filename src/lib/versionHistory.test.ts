import { beforeEach, describe, expect, it } from 'vitest';
import { buildSeedData } from '../data/seed';
import { addSnapshotToList, compareSnapshot, SNAPSHOT_LIMIT } from './versionHistory';
import { useAppStore } from '../store/useAppStore';
import type { DraftSnapshot, GeneratedDraft } from '../types';

const seed = buildSeedData();

function loginAsKim() {
  useAppStore.getState().signIn({ uid: 'u-kim', name: '김하늘', role: 'teacher' });
}

function snapshot(overrides: Partial<DraftSnapshot> = {}): DraftSnapshot {
  return {
    id: `snap-test-${Math.random().toString(16).slice(2)}`,
    label: '테스트 기록',
    createdAt: '2026-12-06T09:00:00+09:00',
    authorUid: 'u-kim',
    source: 'manual',
    title: '테스트 문서',
    contentMarkdown: '첫 줄\n둘째 줄',
    ...overrides,
  };
}

describe('draft snapshot helpers', () => {
  it('keeps the newest snapshots and enforces the limit', () => {
    let list: DraftSnapshot[] = [];
    for (let index = 0; index < SNAPSHOT_LIMIT + 3; index += 1) {
      list = addSnapshotToList(
        list,
        snapshot({ id: `snap-${index}`, label: `기록 ${index}`, contentMarkdown: `본문 ${index}` }),
      );
    }
    expect(list).toHaveLength(SNAPSHOT_LIMIT);
    expect(list[0].label).toBe(`기록 ${SNAPSHOT_LIMIT + 2}`);
    expect(list[list.length - 1].label).toBe('기록 3');
  });

  it('does not duplicate an identical body from the same source', () => {
    const first = snapshot({ id: 'snap-a', label: 'A', source: 'export' });
    const list = addSnapshotToList([first], snapshot({ id: 'snap-b', label: 'B', source: 'export' }));
    expect(list).toHaveLength(1);
    expect(list[0].id).toBe('snap-b');
  });

  it('keeps a manual record when the same body is exported', () => {
    const manual = snapshot({ id: 'snap-a', label: '결재 전', source: 'manual' });
    const list = addSnapshotToList([manual], snapshot({ id: 'snap-b', label: 'v1 내보내기 전', source: 'export' }));
    expect(list).toHaveLength(2);
    expect(list.map((item) => item.id)).toEqual(['snap-b', 'snap-a']);
  });

  it('compares a saved body with the current body', () => {
    const base = snapshot({ contentMarkdown: '# 제목\n\n예산 1,000원\n안전 계획' });
    const result = compareSnapshot(base, '# 제목\n\n예산 2,000원\n안전 계획\n비상 연락망');
    expect(result.totalChanges).toBeGreaterThan(0);
    expect(result.diff.added).toBeGreaterThan(0);
    expect(result.diff.removed).toBeGreaterThan(0);
    expect(result.rows.some((row) => row.kind === 'changed')).toBe(true);
  });
});

describe('draft snapshot store', () => {
  beforeEach(() => {
    useAppStore.getState().resetDemo();
    loginAsKim();
  });

  it('saves the current body as a manual record with an audit entry', () => {
    const before = useAppStore.getState().drafts.find((draft) => draft.id === 'draft-family-letter')!;
    const created = useAppStore.getState().createSnapshot({
      draftId: 'draft-family-letter',
      source: 'manual',
      label: '결재 전',
      title: before.title,
      contentMarkdown: '결재 전에 확인한 본문입니다.',
    });
    expect(created?.label).toBe('결재 전');
    const after = useAppStore.getState().drafts.find((draft) => draft.id === 'draft-family-letter')!;
    expect(after.snapshots[0].label).toBe('결재 전');
    expect(after.snapshots[0].contentMarkdown).toBe('결재 전에 확인한 본문입니다.');
    const audit = useAppStore.getState().auditLogs[0];
    expect(audit.action).toBe('draft.snapshot');
    expect(audit.detail).toContain('결재 전');
    expect(audit.detail).not.toContain('결재 전에 확인한 본문');
  });

  it('records the previous body before AI replaces it', () => {
    const original = useAppStore.getState().drafts.find((draft) => draft.id === 'draft-fieldtrip')!;
    const generated: GeneratedDraft = {
      title: '새 현장체험학습 계획서',
      titleOptions: ['새 현장체험학습 계획서'],
      topic: '현장체험학습',
      contentMarkdown: '# 새 본문',
      schedule: [],
      budget: [],
      attachments: [],
      citations: [],
      checklist: [],
      notes: [],
    };
    useAppStore.getState().applyGenerated('draft-fieldtrip', generated, '메모', false);
    const after = useAppStore.getState().drafts.find((draft) => draft.id === 'draft-fieldtrip')!;
    expect(after.title).toBe('새 현장체험학습 계획서');
    expect(after.contentMarkdown).toBe('# 새 본문');
    expect(after.snapshots[0].source).toBe('ai');
    expect(after.snapshots[0].contentMarkdown).toBe(original.contentMarkdown);
    expect(useAppStore.getState().auditLogs[0].detail).toContain('이전 본문 자동 기록');
  });

  it('records the body before HWPX export', () => {
    useAppStore.getState().markExported('draft-family-letter', {
      label: 'v1',
      filename: '가정통신문.hwpx',
      format: 'hwpx',
      validation: 'pass',
    });
    const after = useAppStore.getState().drafts.find((draft) => draft.id === 'draft-family-letter')!;
    expect(after.versions).toHaveLength(1);
    expect(after.snapshots[0].source).toBe('export');
    expect(after.snapshots[0].label).toBe('v1 내보내기 전');
    expect(useAppStore.getState().auditLogs[0].detail).toContain('본문 자동 기록');
  });

  it('restores a record and keeps the pre-restore body as a new record', () => {
    const target = useAppStore.getState().drafts.find((draft) => draft.id === 'draft-fieldtrip')!;
    const seedRecord = target.snapshots[0];
    useAppStore.getState().updateDraft('draft-fieldtrip', {
      title: '현재 작업 중 제목',
      contentMarkdown: '현재 작업 중 본문',
    });
    const restored = useAppStore.getState().restoreSnapshot('draft-fieldtrip', seedRecord.id);
    expect(restored?.id).toBe(seedRecord.id);
    const after = useAppStore.getState().drafts.find((draft) => draft.id === 'draft-fieldtrip')!;
    expect(after.title).toBe(seedRecord.title);
    expect(after.contentMarkdown).toBe(seedRecord.contentMarkdown);
    expect(after.snapshots[0].source).toBe('restore');
    expect(after.snapshots[0].contentMarkdown).toBe('현재 작업 중 본문');
    const audit = useAppStore.getState().auditLogs[0];
    expect(audit.action).toBe('draft.restore');
    expect(audit.detail).toContain('복원 전 자동 저장');
  });
});

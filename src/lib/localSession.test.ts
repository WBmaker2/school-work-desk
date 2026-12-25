import { beforeEach, describe, expect, it } from 'vitest';
import { createLocalSession, LOCAL_SESSION_UID, useAppStore } from '../store/useAppStore';
import { resetStoreWithSeed } from '../test/session';

describe('local session and workspace', () => {
  beforeEach(() => {
    resetStoreWithSeed();
  });

  it('creates a default local admin session without any login', () => {
    const session = createLocalSession();
    expect(session.uid).toBe(LOCAL_SESSION_UID);
    expect(session.role).toBe('admin');
    expect(session.demo).toBe(false);
  });

  it('restores a local session when the persisted session is missing', () => {
    expect(useAppStore.getState().session).toBeNull();
    useAppStore.getState().ensureLocalSession();
    const session = useAppStore.getState().session;
    expect(session?.uid).toBe(LOCAL_SESSION_UID);
    expect(session?.role).toBe('admin');
  });

  it('applies the workspace school when the user has no affiliation', () => {
    const before = useAppStore.getState().school;
    useAppStore.getState().setSchoolContext({
      workspace: { name: '새학교초등학교', district: '새교육지원청' },
      mine: { schoolName: '', district: '' },
    });
    const after = useAppStore.getState().school;
    expect(after.name).toBe('새학교초등학교');
    expect(after.district).toBe('새교육지원청');
    expect(after.id).toBe(before.id);
  });

  it('prefers the school and district the user registered', () => {
    useAppStore.getState().setSchoolContext({
      workspace: { name: '기본학교', district: '기본교육청' },
      mine: { schoolName: '내학교', district: '내교육청' },
    });
    const state = useAppStore.getState();
    expect(state.school.name).toBe('내학교');
    expect(state.school.district).toBe('내교육청');
    expect(state.workspaceSchool.name).toBe('기본학교');
  });

  it('falls back to the workspace value for a blank affiliation field', () => {
    useAppStore.getState().setSchoolContext({
      workspace: { name: '기본학교', district: '기본교육청' },
      mine: { schoolName: '내학교', district: '' },
    });
    expect(useAppStore.getState().school.name).toBe('내학교');
    expect(useAppStore.getState().school.district).toBe('기본교육청');
  });

  it('returns to the workspace school when the user clears their affiliation', () => {
    useAppStore.getState().setSchoolContext({
      workspace: { name: '기본학교', district: '기본교육청' },
      mine: { schoolName: '내학교', district: '내교육청' },
    });
    useAppStore.getState().setMyAffiliation({ schoolName: '', district: '' });
    expect(useAppStore.getState().school.name).toBe('기본학교');
    expect(useAppStore.getState().school.district).toBe('기본교육청');
  });

  it('resets to an empty workspace with only generic templates and keeps a local session', () => {
    useAppStore.getState().resetWorkspace();
    const state = useAppStore.getState();
    expect(state.session?.uid).toBe(LOCAL_SESSION_UID);
    expect(state.members).toHaveLength(0);
    expect(state.drafts).toHaveLength(0);
    expect(state.sources).toHaveLength(0);
    expect(state.chunks).toHaveLength(0);
    expect(state.notices).toHaveLength(0);
    expect(state.tasks).toHaveLength(0);
    expect(state.templates.length).toBeGreaterThan(0);
    expect(state.school.name).toBe('우리 학교');
  });
});

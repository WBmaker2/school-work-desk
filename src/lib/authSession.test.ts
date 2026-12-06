import { beforeEach, describe, expect, it } from 'vitest';
import { useAppStore } from '../store/useAppStore';
import { resetStoreWithSeed } from '../test/session';
import type { ManagedUser } from '../types';

function profile(overrides: Partial<ManagedUser> = {}): ManagedUser {
  return {
    id: 'new-teacher@school.kr',
    email: 'new-teacher@school.kr',
    displayName: '새 선생님',
    role: 'teacher',
    department: '3학년',
    active: true,
    isMaster: false,
    uid: 'google-uid-1',
    createdAt: '2026-12-06T00:00:00.000Z',
    updatedAt: '2026-12-06T00:00:00.000Z',
    ...overrides,
  };
}

describe('google auth session', () => {
  beforeEach(() => {
    resetStoreWithSeed();
  });

  it('creates a member and a non-demo session from a Google profile', () => {
    useAppStore.getState().setAuthSession(profile());
    const state = useAppStore.getState();
    expect(state.session?.email).toBe('new-teacher@school.kr');
    expect(state.session?.demo).toBe(false);
    expect(state.session?.isMaster).toBe(false);
    expect(state.members.some((member) => member.email === 'new-teacher@school.kr')).toBe(true);
  });

  it('marks the master account and promotes it to the admin role', () => {
    useAppStore.getState().setAuthSession(
      profile({
        email: 'ketarou85@gmail.com',
        id: 'ketarou85@gmail.com',
        displayName: '마스터 관리자',
        role: 'admin',
        department: '관리자',
        isMaster: true,
      }),
    );
    const state = useAppStore.getState();
    expect(state.session?.isMaster).toBe(true);
    expect(state.session?.role).toBe('admin');
    expect(state.session?.demo).toBe(false);
  });

  it('applies the Firestore workspace school when the user has no affiliation', () => {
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

  it('resets to an empty workspace with only generic templates', () => {
    useAppStore.getState().resetWorkspace();
    const state = useAppStore.getState();
    expect(state.members).toHaveLength(0);
    expect(state.drafts).toHaveLength(0);
    expect(state.sources).toHaveLength(0);
    expect(state.chunks).toHaveLength(0);
    expect(state.notices).toHaveLength(0);
    expect(state.tasks).toHaveLength(0);
    expect(state.templates.length).toBeGreaterThan(0);
    expect(state.school.name).toBe('우리 학교');
  });

  it('clears the session and returns to the workspace school on sign-out', () => {
    useAppStore.getState().setSchoolContext({
      workspace: { name: '기본학교', district: '기본교육청' },
      mine: { schoolName: '내학교', district: '내교육청' },
    });
    useAppStore.getState().setAuthSession(profile());
    useAppStore.getState().signOut();
    const state = useAppStore.getState();
    expect(state.session).toBeNull();
    expect(state.affiliation).toEqual({ schoolName: '', district: '' });
    expect(state.school.name).toBe('기본학교');
    expect(state.school.district).toBe('기본교육청');
  });
});

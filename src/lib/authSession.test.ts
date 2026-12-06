import { beforeEach, describe, expect, it } from 'vitest';
import { useAppStore } from '../store/useAppStore';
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
    useAppStore.getState().resetDemo();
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

  it('keeps demo sessions non-master', () => {
    useAppStore.getState().signIn({ uid: 'u-kim', name: '김하늘', role: 'teacher' });
    const state = useAppStore.getState();
    expect(state.session?.demo).toBe(true);
    expect(state.session?.isMaster).toBe(false);
  });
});

import { buildSeedData } from '../data/seed';
import { useAppStore } from '../store/useAppStore';
import type { ManagedUser } from '../types';

export function resetStoreWithSeed(): void {
  const seed = buildSeedData();
  useAppStore.setState({
    ...seed,
    session: null,
    toasts: [],
    lastBriefingAt: null,
    affiliation: { schoolName: '', district: '' },
    workspaceSchool: { name: seed.school.name, district: seed.school.district },
  });
}

export function signInAsTestUser(overrides: Partial<ManagedUser> = {}): void {
  useAppStore.getState().setAuthSession({
    id: 'u-kim@test.local',
    email: 'u-kim@test.local',
    displayName: '김하늘',
    role: 'teacher',
    department: '3학년 담임',
    active: true,
    isMaster: false,
    uid: 'u-kim',
    createdAt: '2026-12-06T00:00:00.000Z',
    updatedAt: '2026-12-06T00:00:00.000Z',
    ...overrides,
  });
}

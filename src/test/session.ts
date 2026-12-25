import { buildSeedData } from '../data/seed';
import { useAppStore } from '../store/useAppStore';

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

export function signInAsTestUser(overrides: { uid?: string; name?: string; role?: 'teacher' | 'staff' | 'admin' } = {}): void {
  useAppStore.setState({
    session: {
      uid: overrides.uid ?? 'u-kim',
      name: overrides.name ?? '김하늘',
      role: overrides.role ?? 'teacher',
      signedInAt: '2026-12-06T00:00:00.000Z',
      demo: false,
    },
  });
}

import { useEffect } from 'react';
import { useAppStore } from '../store/useAppStore';
import { AdminApiError, fetchSession, fetchWorkspace } from './adminApi';
import { signOutFirebase, subscribeAuth } from './firebaseAuth';
import { STATIC_DEMO } from './deployment';

export function useAuthSession(): void {
  const setAuthSession = useAppStore((state) => state.setAuthSession);
  const setSchoolContext = useAppStore((state) => state.setSchoolContext);
  const setMyAffiliation = useAppStore((state) => state.setMyAffiliation);
  const signOut = useAppStore((state) => state.signOut);
  const showToast = useAppStore((state) => state.showToast);

  useEffect(() => {
    if (STATIC_DEMO) return;
    let active = true;

    const unsubscribe = subscribeAuth(async (user) => {
      if (!active) return;
      if (!user) {
        const current = useAppStore.getState().session;
        if (current && !current.demo) signOut();
        return;
      }
      try {
        const profile = await fetchSession();
        if (!active) return;
        setAuthSession(profile);
        try {
          const context = await fetchWorkspace();
          if (!active) return;
          setSchoolContext({
            workspace: { name: context.school.name, district: context.school.district },
            mine: context.mine,
          });
        } catch {
          if (!active) return;
          setMyAffiliation({
            schoolName: profile.schoolName ?? '',
            district: profile.district ?? '',
          });
        }
      } catch (error) {
        if (!active) return;
        if (error instanceof AdminApiError && error.code === 'NETWORK') {
          showToast({
            tone: 'warn',
            title: '관리자 서버에 연결하지 못했습니다',
            message: '로그인 상태는 유지되지만 사용자 관리 기능을 사용할 수 없습니다.',
          });
          return;
        }
        await signOutFirebase();
        if (!active) return;
        signOut();
        const message =
          error instanceof AdminApiError
            ? error.message
            : '로그인한 계정을 확인하지 못했습니다. 마스터 관리자에게 문의해 주세요.';
        showToast({ tone: 'danger', title: '로그인할 수 없습니다', message });
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [setAuthSession, setSchoolContext, setMyAffiliation, signOut, showToast]);
}

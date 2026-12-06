import { AlertTriangle, ArrowLeft, ArrowRight, BadgeCheck, CheckCircle2, KeyRound, LockKeyhole, ShieldCheck } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import type { AuthCredential } from 'firebase/auth';
import { Badge, Button, Field, Input, Select } from '../components/ui';
import { ROLE_META } from '../lib/constants';
import { AdminApiError, fetchSession } from '../lib/adminApi';
import { STATIC_DEMO } from '../lib/deployment';
import {
  completeGoogleRedirect,
  googleCredentialFromError,
  linkGoogleCredential,
  sendPasswordReset,
  signInWithEmailPassword,
  signInWithGoogle,
  signOutFirebase,
} from '../lib/firebaseAuth';
import { useAppStore } from '../store/useAppStore';
import type { Role } from '../types';

function errorCode(error: unknown): string {
  return error instanceof Error && 'code' in error ? String((error as Error & { code?: string }).code) : '';
}

function googleErrorMessage(error: unknown): string {
  const code = errorCode(error);
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return 'Google 로그인 창이 닫혔습니다. 다시 시도해 주세요.';
  }
  if (code === 'auth/popup-blocked') {
    return '팝업이 차단되었습니다. 팝업을 허용하거나 잠시 후 다시 시도해 주세요.';
  }
  if (code === 'auth/unauthorized-domain') {
    return '이 사이트의 도메인이 Google 로그인에 허용되지 않았습니다. 관리자에게 문의해 주세요.';
  }
  if (code === 'auth/operation-not-allowed') {
    return 'Google 로그인이 아직 활성화되지 않았습니다. 관리자에게 문의해 주세요.';
  }
  if (code === 'auth/network-request-failed') {
    return '네트워크 연결을 확인한 뒤 다시 시도해 주세요.';
  }
  if (code === 'auth/too-many-requests') {
    return '로그인 시도가 너무 많습니다. 잠시 후 다시 시도해 주세요.';
  }
  return 'Google 로그인에 실패했습니다. 잠시 후 다시 시도해 주세요.';
}

function GoogleIcon() {
  return (
    <svg viewBox="0 0 48 48" aria-hidden focusable="false">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}

export default function Login() {
  const members = useAppStore((state) => state.members);
  const session = useAppStore((state) => state.session);
  const school = useAppStore((state) => state.school);
  const signIn = useAppStore((state) => state.signIn);
  const setAuthSession = useAppStore((state) => state.setAuthSession);
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from ?? '/desk';
  const candidates = useMemo(
    () => members.filter((member) => member.schoolId === school.id && member.uid.startsWith('u-')).slice(0, 3),
    [members, school.id],
  );
  const [selectedUid, setSelectedUid] = useState<string>(candidates[0]?.uid ?? '');
  const [customOpen, setCustomOpen] = useState(false);
  const [customName, setCustomName] = useState('');
  const [customRole, setCustomRole] = useState<Role>('teacher');
  const [error, setError] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [emailLoading, setEmailLoading] = useState(false);
  const [emailFallbackOpen, setEmailFallbackOpen] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [pendingGoogle, setPendingGoogle] = useState<{ email: string; credential: AuthCredential } | null>(null);
  const [linkPassword, setLinkPassword] = useState('');
  const [linkLoading, setLinkLoading] = useState(false);
  const [authError, setAuthError] = useState('');
  const [resetMessage, setResetMessage] = useState('');

  const destinationFor = (profile: { isMaster?: boolean }) =>
    profile.isMaster ? '/admin/users' : from.startsWith('/admin') ? '/desk' : from;

  useEffect(() => {
    if (session && !session.demo) {
      const destination = session.isMaster ? '/admin/users' : from.startsWith('/admin') ? '/desk' : from;
      navigate(destination, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.uid, session?.demo, session?.isMaster]);

  useEffect(() => {
    if (STATIC_DEMO) return;
    let active = true;
    completeGoogleRedirect()
      .then(async (user) => {
        if (!active || !user) return;
        try {
          const profile = await fetchSession();
          if (!active) return;
          setAuthSession(profile);
          navigate(destinationFor(profile), { replace: true });
        } catch (err) {
          if (!active) return;
          await signOutFirebase().catch(() => undefined);
          setAuthError(err instanceof AdminApiError ? err.message : '로그인한 계정을 확인하지 못했습니다.');
        }
      })
      .catch((err) => {
        if (active) setAuthError(googleErrorMessage(err));
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const completeEmailLogin = async () => {
    setAuthError('');
    setResetMessage('');
    if (!email.trim() || !password) {
      setAuthError('이메일과 비밀번호를 입력해 주세요.');
      return;
    }
    setEmailLoading(true);
    try {
      await signInWithEmailPassword(email, password);
      const profile = await fetchSession();
      setAuthSession(profile);
      navigate(destinationFor(profile), { replace: true });
    } catch (err) {
      await signOutFirebase().catch(() => undefined);
      if (err instanceof AdminApiError) {
        setAuthError(err.message);
      } else if (err instanceof Error && 'code' in err) {
        const code = String((err as Error & { code: string }).code);
        if (['auth/invalid-credential', 'auth/wrong-password', 'auth/user-not-found'].includes(code)) {
          setAuthError('이메일 또는 비밀번호가 올바르지 않습니다.');
        } else if (code === 'auth/too-many-requests') {
          setAuthError('로그인 시도가 너무 많습니다. 잠시 후 다시 시도해 주세요.');
        } else if (code === 'auth/operation-not-allowed') {
          setAuthError('이메일 로그인이 비활성화되어 있습니다. Google 로그인을 이용해 주세요.');
        } else if (code === 'auth/network-request-failed') {
          setAuthError('네트워크 연결을 확인한 뒤 다시 시도해 주세요.');
        } else {
          setAuthError('로그인에 실패했습니다. 잠시 후 다시 시도해 주세요.');
        }
      } else {
        setAuthError('로그인에 실패했습니다. 잠시 후 다시 시도해 주세요.');
      }
    } finally {
      setEmailLoading(false);
    }
  };

  const completeGoogleLogin = async () => {
    setAuthError('');
    setResetMessage('');
    setPendingGoogle(null);
    setGoogleLoading(true);
    try {
      await signInWithGoogle();
      const profile = await fetchSession();
      setAuthSession(profile);
      navigate(destinationFor(profile), { replace: true });
    } catch (err) {
      if (err instanceof AdminApiError) {
        await signOutFirebase().catch(() => undefined);
        setAuthError(err.message);
        return;
      }
      const code = errorCode(err);
      if (code === 'auth/account-exists-with-different-credential') {
        const credential = googleCredentialFromError(err);
        const targetEmail = (err as { customData?: { email?: string } }).customData?.email ?? '';
        if (credential && targetEmail) {
          setPendingGoogle({ email: targetEmail, credential });
          setLinkPassword('');
          setAuthError('이미 이메일·비밀번호로 등록된 계정입니다. 기존 비밀번호로 한 번 확인하면 Google 로그인과 연결됩니다.');
        } else {
          setAuthError('이미 등록된 이메일 계정이 있습니다. 아래 기존 이메일 로그인을 이용해 주세요.');
          setEmailFallbackOpen(true);
        }
        return;
      }
      if (code === 'auth/popup-blocked') {
        setAuthError('팝업이 차단되어 Google 로그인 페이지로 이동합니다. 잠시만 기다려 주세요.');
        return;
      }
      setAuthError(googleErrorMessage(err));
    } finally {
      setGoogleLoading(false);
    }
  };

  const linkPendingGoogle = async () => {
    if (!pendingGoogle) return;
    setAuthError('');
    if (!linkPassword) {
      setAuthError('기존 비밀번호를 입력해 주세요.');
      return;
    }
    setLinkLoading(true);
    try {
      const user = await signInWithEmailPassword(pendingGoogle.email, linkPassword);
      await linkGoogleCredential(user, pendingGoogle.credential);
      const profile = await fetchSession();
      setAuthSession(profile);
      setPendingGoogle(null);
      setLinkPassword('');
      navigate(destinationFor(profile), { replace: true });
    } catch (err) {
      if (err instanceof AdminApiError) {
        await signOutFirebase().catch(() => undefined);
        setAuthError(err.message);
        return;
      }
      const code = errorCode(err);
      if (['auth/invalid-credential', 'auth/wrong-password', 'auth/user-not-found'].includes(code)) {
        setAuthError('기존 비밀번호가 올바르지 않습니다. 다시 입력하거나 비밀번호를 재설정해 주세요.');
      } else if (code === 'auth/provider-already-linked') {
        const profile = await fetchSession().catch(() => null);
        if (profile) {
          setAuthSession(profile);
          setPendingGoogle(null);
          navigate(destinationFor(profile), { replace: true });
        } else {
          setAuthError('이미 Google 로그인과 연결된 계정입니다. Google 로그인을 다시 시도해 주세요.');
        }
      } else if (code === 'auth/credential-already-in-use') {
        setAuthError('이 Google 계정은 이미 다른 계정에 연결되어 있습니다. 관리자에게 문의해 주세요.');
      } else if (code === 'auth/network-request-failed') {
        setAuthError('네트워크 연결을 확인한 뒤 다시 시도해 주세요.');
      } else {
        setAuthError('Google 로그인 연결에 실패했습니다. 잠시 후 다시 시도해 주세요.');
      }
    } finally {
      setLinkLoading(false);
    }
  };

  const resetPassword = async (targetEmail = email) => {
    setAuthError('');
    setResetMessage('');
    if (!targetEmail.trim()) {
      setAuthError('비밀번호를 재설정할 이메일을 먼저 입력해 주세요.');
      return;
    }
    try {
      await sendPasswordReset(targetEmail);
      setResetMessage(`${targetEmail.trim()}로 비밀번호 재설정 메일을 보냈습니다. 메일함을 확인해 주세요.`);
    } catch {
      setAuthError('비밀번호 재설정 메일을 보내지 못했습니다. 등록된 이메일인지 확인해 주세요.');
    }
  };

  const start = () => {
    if (customOpen) {
      if (!customName.trim()) {
        setError('이름을 입력해 주세요.');
        return;
      }
      signIn({ name: customName.trim(), role: customRole });
    } else {
      const member = members.find((item) => item.uid === selectedUid);
      if (!member) {
        setError('체험 계정을 선택해 주세요.');
        return;
      }
      signIn({ uid: member.uid, name: member.displayName, role: member.role });
    }
    navigate(from, { replace: true });
  };

  return (
    <div className="login-page">
      <div className="login-main">
        <Link to="/" className="back-link">
          <ArrowLeft aria-hidden /> 랜딩으로
        </Link>

        <div className="login-shell">
          <div className="login-heading">
            <div className="eyebrow">교무실 로그인</div>
            <h1>오늘의 책상에<br />앉아 보세요.</h1>
            <p>
              {school.name} 파일럿 workspace입니다. 등록된 Google 계정으로 로그인하거나, 아래 체험 계정으로
              예시 문서·규정·공지를 둘러보세요.
            </p>
          </div>

          {session && (
            <div className="login-session-banner">
              <BadgeCheck aria-hidden />
              <div>
                <strong>{session.name} 선생님으로 이미 로그인되어 있습니다.</strong>
                <span>다른 역할을 확인하려면 아래에서 계정을 바꿀 수 있습니다.</span>
              </div>
              <Button variant="secondary" size="sm" onClick={() => navigate('/desk')}>
                이어서 열기
              </Button>
            </div>
          )}

          <div className="google-login-card">
            <div className="google-login-copy">
              <span className="google-login-icon" aria-hidden><GoogleIcon /></span>
              <div>
                <strong>Google 계정으로 로그인</strong>
                <span>마스터 관리자가 등록한 Google 계정 이메일과 일치해야 합니다.</span>
              </div>
            </div>
            {STATIC_DEMO ? (
              <div className="static-demo-login-note">
                <AlertTriangle aria-hidden />
                <span>정적 데모에서는 Google 로그인을 사용할 수 없습니다. 아래 체험 계정을 이용해 주세요.</span>
              </div>
            ) : (
              <>
                {!pendingGoogle && (
                  <Button
                    type="button"
                    variant="secondary"
                    size="lg"
                    className="google-oauth-btn btn-pulse"
                    loading={googleLoading}
                    onClick={() => void completeGoogleLogin()}
                    icon={<GoogleIcon />}
                  >
                    Google 계정으로 로그인
                  </Button>
                )}
                <p className="google-master-note">
                  마스터 관리자: <strong>ketarou85@gmail.com</strong>
                </p>
                {!emailFallbackOpen && !pendingGoogle && (
                  <button
                    type="button"
                    className="text-link google-fallback-toggle"
                    onClick={() => {
                      setEmailFallbackOpen(true);
                      setAuthError('');
                      setResetMessage('');
                    }}
                  >
                    기존 이메일·비밀번호로 로그인
                  </button>
                )}
              </>
            )}
          </div>

          {pendingGoogle && (
            <div className="google-login-card google-link-card">
              <div className="google-login-copy">
                <span className="google-login-icon" aria-hidden><KeyRound /></span>
                <div>
                  <strong>기존 계정과 Google 연결</strong>
                  <span>
                    <strong>{pendingGoogle.email}</strong> 계정은 이미 이메일·비밀번호로 등록되어 있습니다.
                    기존 비밀번호로 한 번 확인하면 다음부터 Google 로그인을 사용할 수 있습니다.
                  </span>
                </div>
              </div>
              <form
                className="email-login-form"
                onSubmit={(event) => {
                  event.preventDefault();
                  void linkPendingGoogle();
                }}
              >
                <Field label="기존 비밀번호" htmlFor="google-link-password">
                  <Input
                    id="google-link-password"
                    type="password"
                    value={linkPassword}
                    onChange={(event) => {
                      setLinkPassword(event.target.value);
                      setAuthError('');
                    }}
                    autoComplete="current-password"
                    placeholder="기존 비밀번호"
                  />
                </Field>
                <Button type="submit" variant="primary" size="lg" loading={linkLoading} icon={<KeyRound aria-hidden />}>
                  Google 로그인 연결
                </Button>
                <div className="google-link-actions">
                  <button type="button" className="text-link" onClick={() => void resetPassword(pendingGoogle.email)}>
                    비밀번호 재설정 메일 받기
                  </button>
                  <button
                    type="button"
                    className="text-link"
                    onClick={() => {
                      setPendingGoogle(null);
                      setEmailFallbackOpen(true);
                      setAuthError('');
                    }}
                  >
                    기존 이메일로 로그인
                  </button>
                </div>
              </form>
            </div>
          )}

          {emailFallbackOpen && !pendingGoogle && !STATIC_DEMO && (
            <div className="google-login-card email-login-card">
              <div className="google-login-copy">
                <span className="google-login-icon" aria-hidden><KeyRound /></span>
                <div>
                  <strong>기존 이메일·비밀번호로 로그인</strong>
                  <span>Google 로그인으로 연결하기 전 기존 계정을 사용할 때만 필요합니다.</span>
                </div>
              </div>
              <form
                className="email-login-form"
                onSubmit={(event) => {
                  event.preventDefault();
                  void completeEmailLogin();
                }}
              >
                <Field label="이메일" htmlFor="login-email">
                  <Input
                    id="login-email"
                    type="email"
                    value={email}
                    onChange={(event) => {
                      setEmail(event.target.value);
                      setAuthError('');
                    }}
                    autoComplete="username"
                    placeholder="teacher@school.kr"
                  />
                </Field>
                <Field label="비밀번호" htmlFor="login-password">
                  <Input
                    id="login-password"
                    type="password"
                    value={password}
                    onChange={(event) => {
                      setPassword(event.target.value);
                      setAuthError('');
                    }}
                    autoComplete="current-password"
                    placeholder="비밀번호"
                  />
                </Field>
                <Button type="submit" variant="primary" size="lg" loading={emailLoading} icon={<KeyRound aria-hidden />}>
                  로그인
                </Button>
                <button type="button" className="text-link email-reset-link" onClick={() => void resetPassword()}>
                  비밀번호 재설정 메일 받기
                </button>
              </form>
              <button
                type="button"
                className="text-link google-fallback-toggle"
                onClick={() => {
                  setEmailFallbackOpen(false);
                  setAuthError('');
                }}
              >
                Google 로그인으로 돌아가기
              </button>
            </div>
          )}

          {authError && (
            <div className="login-auth-error" role="alert">
              <AlertTriangle aria-hidden />
              <p>{authError}</p>
            </div>
          )}

          {resetMessage && (
            <div className="login-reset-success" role="status">
              <CheckCircle2 aria-hidden />
              <p>{resetMessage}</p>
            </div>
          )}

          <div className="login-divider"><span>또는 체험 계정으로 둘러보기</span></div>

          {!customOpen ? (
            <div className="account-picker" role="radiogroup" aria-label="체험 계정 선택">
              {candidates.map((member) => {
                const selected = member.uid === selectedUid;
                return (
                  <button
                    key={member.uid}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    className={`account-card ${selected ? 'is-selected' : ''}`}
                    onClick={() => {
                      setSelectedUid(member.uid);
                      setError('');
                    }}
                  >
                    <span className="account-avatar" aria-hidden>{member.displayName.slice(0, 1)}</span>
                    <span className="account-copy">
                      <strong>{member.displayName}</strong>
                      <span>{ROLE_META[member.role].label} · {member.department}</span>
                    </span>
                    <span className={`account-check ${selected ? 'is-on' : ''}`} aria-hidden>
                      {selected && <CheckCircle2 />}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="custom-login">
              <Field label="이름" htmlFor="custom-name" required>
                <Input
                  id="custom-name"
                  value={customName}
                  onChange={(event) => {
                    setCustomName(event.target.value);
                    setError('');
                  }}
                  placeholder="예: 홍길동"
                  autoFocus
                />
              </Field>
              <Field label="역할" htmlFor="custom-role" hint="역할에 따라 볼 수 있는 문서와 메뉴가 달라집니다.">
                <Select id="custom-role" value={customRole} onChange={(event) => setCustomRole(event.target.value as Role)}>
                  <option value="teacher">교사 · 내 문서·질문·마감</option>
                  <option value="staff">부장·행정 · 학교 전체 열람</option>
                  <option value="admin">관리자 · 멤버·자료·감사</option>
                </Select>
              </Field>
            </div>
          )}

          {error && <p className="login-error" role="alert">{error}</p>}

          <Button variant="primary" size="lg" className="login-submit btn-pulse" onClick={start}>
            {customOpen ? '새 체험 계정으로 시작' : '선택한 계정으로 시작'} <ArrowRight aria-hidden />
          </Button>

          <button
            type="button"
            className="text-link login-alt"
            onClick={() => {
              setCustomOpen((open) => !open);
              setError('');
            }}
          >
            {customOpen ? '체험 계정 목록으로 돌아가기' : '다른 이름·역할로 시작하기'}
          </button>

          <div className="login-note">
            <LockKeyhole aria-hidden />
            <p>
              체험 계정은 로컬 예시 데이터를 사용합니다. Google 로그인 계정은 마스터 관리자가 등록한
              이메일과 일치해야 하며, 등록되지 않은 계정은 접근할 수 없습니다. 학생 개인정보는 예시 데이터에
              포함되지 않습니다.
            </p>
          </div>
        </div>
      </div>

      <aside className="login-aside">
        <div className="login-aside-grain" aria-hidden />
        <div className="login-aside-content">
          <div className="login-aside-brand">
            <span className="brand-mark brand-mark-on-dark" aria-hidden><span /></span>
            <span>학교 업무 데스크</span>
          </div>
          <div className="login-quote">
            <span className="quote-mark" aria-hidden>“</span>
            <blockquote>
              자료에서 찾지 못한 규정은
              <br />
              그럴듯하게 답하지 않습니다.
            </blockquote>
            <p>규정 레이더의 첫 번째 원칙</p>
          </div>

          <div className="login-rooms">
            <div className="login-room">
              <span>01</span>
              <div><strong>문서실</strong><small>초안 · 서식 · HWPX</small></div>
            </div>
            <div className="login-room">
              <span>02</span>
              <div><strong>규정 레이더</strong><small>근거 · 조항 · 인용</small></div>
            </div>
            <div className="login-room">
              <span>03</span>
              <div><strong>마감 레이더</strong><small>공지 · 일정 · 브리핑</small></div>
            </div>
          </div>

          <div className="login-aside-note">
            <ShieldCheck aria-hidden />
            <div>
              <strong>민감도 게이트 내장</strong>
              <span>빨강 문서는 AI 입력 자체가 차단됩니다.</span>
            </div>
          </div>

          <div className="login-aside-footer">
            <KeyRound aria-hidden />
            <span>Google 로그인 · Firebase Auth</span>
          </div>
        </div>
      </aside>
    </div>
  );
}

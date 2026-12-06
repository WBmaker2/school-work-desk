import { AlertTriangle, ArrowLeft, ArrowRight, BadgeCheck, CheckCircle2, KeyRound, LockKeyhole, ShieldCheck } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Badge, Button, Field, Input, Select } from '../components/ui';
import { ROLE_META } from '../lib/constants';
import { AdminApiError, fetchSession } from '../lib/adminApi';
import { STATIC_DEMO } from '../lib/deployment';
import { sendPasswordReset, signInWithEmailPassword, signOutFirebase } from '../lib/firebaseAuth';
import { useAppStore } from '../store/useAppStore';
import type { Role } from '../types';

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
  const [email, setEmail] = useState('ketarou85@gmail.com');
  const [password, setPassword] = useState('');
  const [emailLoading, setEmailLoading] = useState(false);
  const [authError, setAuthError] = useState('');
  const [resetMessage, setResetMessage] = useState('');

  useEffect(() => {
    if (session && !session.demo) {
      const destination = session.isMaster ? '/admin/users' : from.startsWith('/admin') ? '/desk' : from;
      navigate(destination, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.uid, session?.demo, session?.isMaster]);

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
      const destination = profile.isMaster ? '/admin/users' : from.startsWith('/admin') ? '/desk' : from;
      navigate(destination, { replace: true });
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
          setAuthError('이메일 로그인이 활성화되어 있지 않습니다.');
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

  const resetPassword = async () => {
    setAuthError('');
    setResetMessage('');
    if (!email.trim()) {
      setAuthError('비밀번호를 재설정할 이메일을 먼저 입력해 주세요.');
      return;
    }
    try {
      await sendPasswordReset(email);
      setResetMessage('비밀번호 재설정 메일을 보냈습니다. 메일함을 확인해 주세요.');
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
              {school.name} 파일럿 workspace입니다. 등록된 계정으로 로그인하거나, 아래 체험 계정으로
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

          <div className="google-login-card email-login-card">
            <div className="google-login-copy">
              <span className="google-login-icon" aria-hidden><KeyRound /></span>
              <div>
                <strong>등록된 계정으로 로그인</strong>
                <span>마스터 관리자가 등록한 이메일과 비밀번호를 사용합니다.</span>
              </div>
            </div>
            {STATIC_DEMO ? (
              <div className="static-demo-login-note">
                <AlertTriangle aria-hidden />
                <span>정적 데모에서는 체험 계정만 사용할 수 있습니다. Firebase 배포 사이트에서 로그인을 이용해 주세요.</span>
              </div>
            ) : (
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
                    onChange={(event) => { setEmail(event.target.value); setAuthError(''); }}
                    autoComplete="username"
                    placeholder="ketarou85@gmail.com"
                  />
                </Field>
                <Field label="비밀번호" htmlFor="login-password">
                  <Input
                    id="login-password"
                    type="password"
                    value={password}
                    onChange={(event) => { setPassword(event.target.value); setAuthError(''); }}
                    autoComplete="current-password"
                    placeholder="비밀번호"
                  />
                </Field>
                <Button type="submit" variant="primary" size="lg" className="google-login-btn btn-pulse" loading={emailLoading} icon={<KeyRound aria-hidden />}>
                  로그인
                </Button>
                <button type="button" className="text-link email-reset-link" onClick={() => void resetPassword()}>
                  비밀번호 재설정 메일 받기
                </button>
              </form>
            )}
            <p className="google-master-note">
              마스터 관리자: <strong>ketarou85@gmail.com</strong>
            </p>
          </div>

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
              체험 계정은 로컬 예시 데이터를 사용합니다. 로그인 계정은 Firebase Functions의 사용자
              목록과 연결되며, 등록되지 않은 계정은 접근할 수 없습니다. 학생 개인정보는 예시 데이터에 포함되지
              않습니다.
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
            <span>Firebase Auth · 사용자 관리 연결</span>
          </div>
        </div>
      </aside>
    </div>
  );
}

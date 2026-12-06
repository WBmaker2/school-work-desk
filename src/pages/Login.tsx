import { ArrowLeft, ArrowRight, BadgeCheck, CheckCircle2, KeyRound, LockKeyhole, ShieldCheck } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Badge, Button, Field, Input, Select } from '../components/ui';
import { ROLE_META } from '../lib/constants';
import { useAppStore } from '../store/useAppStore';
import type { Role } from '../types';

export default function Login() {
  const members = useAppStore((state) => state.members);
  const session = useAppStore((state) => state.session);
  const school = useAppStore((state) => state.school);
  const signIn = useAppStore((state) => state.signIn);
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from ?? '/desk';
  const candidates = useMemo(() => members.filter((member) => member.schoolId === school.id).slice(0, 3), [members, school.id]);
  const [selectedUid, setSelectedUid] = useState<string>(candidates[0]?.uid ?? '');
  const [customOpen, setCustomOpen] = useState(false);
  const [customName, setCustomName] = useState('');
  const [customRole, setCustomRole] = useState<Role>('teacher');
  const [error, setError] = useState('');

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
              {school.name} 파일럿 workspace입니다. 아래 체험 계정으로 로그인하면 예시 문서·규정·공지가 그대로
              열립니다.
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
              이 모드는 Google OAuth 대신 로컬 예시 데이터를 사용합니다. 실제 학교 데이터나 학생 정보는 포함되지
              않습니다. 배포 단계에서 Firebase Auth와 학교 workspace로 교체됩니다.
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
            <span>파일럿 로컬 모드 · Google 로그인은 배포 단계에서 연결</span>
          </div>
        </div>
      </aside>
    </div>
  );
}

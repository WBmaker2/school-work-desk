import { ArrowLeft, ArrowRight, KeyRound, LockKeyhole, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { GeminiKeyDialog } from '../components/GeminiKeyDialog';
import { Button } from '../components/ui';
import { useAppStore } from '../store/useAppStore';

export default function Login() {
  const school = useAppStore((state) => state.school);
  const navigate = useNavigate();
  const [keyOpen, setKeyOpen] = useState(false);

  return (
    <div className="login-page">
      <div className="login-main">
        <Link to="/" className="back-link">
          <ArrowLeft aria-hidden /> 랜딩으로
        </Link>

        <div className="login-shell">
          <div className="login-heading">
            <div className="eyebrow">교무실 입장</div>
            <h1>오늘의 책상에<br />앉아 보세요.</h1>
            <p>
              {school.name} workspace입니다. 제미나이 API key를 연결하면 문서 초안·규정 답변·공지 추출에
              Gemini 3.5 Flash Lite를 사용할 수 있습니다.
            </p>
          </div>

          <div className="gemini-entry-card">
            <div className="gemini-entry-copy">
              <span className="gemini-entry-icon" aria-hidden><KeyRound /></span>
              <div>
                <strong>제미나이 API key 입력</strong>
                <span>Google AI Studio에서 발급한 Gemini API key를 연결해 주세요.</span>
              </div>
            </div>
            <Button
              type="button"
              variant="primary"
              size="lg"
              className="gemini-entry-btn btn-pulse"
              onClick={() => setKeyOpen(true)}
              icon={<KeyRound />}
            >
              제미나이 API key 입력
            </Button>
          </div>

          <Link to="/desk" className="btn btn-secondary btn-md gemini-entry-skip">
            키 없이 로컬 엔진으로 열기 <ArrowRight aria-hidden />
          </Link>

          <div className="login-note">
            <LockKeyhole aria-hidden />
            <p>
              API key는 이 브라우저에만 저장되고 서버에 보관되지 않습니다. 키를 연결하지 않아도
              로컬 규칙 엔진으로 문서·규정·공지 기능을 모두 사용할 수 있습니다.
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
            <span>Gemini API · 사용자별 BYOK</span>
          </div>
        </div>
      </aside>

      <GeminiKeyDialog
        open={keyOpen}
        onClose={() => setKeyOpen(false)}
        onConnected={() => {
          setKeyOpen(false);
          navigate('/desk', { replace: true });
        }}
      />
    </div>
  );
}

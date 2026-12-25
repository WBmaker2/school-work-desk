import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Info,
  KeyRound,
  Loader2,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  clearGeminiKey,
  getGeminiKey,
  isValidGeminiKeyFormat,
  maskGeminiKey,
  setGeminiKey,
  subscribeGeminiKey,
} from '../lib/ai/byok';
import { getAiStatus, RemoteAiError, verifyGeminiApiKey } from '../lib/ai/remote';
import { useAppStore } from '../store/useAppStore';
import { Button, Field, Input, Modal } from './ui';

const AI_STUDIO_API_KEY_URL = 'https://aistudio.google.com/apikey';

type ConnectionCheck =
  | { status: 'idle' }
  | { status: 'checking' }
  | { status: 'ok'; model: string; checkedAt: string }
  | { status: 'error'; message: string };

function checkedTimeLabel(): string {
  return new Date().toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' });
}

interface GeminiKeyDialogProps {
  open: boolean;
  onClose: () => void;
  onConnected?: () => void;
}

export function GeminiKeyDialog({ open, onClose, onConnected }: GeminiKeyDialogProps) {
  const session = useAppStore((state) => state.session);
  const showToast = useAppStore((state) => state.showToast);
  const uid = session?.uid ?? null;
  const [keyInput, setKeyInput] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [replaceOpen, setReplaceOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [, setKeyVersion] = useState(0);
  const [connection, setConnection] = useState<ConnectionCheck>({ status: 'idle' });
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'danger' | 'info'; message: string } | null>(null);

  useEffect(() => subscribeGeminiKey(() => setKeyVersion((value) => value + 1)), []);

  useEffect(() => {
    if (!open) return;
    setKeyInput('');
    setShowKey(false);
    setReplaceOpen(false);
    setFeedback(null);
    const existing = getGeminiKey(uid);
    if (!existing) {
      setConnection({ status: 'idle' });
      return;
    }
    let active = true;
    setConnection({ status: 'checking' });
    verifyGeminiApiKey(existing)
      .then((verified) => {
        if (!active) return;
        setConnection({ status: 'ok', model: verified.model, checkedAt: checkedTimeLabel() });
      })
      .catch((err) => {
        if (!active) return;
        setConnection({
          status: 'error',
          message: err instanceof Error ? err.message : '연결을 확인하지 못했습니다.',
        });
      });
    return () => {
      active = false;
    };
  }, [open, uid]);

  const storedKey = getGeminiKey(uid);
  const hasStoredKey = Boolean(storedKey);

  const saveKey = async () => {
    const candidate = keyInput.trim();
    if (!isValidGeminiKeyFormat(candidate)) {
      setFeedback({
        tone: 'danger',
        message: '제미나이 API key 형식을 확인해 주세요. AI Studio에서 발급한 AIza... 키를 붙여넣어 주세요.',
      });
      return;
    }
    setSaving(true);
    setFeedback(null);
    setConnection({ status: 'checking' });
    try {
      const verified = await verifyGeminiApiKey(candidate);
      setGeminiKey(uid, candidate);
      await getAiStatus(true);
      setKeyInput('');
      setShowKey(false);
      setReplaceOpen(false);
      setConnection({ status: 'ok', model: verified.model, checkedAt: checkedTimeLabel() });
      setFeedback({ tone: 'success', message: '제미나이 API key를 연결했습니다. 아래에서 연결 상태를 확인할 수 있습니다.' });
      showToast({ tone: 'success', title: '제미나이 API key를 연결했습니다', message: '이제 내 키로 Gemini 3.5 Flash Lite를 사용합니다.' });
    } catch (err) {
      if (
        err instanceof RemoteAiError &&
        ['AI_AUTH', 'AI_KEY_INVALID', 'AI_MODEL_UNAVAILABLE', 'AI_KEY_REQUIRED'].includes(err.code)
      ) {
        setConnection({ status: 'error', message: err.message });
        setFeedback({ tone: 'danger', message: err.message });
      } else {
        setGeminiKey(uid, candidate);
        await getAiStatus(true);
        setKeyInput('');
        setShowKey(false);
        setReplaceOpen(false);
        setConnection({
          status: 'error',
          message: '지금은 연결 확인을 완료하지 못했습니다. 잠시 후 "연결 확인"을 다시 눌러 주세요.',
        });
        setFeedback({
          tone: 'info',
          message: '키를 이 브라우저에 저장했습니다. 연결 확인은 잠시 후 "연결 확인"을 다시 눌러 주세요.',
        });
        showToast({
          tone: 'warn',
          title: '키를 저장했지만 연결 확인은 보류되었습니다',
          message: err instanceof Error ? err.message : '잠시 후 다시 확인해 주세요.',
        });
      }
    } finally {
      setSaving(false);
    }
  };

  const verifyStoredKey = async () => {
    if (!storedKey) return;
    setVerifying(true);
    setFeedback(null);
    setConnection({ status: 'checking' });
    try {
      const verified = await verifyGeminiApiKey(storedKey);
      await getAiStatus(true);
      setConnection({ status: 'ok', model: verified.model, checkedAt: checkedTimeLabel() });
    } catch (err) {
      setConnection({
        status: 'error',
        message: err instanceof Error ? err.message : '연결을 확인하지 못했습니다.',
      });
    } finally {
      setVerifying(false);
    }
  };

  const disconnectKey = () => {
    clearGeminiKey(uid);
    setKeyInput('');
    setShowKey(false);
    setReplaceOpen(false);
    setConnection({ status: 'idle' });
    setFeedback({ tone: 'info', message: '제미나이 API key 연결을 해제했습니다. 이제 로컬 규칙 엔진으로 동작합니다.' });
    showToast({ tone: 'info', title: '제미나이 API key 연결을 해제했습니다', message: '이 브라우저에서 키를 삭제했습니다.' });
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="제미나이 API key 입력"
      description="Google AI Studio에서 발급한 Gemini API key를 연결하면 Gemini 3.5 Flash Lite로 문서 초안·규정 답변·공지 추출·브리핑을 사용할 수 있습니다."
      size="md"
      footer={
        <>
          <span className="modal-footer-note">
            <ShieldCheck aria-hidden /> 키는 이 브라우저에만 저장되고 서버에 보관되지 않습니다.
          </span>
          <Button variant="secondary" onClick={onClose}>닫기</Button>
          {hasStoredKey && connection.status === 'ok' && (
            <Button variant="primary" onClick={() => (onConnected ? onConnected() : onClose())}>
              완료
            </Button>
          )}
        </>
      }
    >
      <div className="gemini-key-dialog">
        <div className="gemini-key-guide">
          <strong>이렇게 연결하세요</strong>
          <ol>
            <li>아래 <b>AI Studio에서 API 키 발급받기</b> 버튼을 눌러 Google AI Studio를 엽니다.</li>
            <li>Google 계정으로 로그인한 뒤 <code>Create API key</code>를 눌러 새 키를 만듭니다.</li>
            <li><code>AIza...</code>로 시작하는 키를 복사해 아래 입력란에 붙여넣고 <b>연결하고 확인</b>을 누릅니다.</li>
          </ol>
          <a
            className="btn btn-secondary gemini-studio-link"
            href={AI_STUDIO_API_KEY_URL}
            target="_blank"
            rel="noreferrer"
          >
            <ExternalLink aria-hidden />
            <span>AI Studio에서 API 키 발급받기</span>
          </a>
        </div>

        <div className="byok-box">
          {hasStoredKey && !replaceOpen ? (
            <>
              <div className="byok-status">
                <span className="byok-status-icon"><KeyRound aria-hidden /></span>
                <div>
                  <strong>연결된 제미나이 API key</strong>
                  <code>{maskGeminiKey(storedKey)}</code>
                </div>
                <span className="badge badge-navy">연결됨</span>
              </div>
              <div
                className={`gemini-connection-check is-${connection.status}`}
                role="status"
                aria-live="polite"
              >
                {connection.status === 'checking' ? (
                  <Loader2 className="spin" aria-hidden />
                ) : connection.status === 'ok' ? (
                  <CheckCircle2 aria-hidden />
                ) : connection.status === 'error' ? (
                  <AlertTriangle aria-hidden />
                ) : (
                  <Info aria-hidden />
                )}
                <span>
                  {connection.status === 'checking' && '연결 확인 중...'}
                  {connection.status === 'ok' &&
                    `정상 연결됨 · ${connection.model} 모델을 사용할 수 있습니다.${connection.checkedAt ? ` (${connection.checkedAt} 확인)` : ''}`}
                  {connection.status === 'error' && `연결 확인 실패 · ${connection.message}`}
                  {connection.status === 'idle' && '아직 연결 상태를 확인하지 않았습니다.'}
                </span>
              </div>
              <div className="form-inline-actions">
                <Button variant="secondary" size="sm" loading={verifying} onClick={() => void verifyStoredKey()}>
                  연결 확인
                </Button>
                <Button variant="ghost" size="sm" icon={<KeyRound aria-hidden />} onClick={() => setReplaceOpen(true)}>
                  키 변경
                </Button>
                <Button variant="ghost" size="sm" icon={<Trash2 aria-hidden />} onClick={disconnectKey}>
                  연결 해제
                </Button>
              </div>
            </>
          ) : (
            <form
              onSubmit={(event) => {
                event.preventDefault();
                void saveKey();
              }}
            >
              <Field
                label="제미나이 API key"
                htmlFor="gemini-key-dialog-input"
                hint={
                  <>
                    Google AI Studio에서 발급한 키를 붙여넣으세요. 키는 이 브라우저에만 저장되며 서버에 보관하지 않습니다.{' '}
                    <a className="byok-link" href={AI_STUDIO_API_KEY_URL} target="_blank" rel="noreferrer">
                      AI Studio에서 키 발급 <ExternalLink aria-hidden />
                    </a>
                  </>
                }
              >
                <div className="byok-input-row">
                  <Input
                    id="gemini-key-dialog-input"
                    type={showKey ? 'text' : 'password'}
                    value={keyInput}
                    onChange={(event) => setKeyInput(event.target.value)}
                    placeholder="AIza..."
                    autoComplete="off"
                    spellCheck={false}
                  />
                  <Button variant="ghost" size="sm" onClick={() => setShowKey((value) => !value)}>
                    {showKey ? '숨기기' : '보기'}
                  </Button>
                </div>
              </Field>
              <div className="form-inline-actions">
                <Button type="submit" variant="primary" loading={saving} icon={<KeyRound aria-hidden />}>
                  연결하고 확인
                </Button>
                {hasStoredKey && (
                  <Button variant="ghost" size="sm" onClick={() => setReplaceOpen(false)}>
                    취소
                  </Button>
                )}
              </div>
            </form>
          )}
          {feedback && (
            <p className={`byok-feedback is-${feedback.tone}`} role={feedback.tone === 'danger' ? 'alert' : 'status'}>
              {feedback.tone === 'success' ? (
                <CheckCircle2 aria-hidden />
              ) : feedback.tone === 'danger' ? (
                <AlertTriangle aria-hidden />
              ) : (
                <Info aria-hidden />
              )}
              <span>{feedback.message}</span>
            </p>
          )}
        </div>

        <p className="muted small gemini-key-note">
          키를 연결하지 않아도 로컬 규칙 엔진으로 모든 기능을 사용할 수 있습니다. Gemini API 사용량·요금은 연결한 Google 계정 기준으로 청구됩니다.
        </p>
      </div>
    </Modal>
  );
}

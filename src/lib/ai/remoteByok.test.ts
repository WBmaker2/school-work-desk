import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useAppStore } from '../../store/useAppStore';
import { setGeminiKey } from './byok';
import {
  getAiStatus,
  getCachedAiStatus,
  remoteFailureNotice,
  RemoteAiError,
  remoteRequest,
  verifyGeminiApiKey,
} from './remote';

const fetchMock = vi.fn();

function jsonResponse(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('BYOK Gemini remote client', () => {
  beforeEach(() => {
    localStorage.clear();
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
    useAppStore.setState({
      session: {
        uid: 'user-1',
        name: '테스트 교사',
        role: 'teacher',
        signedInAt: '2026-12-20T00:00:00.000Z',
        demo: false,
      },
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('marks remote ready only when the server is available and the current user has a key', async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        available: true,
        provider: 'gemini',
        model: 'gemini-3.5-flash-lite',
        requiresUserKey: true,
        tasks: ['docGenerate', 'policyAsk'],
      }),
    );
    let status = await getAiStatus(true);
    expect(status.serverAvailable).toBe(true);
    expect(status.keyPresent).toBe(false);
    expect(status.configured).toBe(false);

    setGeminiKey('user-1', 'AIza-user-one-key-1234567890');
    status = getCachedAiStatus();
    expect(status.configured).toBe(true);
    expect(status.mode).toBe('remote');
    expect(status.model).toBe('gemini-3.5-flash-lite');

    setGeminiKey('user-2', 'AIza-user-two-key-1234567890');
    expect(getCachedAiStatus().configured).toBe(true);

    useAppStore.setState({
      session: {
        uid: 'user-3',
        name: '다른 교사',
        role: 'teacher',
        signedInAt: '2026-12-20T00:00:00.000Z',
        demo: false,
      },
    });
    const otherStatus = await getAiStatus();
    expect(otherStatus.keyPresent).toBe(false);
    expect(otherStatus.configured).toBe(false);
  });

  it('requires a user key and sends it as a BYOK header', async () => {
    await expect(remoteRequest('policyAsk', { question: '질문' })).rejects.toMatchObject({ code: 'AI_KEY_REQUIRED' });
    expect(fetchMock).not.toHaveBeenCalled();

    setGeminiKey('user-1', 'AIza-user-one-key-1234567890');
    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        data: { answer: '답변' },
        usage: { tokensIn: 10, tokensOut: 20 },
        model: 'gemini-3.5-flash-lite',
        provider: 'gemini',
      }),
    );
    const result = await remoteRequest<{ answer: string }>('policyAsk', { question: '질문' });
    expect(result.provider).toBe('gemini');
    expect(result.model).toBe('gemini-3.5-flash-lite');
    const [, init] = fetchMock.mock.calls[0];
    expect((init.headers as Record<string, string>)['x-byok-gemini-key']).toBe('AIza-user-one-key-1234567890');
  });

  it('verifies a key through the server proxy', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ ok: true, provider: 'gemini', model: 'gemini-3.5-flash-lite' }));
    const result = await verifyGeminiApiKey('AIza-user-one-key-1234567890');
    expect(result).toEqual({ ok: true, model: 'gemini-3.5-flash-lite' });
    const [, init] = fetchMock.mock.calls[0];
    expect(JSON.parse(String(init.body))).toEqual({ task: 'verifyKey' });
    expect((init.headers as Record<string, string>)['x-byok-gemini-key']).toBe('AIza-user-one-key-1234567890');
  });

  it('reports a key-specific notice for auth failures', () => {
    const notice = remoteFailureNotice(
      new RemoteAiError('AI_AUTH', 'Gemini API 키가 올바르지 않아요.', 401),
      '로컬 엔진으로 전환했습니다.',
    );
    expect(notice.title).toContain('Gemini API 키');
    expect(notice.message).toContain('로컬 엔진으로 전환했습니다.');
    expect(remoteFailureNotice(new Error('network'), '로컬 전환').title).toContain('원격 AI');
  });
});

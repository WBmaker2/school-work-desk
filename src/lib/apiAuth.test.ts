import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const firebase = vi.hoisted(() => ({ token: null as string | null }));
vi.mock('./firebaseAuth', () => ({
  auth: { authStateReady: async () => undefined },
  currentIdToken: async () => firebase.token,
}));

import { getAiStatus, RemoteAiError, remoteFailureTitle, remoteRequest } from './ai/remote';
import { previewHwpx } from './hwpx';
import { inspectHwpxTemplate } from './hwpxFill';

const fetchMock = vi.fn();

function reply(status: number, payload: unknown) {
  fetchMock.mockImplementation(async () => new Response(JSON.stringify(payload), { status }));
}

function sentAuthorization(): string | null {
  const init = fetchMock.mock.calls.at(-1)?.[1] as RequestInit;
  return new Headers(init.headers).get('Authorization');
}

describe('login token on AI and HWPX requests', () => {
  beforeEach(() => {
    firebase.token = 'id-token';
    vi.stubGlobal('fetch', fetchMock);
    fetchMock.mockReset();
  });
  afterEach(() => vi.unstubAllGlobals());

  it('is attached to AI requests', async () => {
    reply(200, { data: {} });
    await remoteRequest('policyAsk', {});
    expect(sentAuthorization()).toBe('Bearer id-token');
  });

  it('is attached to HWPX conversion requests', async () => {
    reply(200, { svg: '' });
    await previewHwpx('# 제목', '보고서');
    expect(sentAuthorization()).toBe('Bearer id-token');
  });

  it('is attached to HWPX template requests', async () => {
    reply(200, { fields: [] });
    await inspectHwpxTemplate({ name: 'a.hwpx', base64: '', size: 0 });
    expect(sentAuthorization()).toBe('Bearer id-token');
  });

  it('is left out when nobody is signed in', async () => {
    firebase.token = null;
    reply(200, { data: {} });
    await remoteRequest('policyAsk', {});
    expect(sentAuthorization()).toBeNull();
  });

  it('keeps remote AI available after a login rejection so signing in again recovers', async () => {
    reply(200, { configured: true, mode: 'remote', model: 'm', tasks: [] });
    await getAiStatus(true);
    reply(401, { error: { code: 'AUTH_INVALID', message: '다시 로그인' } });
    await expect(remoteRequest('policyAsk', {})).rejects.toMatchObject({ code: 'AUTH_INVALID', status: 401 });
    expect((await getAiStatus()).configured).toBe(true);
  });

  it('names the reason when the daily limit or login stops remote AI', () => {
    expect(remoteFailureTitle(new RemoteAiError('DAILY_LIMIT', '', 429))).toContain('한도');
    expect(remoteFailureTitle(new RemoteAiError('AUTH_INVALID', '', 401))).toContain('로그인');
    expect(remoteFailureTitle(new RemoteAiError('ACCOUNT_INACTIVE', '', 403))).toContain('계정');
    expect(remoteFailureTitle(new Error('x'))).toBe('원격 AI가 잠시 불안정합니다');
  });
});

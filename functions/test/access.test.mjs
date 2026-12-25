// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import { createAccessGate, dailyLimitsFrom, withAccess } from '../src/access.mjs';

const TEACHER = { uid: 'uid-1', email: 'Teacher@School.kr', email_verified: true };

/** Firestore에서 게이트가 쓰는 부분만 흉내 낸 메모리 저장소. 트랜잭션은 한 번에 하나씩 실행한다. */
function memoryDb(initial = {}) {
  const docs = new Map(Object.entries(initial));
  const snapshot = (path) => ({ exists: docs.has(path), data: () => docs.get(path) });
  let queue = Promise.resolve();
  return {
    docs,
    collection: (name) => ({
      doc: (id) => ({ path: `${name}/${id}`, get: async () => snapshot(`${name}/${id}`) }),
    }),
    runTransaction(run) {
      const result = queue.then(() =>
        run({
          get: async (ref) => snapshot(ref.path),
          set: (ref, data) => docs.set(ref.path, data),
        }),
      );
      queue = result.catch(() => {});
      return result;
    },
  };
}

function setup({ user = { active: true }, token = TEACHER, limits = { ai: 2, hwpx: 3 }, now } = {}) {
  const db = memoryDb(user ? { 'schoolWorkDeskUsers/teacher@school.kr': user } : {});
  const gate = createAccessGate({
    db,
    limits,
    now,
    verifyIdToken: async (value) => {
      if (value !== 'good-token') throw new Error('invalid');
      return token;
    },
  });
  const handler = vi.fn(async (_req, res) => {
    res.writeHead(200);
    res.end('ok');
  });
  const call = async (kind = 'ai', { method = 'POST', authorization = 'Bearer good-token' } = {}) => {
    const res = {
      status: 0,
      body: '',
      writeHead(status) {
        this.status = status;
      },
      end(body = '') {
        this.body = String(body);
      },
    };
    await withAccess(gate, kind, handler)({ method, headers: { authorization } }, res);
    return { status: res.status, code: res.status === 200 ? undefined : JSON.parse(res.body).error.code };
  };
  return { db, handler, call };
}

describe('AI·HWPX access gate', () => {
  it('lets a registered active user through', async () => {
    const { call, handler } = setup();
    expect(await call()).toEqual({ status: 200, code: undefined });
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['no token', { authorization: '' }, 'AUTH_REQUIRED'],
    ['a forged or expired token', { authorization: 'Bearer nope' }, 'AUTH_INVALID'],
  ])('rejects %s with 401 before running the handler', async (_label, options, code) => {
    const { call, handler } = setup();
    expect(await call('ai', options)).toEqual({ status: 401, code });
    expect(await call('hwpx', options)).toEqual({ status: 401, code });
    expect(handler).not.toHaveBeenCalled();
  });

  it.each([
    ['an unregistered account', { user: null }, 'NOT_REGISTERED'],
    ['a deactivated account', { user: { active: false } }, 'ACCOUNT_INACTIVE'],
    ['an unverified email', { token: { ...TEACHER, email_verified: false } }, 'AUTH_EMAIL_UNVERIFIED'],
    ['a token without an email', { token: { uid: 'anonymous' } }, 'AUTH_EMAIL_REQUIRED'],
  ])('rejects %s with 403 before running the handler', async (_label, options, code) => {
    const { call, handler } = setup(options);
    expect(await call()).toEqual({ status: 403, code });
    expect(handler).not.toHaveBeenCalled();
  });

  it('keeps the status check open and free of quota', async () => {
    const { call, db } = setup();
    expect((await call('ai', { method: 'GET', authorization: '' })).status).toBe(200);
    expect([...db.docs.keys()].some((key) => key.startsWith('schoolWorkDeskUsage/'))).toBe(false);
  });

  it('stops parallel requests at the daily limit', async () => {
    const { call, handler } = setup();
    const results = await Promise.all([call(), call(), call(), call()]);
    expect(results.filter((result) => result.status === 200)).toHaveLength(2);
    expect(results.filter((result) => result.code === 'DAILY_LIMIT' && result.status === 429)).toHaveLength(2);
    expect(handler).toHaveBeenCalledTimes(2);
  });

  it('counts AI and HWPX separately', async () => {
    const { call } = setup({ limits: { ai: 1, hwpx: 1 } });
    expect((await call('ai')).status).toBe(200);
    expect((await call('hwpx')).status).toBe(200);
    expect((await call('ai')).status).toBe(429);
  });

  it('resets the count at midnight in Korea', async () => {
    let now = new Date('2026-12-25T14:59:00Z');
    const { call } = setup({ limits: { ai: 1, hwpx: 1 }, now: () => now });
    expect((await call()).status).toBe(200);
    expect((await call()).status).toBe(429);
    now = new Date('2026-12-25T15:00:00Z');
    expect((await call()).status).toBe(200);
  });

  it('stays closed when the usage store fails', async () => {
    const { call, db, handler } = setup();
    db.runTransaction = async () => {
      throw new Error('firestore down');
    };
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(await call()).toEqual({ status: 503, code: 'ACCESS_CHECK_FAILED' });
    expect(handler).not.toHaveBeenCalled();
    log.mockRestore();
  });
});

describe('daily limit settings', () => {
  it('uses defaults and ignores invalid overrides', () => {
    expect(dailyLimitsFrom({})).toEqual({ ai: 100, hwpx: 200 });
    expect(dailyLimitsFrom({ AI_DAILY_LIMIT: 'abc', HWPX_DAILY_LIMIT: '-1' })).toEqual({ ai: 100, hwpx: 200 });
    expect(dailyLimitsFrom({ AI_DAILY_LIMIT: '30', HWPX_DAILY_LIMIT: '0' })).toEqual({ ai: 30, hwpx: 0 });
  });
});

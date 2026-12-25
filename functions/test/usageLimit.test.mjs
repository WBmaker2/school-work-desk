// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import { createDailyLimit, dailyLimitFrom, withDailyLimit } from '../src/usageLimit.mjs';

/** Firestore에서 쓰는 부분만 흉내 낸 메모리 저장소. 트랜잭션은 한 번에 하나씩 실행한다. */
function memoryDb() {
  const docs = new Map();
  let queue = Promise.resolve();
  return {
    docs,
    collection: (name) => ({ doc: (id) => ({ path: `${name}/${id}` }) }),
    runTransaction(run) {
      const result = queue.then(() =>
        run({
          get: async (ref) => ({ exists: docs.has(ref.path), data: () => docs.get(ref.path) }),
          set: (ref, data) => docs.set(ref.path, data),
        }),
      );
      queue = result.catch(() => {});
      return result;
    },
  };
}

function setup({ limit = 2, now } = {}) {
  const db = memoryDb();
  const handler = vi.fn(async (_req, res) => {
    res.writeHead(200);
    res.end('ok');
  });
  const limited = withDailyLimit(createDailyLimit({ db, limit, now }), handler);
  const call = async (method = 'POST') => {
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
    await limited({ method, headers: {} }, res);
    return { status: res.status, code: res.status === 200 ? undefined : JSON.parse(res.body).error.code };
  };
  return { db, handler, call };
}

describe('HWPX daily limit', () => {
  it('stops parallel conversions at the shared daily limit', async () => {
    const { call, handler } = setup();
    const results = await Promise.all([call(), call(), call(), call()]);
    expect(results.filter((result) => result.status === 200)).toHaveLength(2);
    expect(results.filter((result) => result.status === 429 && result.code === 'DAILY_LIMIT')).toHaveLength(2);
    expect(handler).toHaveBeenCalledTimes(2);
  });

  it('does not count status checks', async () => {
    const { call, db } = setup();
    expect((await call('GET')).status).toBe(200);
    expect(db.docs.size).toBe(0);
  });

  it('starts a new count at midnight in Korea', async () => {
    let now = new Date('2026-12-25T14:59:00Z');
    const { call } = setup({ limit: 1, now: () => now });
    expect((await call()).status).toBe(200);
    expect((await call()).status).toBe(429);
    now = new Date('2026-12-25T15:00:00Z');
    expect((await call()).status).toBe(200);
  });

  it('stays closed when the count cannot be checked', async () => {
    const { call, db, handler } = setup();
    db.runTransaction = async () => {
      throw new Error('firestore down');
    };
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(await call()).toEqual({ status: 503, code: 'LIMIT_CHECK_FAILED' });
    expect(handler).not.toHaveBeenCalled();
    log.mockRestore();
  });

  it('defaults to 1000 and ignores invalid settings', () => {
    expect(dailyLimitFrom(undefined)).toBe(1000);
    expect(dailyLimitFrom('')).toBe(1000);
    expect(dailyLimitFrom('-5')).toBe(1000);
    expect(dailyLimitFrom('300')).toBe(300);
  });
});

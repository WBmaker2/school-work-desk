/**
 * AI·HWPX 요청 앞에서 로그인, 등록 여부, 하루 사용 한도를 확인한다.
 * 개발 서버(server/, vite.config.ts)는 이 확인 없이 핸들러를 직접 부른다.
 */
const USERS = 'schoolWorkDeskUsers';
const USAGE = 'schoolWorkDeskUsage';
const DEFAULT_LIMITS = { ai: 100, hwpx: 200 };
const LABELS = { ai: 'AI', hwpx: '한글 문서 변환' };

class AccessError extends Error {
  constructor(code, message, status) {
    super(message);
    this.name = 'AccessError';
    this.code = code;
    this.status = status;
  }
}

function limitFrom(value, fallback) {
  return /^\d+$/.test(String(value ?? '').trim()) ? Number(value) : fallback;
}

export function dailyLimitsFrom(env) {
  return {
    ai: limitFrom(env.AI_DAILY_LIMIT, DEFAULT_LIMITS.ai),
    hwpx: limitFrom(env.HWPX_DAILY_LIMIT, DEFAULT_LIMITS.hwpx),
  };
}

function koreanDate(date) {
  return new Date(date.getTime() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

export function createAccessGate({ db, verifyIdToken, limits, now = () => new Date() }) {
  async function requireActiveUser(req) {
    const header = String(req.headers.authorization ?? '');
    if (!header.startsWith('Bearer ')) throw new AccessError('AUTH_REQUIRED', '로그인이 필요합니다.', 401);
    let decoded;
    try {
      decoded = await verifyIdToken(header.slice(7).trim());
    } catch {
      throw new AccessError('AUTH_INVALID', '로그인 정보가 만료되었습니다. 다시 로그인해 주세요.', 401);
    }
    const email = String(decoded.email ?? '').trim().toLowerCase();
    if (!email) throw new AccessError('AUTH_EMAIL_REQUIRED', '이메일이 있는 계정만 사용할 수 있습니다.', 403);
    if (decoded.email_verified !== true) {
      throw new AccessError('AUTH_EMAIL_UNVERIFIED', '이메일 인증이 필요합니다.', 403);
    }
    const user = await db.collection(USERS).doc(email).get();
    if (!user.exists) {
      throw new AccessError('NOT_REGISTERED', '등록되지 않은 계정입니다. 관리자에게 사용자 추가를 요청해 주세요.', 403);
    }
    if (user.data().active !== true) {
      throw new AccessError('ACCOUNT_INACTIVE', '사용이 중지된 계정입니다. 관리자에게 문의해 주세요.', 403);
    }
    return decoded.uid;
  }

  // 사용자마다 문서 하나만 두고, 날짜가 바뀌면 횟수를 새로 센다.
  async function consume(uid, kind) {
    const ref = db.collection(USAGE).doc(uid);
    const date = koreanDate(now());
    const allowed = await db.runTransaction(async (transaction) => {
      const doc = await transaction.get(ref);
      const saved = doc.exists ? doc.data() : {};
      const usage = saved.date === date ? saved : { date };
      const used = usage[kind] ?? 0;
      if (used >= limits[kind]) return false;
      transaction.set(ref, { ...usage, [kind]: used + 1 });
      return true;
    });
    if (!allowed) {
      throw new AccessError(
        'DAILY_LIMIT',
        `오늘 사용할 수 있는 ${LABELS[kind]} 횟수(${limits[kind]}회)를 모두 썼습니다. 내일 다시 이용해 주세요.`,
        429,
      );
    }
  }

  return async function checkAccess(req, kind) {
    const uid = await requireActiveUser(req);
    await consume(uid, kind);
  };
}

function sendError(res, status, code, message, retryable) {
  const body = JSON.stringify({ error: { code, message, retryable } });
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Content-Length': Buffer.byteLength(body),
  });
  res.end(body);
}

/** 비용이 드는 POST만 확인한다. GET은 연결 상태만 돌려주므로 그대로 둔다. */
export function withAccess(checkAccess, kind, handler) {
  return async (req, res) => {
    if (req.method === 'POST') {
      try {
        await checkAccess(req, kind);
      } catch (error) {
        if (error instanceof AccessError) {
          sendError(res, error.status, error.code, error.message, false);
          return;
        }
        console.error('[access] check failed', error instanceof Error ? error.message : error);
        sendError(res, 503, 'ACCESS_CHECK_FAILED', '사용 권한을 확인하지 못했습니다. 잠시 후 다시 시도해 주세요.', true);
        return;
      }
    }
    await handler(req, res);
  };
}

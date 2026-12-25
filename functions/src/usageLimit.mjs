/**
 * 로그인 없이 쓰는 한글 변환의 서버 비용을 막기 위해 앱 전체의 하루 횟수를 센다.
 * 방문자 정보는 저장하지 않는다. 개발 서버(server/)는 이 제한 없이 핸들러를 직접 부른다.
 */
const USAGE = 'schoolWorkDeskUsage';
const DEFAULT_DAILY_LIMIT = 1000;

export function dailyLimitFrom(value) {
  const text = String(value ?? '').trim();
  return /^\d+$/.test(text) ? Number(text) : DEFAULT_DAILY_LIMIT;
}

function koreanDate(date) {
  return new Date(date.getTime() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

/** 오늘 횟수가 남아 있으면 1회를 쓰고 true, 다 썼으면 false를 돌려준다. */
export function createDailyLimit({ db, limit, now = () => new Date() }) {
  return async function consume() {
    const ref = db.collection(USAGE).doc('hwpx');
    const date = koreanDate(now());
    return db.runTransaction(async (transaction) => {
      const doc = await transaction.get(ref);
      const saved = doc.exists ? doc.data() : {};
      const count = saved.date === date ? saved.count : 0;
      if (count >= limit) return false;
      transaction.set(ref, { date, count: count + 1 });
      return true;
    });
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

export function withDailyLimit(consume, handler) {
  return async (req, res) => {
    if (req.method === 'POST') {
      let allowed;
      try {
        allowed = await consume();
      } catch (error) {
        console.error('[limit] check failed', error instanceof Error ? error.message : error);
        sendError(res, 503, 'LIMIT_CHECK_FAILED', '사용 횟수를 확인하지 못했습니다. 잠시 후 다시 시도해 주세요.', true);
        return;
      }
      if (!allowed) {
        sendError(res, 429, 'DAILY_LIMIT', '오늘 한글 문서 변환 횟수를 모두 썼습니다. 내일 다시 이용해 주세요.', false);
        return;
      }
    }
    await handler(req, res);
  };
}

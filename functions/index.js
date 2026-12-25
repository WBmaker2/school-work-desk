import { onRequest } from 'firebase-functions/v2/https';
import { defineSecret } from 'firebase-functions/params';
import { handleAiRequest } from './src/ai.mjs';
import { handleHwpxRequest } from './src/hwpx.mjs';
import { auth, db, handleAdminRequest } from './src/admin.mjs';
import { createAccessGate, dailyLimitsFrom, withAccess } from './src/access.mjs';

const opencodeApiKey = defineSecret('OPENCODE_API_KEY');
const masterAdminEmails = defineSecret('MASTER_ADMIN_EMAILS');

const runtime = {
  region: 'us-central1',
  timeoutSeconds: 300,
  cors: true,
  invoker: 'public',
};

// 화면은 같은 주소의 /api 경로를 부르므로 다른 사이트에는 열지 않는다.
const memberRuntime = {
  ...runtime,
  cors: ['https://school-work-desk-app.web.app', 'https://school-work-desk-app.firebaseapp.com'],
};

const checkAccess = createAccessGate({
  db,
  verifyIdToken: (token) => auth.verifyIdToken(token),
  limits: dailyLimitsFrom(process.env),
});
const handleMemberAi = withAccess(checkAccess, 'ai', handleAiRequest);
const handleMemberHwpx = withAccess(checkAccess, 'hwpx', handleHwpxRequest);

function sendError(res, error) {
  if (res.headersSent) {
    res.end();
    return;
  }
  const body = JSON.stringify({
    error: {
      code: 'FUNCTION_FAILED',
      message: error instanceof Error ? error.message : '요청을 처리하지 못했습니다.',
      retryable: true,
    },
  });
  res.writeHead(500, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Content-Length': Buffer.byteLength(body),
  });
  res.end(body);
}

export const ai = onRequest(
  {
    ...memberRuntime,
    memory: '1GiB',
    secrets: [opencodeApiKey],
  },
  async (req, res) => {
    try {
      await handleMemberAi(req, res);
    } catch (error) {
      console.error('[ai] unhandled', error instanceof Error ? error.message : error);
      sendError(res, error);
    }
  },
);

export const hwpx = onRequest(
  {
    ...memberRuntime,
    memory: '2GiB',
  },
  async (req, res) => {
    try {
      await handleMemberHwpx(req, res);
    } catch (error) {
      console.error('[hwpx] unhandled', error instanceof Error ? error.message : error);
      sendError(res, error);
    }
  },
);

export const adminApi = onRequest(
  {
    ...runtime,
    memory: '512MiB',
    secrets: [masterAdminEmails],
  },
  async (req, res) => {
    try {
      await handleAdminRequest(req, res);
    } catch (error) {
      console.error('[adminApi] unhandled', error instanceof Error ? error.message : error);
      sendError(res, error);
    }
  },
);

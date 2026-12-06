import { onRequest } from 'firebase-functions/v2/https';
import { defineSecret } from 'firebase-functions/params';
import { handleAiRequest } from './src/ai.mjs';
import { handleHwpxRequest } from './src/hwpx.mjs';
import { handleAdminRequest } from './src/admin.mjs';

const opencodeApiKey = defineSecret('OPENCODE_API_KEY');
const masterAdminEmails = defineSecret('MASTER_ADMIN_EMAILS');

const runtime = {
  region: 'us-central1',
  timeoutSeconds: 300,
  cors: true,
  invoker: 'public',
};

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
    ...runtime,
    memory: '1GiB',
    secrets: [opencodeApiKey],
  },
  async (req, res) => {
    try {
      await handleAiRequest(req, res);
    } catch (error) {
      console.error('[ai] unhandled', error instanceof Error ? error.message : error);
      sendError(res, error);
    }
  },
);

export const hwpx = onRequest(
  {
    ...runtime,
    memory: '2GiB',
  },
  async (req, res) => {
    try {
      await handleHwpxRequest(req, res);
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

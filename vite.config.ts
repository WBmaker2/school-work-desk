import type { IncomingMessage, ServerResponse } from 'node:http';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';
import type { Plugin } from 'vite';
// @ts-expect-error JS server helper used by both Vite dev middleware and the production server
import { handleHwpxRequest } from './server/hwpx.mjs';
import { handleAiRequest } from './server/ai.mjs';

function hwpxApi(): Plugin {
  return {
    name: 'school-desk-hwpx-api',
    configureServer(server) {
      server.middlewares.use((req: IncomingMessage, res: ServerResponse, next: () => void) => {
        if (req.url?.startsWith('/api/hwpx')) {
          handleHwpxRequest(req, res).catch((error: unknown) => {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.end(
              JSON.stringify({
                error: {
                  code: 'HWPX_MIDDLEWARE',
                  message: error instanceof Error ? error.message : 'HWPX 변환 중 오류가 발생했습니다.',
                },
              }),
            );
          });
          return;
        }
        if (req.url?.startsWith('/api/ai')) {
          handleAiRequest(req, res).catch((error: unknown) => {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.end(
              JSON.stringify({
                error: {
                  code: 'AI_MIDDLEWARE',
                  message: error instanceof Error ? error.message : 'AI 요청 처리 중 오류가 발생했습니다.',
                },
              }),
            );
          });
          return;
        }
        next();
      });
    },
  };
}

export default defineConfig({
  base: process.env.GITHUB_PAGES === '1' ? '/school-work-desk/' : '/',
  plugins: [react(), hwpxApi()],
  server: {
    port: 5173,
    open: false,
  },
  preview: {
    port: 4173,
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    css: false,
  },
});

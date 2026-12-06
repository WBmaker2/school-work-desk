import http from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { handleHwpxRequest } from './hwpx.mjs';
import { handleAiRequest } from './ai.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const dist = path.join(root, 'dist');
const port = Number(process.env.PORT ?? 4173);
const basePrefix = '/school-work-desk';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.ico': 'image/x-icon',
  '.md': 'text/markdown; charset=utf-8',
};

if (!existsSync(indexHtml())) {
  console.error('dist/가 없습니다. 먼저 `npm run build`를 실행해 주세요.');
  process.exit(1);
}

function indexHtml() {
  return path.join(dist, 'index.html');
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`);

  if (url.pathname === '/api/health') {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ ok: true, mode: 'local-pilot' }));
    return;
  }
  if (url.pathname === '/api/hwpx') {
    await handleHwpxRequest(req, res);
    return;
  }
  if (url.pathname === '/api/ai') {
    await handleAiRequest(req, res);
    return;
  }

  let pathname = decodeURIComponent(url.pathname);
  if (pathname === basePrefix) pathname = '/';
  else if (pathname.startsWith(`${basePrefix}/`)) pathname = pathname.slice(basePrefix.length);
  let filePath = path.join(dist, pathname);
  if (!filePath.startsWith(dist)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }
  if (!existsSync(filePath) || statSync(filePath).isDirectory()) {
    filePath = indexHtml();
  }
  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(200, {
    'Content-Type': MIME[ext] ?? 'application/octet-stream',
    'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=3600',
  });
  createReadStream(filePath)?.pipe(res);
});

server.listen(port, () => {
  console.log(`학교 업무 데스크: http://localhost:${port}`);
});

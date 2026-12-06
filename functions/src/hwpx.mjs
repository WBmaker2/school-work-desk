import { spawn } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';

const require = createRequire(import.meta.url);

function resolveKordoc() {
  try {
    const resolved = require.resolve('kordoc');
    const cli = path.join(path.dirname(resolved), 'cli.js');
    const root = path.resolve(path.dirname(resolved), '..', '..', '..');
    if (existsSync(cli)) return { cli, root };
  } catch {
    // functions 밖에서 실행하는 개발 서버는 아래 npx 경로를 사용한다.
  }
  return { cli: null, root: process.cwd() };
}

const { cli: kordocCli, root: projectRoot } = resolveKordoc();
const hasKordoc = Boolean(kordocCli && existsSync(kordocCli));

const PRESETS = new Set(['계획서', '보고서', '기안문', '통지', '회의록', '개조식', '서울방침', '업무보고']);
const MAX_MARKDOWN_BYTES = 400 * 1024;
const MAX_BODY_BYTES = 16 * 1024 * 1024;
const MAX_HWPX_BYTES = 8 * 1024 * 1024;
const MAX_FORM_VALUES = 300;

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Content-Length': Buffer.byteLength(body),
  });
  res.end(body);
}

function sanitizeFilename(value, fallback = '문서') {
  const cleaned = String(value ?? '')
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const base = cleaned || fallback;
  return base.endsWith('.hwpx') ? base : `${base}.hwpx`;
}

function runKordoc(args, timeoutMs = 90000) {
  return new Promise((resolve) => {
    const command = hasKordoc ? process.execPath : 'npx';
    const commandArgs = hasKordoc
      ? [kordocCli, ...args]
      : ['-y', 'kordoc@4.24.16', ...args];
    const child = spawn(command, commandArgs, {
      cwd: projectRoot,
      env: { ...process.env, NO_COLOR: '1' },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let stdout = '';
    let stderr = '';
    let finished = false;
    const timer = setTimeout(() => {
      if (!finished) {
        child.kill('SIGKILL');
        finished = true;
        resolve({ code: -1, stdout, stderr: `${stderr}\nHWPX 변환 시간이 초과되었습니다.`.trim() });
      }
    }, timeoutMs);

    child.stdout.on('data', (chunk) => {
      stdout += chunk.toString();
    });
    child.stderr.on('data', (chunk) => {
      stderr += chunk.toString();
    });
    child.on('error', (error) => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      resolve({ code: -1, stdout, stderr: `${stderr}\n${error.message}`.trim() });
    });
    child.on('close', (code) => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      resolve({ code: code ?? -1, stdout, stderr });
    });
  });
}

async function readBody(req, maxBytes = MAX_BODY_BYTES) {
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) return req.body;
  if (typeof req.body === 'string' && req.body.trim()) return JSON.parse(req.body);
  if (Buffer.isBuffer(req.rawBody) && req.rawBody.length) return JSON.parse(req.rawBody.toString('utf8'));
  if (typeof req.rawBody === 'string' && req.rawBody.trim()) return JSON.parse(req.rawBody);
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > maxBytes) {
      throw new Error('요청 본문이 너무 큽니다. 파일 크기를 확인해 주세요.');
    }
    chunks.push(chunk);
  }
  const raw = Buffer.concat(chunks).toString('utf8');
  if (!raw) return {};
  return JSON.parse(raw);
}

function extractJson(text) {
  if (typeof text !== 'string') return null;
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start === -1 || end <= start) return null;
  try {
    return JSON.parse(text.slice(start, end + 1));
  } catch {
    return null;
  }
}

function decodeHwpxPayload(payload) {
  const encoded = typeof payload.fileBase64 === 'string' ? payload.fileBase64 : '';
  if (!encoded) {
    return { error: { code: 'EMPTY_TEMPLATE', message: 'HWPX 양식 파일이 필요합니다.' } };
  }
  const base64 = encoded.replace(/^data:[^;]+;base64,/, '').replace(/\s+/g, '');
  const buffer = Buffer.from(base64, 'base64');
  if (!buffer.length) {
    return { error: { code: 'EMPTY_TEMPLATE', message: 'HWPX 양식 파일이 비어 있습니다.' } };
  }
  if (buffer.length > MAX_HWPX_BYTES) {
    return { error: { code: 'TEMPLATE_TOO_LARGE', message: 'HWPX 양식은 8MB 이하만 지원합니다.' } };
  }
  if (buffer.length < 4 || buffer[0] !== 0x50 || buffer[1] !== 0x4b) {
    return { error: { code: 'INVALID_HWPX', message: 'HWPX(ZIP) 파일이 아닙니다. 한글에서 .hwpx로 저장한 파일을 올려 주세요.' } };
  }
  return { buffer, filename: sanitizeFilename(payload.filename, '양식') };
}

function normalizeTemplateFields(json) {
  const rawFields = Array.isArray(json?.fields) ? json.fields : [];
  const seen = new Map();
  for (const field of rawFields) {
    if (!field || typeof field.label !== 'string') continue;
    const label = field.label.trim();
    if (!label) continue;
    const value = typeof field.value === 'string' ? field.value.trim() : '';
    const key = label.replace(/[:：\s()（）·]/g, '');
    if (!key) continue;
    const current = seen.get(key);
    if (current) {
      current.occurrences += 1;
      if (!current.value && value) current.value = value;
      continue;
    }
    seen.set(key, {
      label,
      value,
      row: Number.isFinite(field.row) ? field.row : undefined,
      col: Number.isFinite(field.col) ? field.col : undefined,
      occurrences: 1,
    });
  }
  return [...seen.values()].filter((field) => !(field.label === '구분' && field.value === '내용'));
}

function summarizeFillOutput(output) {
  const text = String(output ?? '');
  const filledMatch = text.match(/(\d+)\s*개\s*필드\s*채움/);
  const missingMatch = text.match(/매칭\s*실패\s*[:：]\s*([^\n]+)/);
  const missingLabels = missingMatch
    ? missingMatch[1].split(',').map((label) => label.trim()).filter(Boolean)
    : [];
  return {
    filledCount: filledMatch ? Number(filledMatch[1]) : 0,
    missingLabels,
  };
}

async function inspectTemplate(payload) {
  const decoded = decodeHwpxPayload(payload);
  if (decoded.error) return { status: 400, payload: { error: decoded.error } };

  const workdir = await mkdtemp(path.join(tmpdir(), 'school-desk-template-'));
  const templatePath = path.join(workdir, 'template.hwpx');
  try {
    await writeFile(templatePath, decoded.buffer);
    const result = await runKordoc(['fill', templatePath, '--dry-run'], 90000);
    const json = extractJson(result.stdout) ?? extractJson(result.stderr);
    if (result.code !== 0 || !json) {
      return {
        status: 422,
        payload: {
          error: {
            code: 'FORM_INSPECT_FAILED',
            message: 'HWPX 양식에서 필드를 찾지 못했습니다. 라벨과 빈칸이 있는 표 형식인지 확인해 주세요.',
            detail: (result.stderr || result.stdout).slice(-1600),
          },
        },
      };
    }
    const fields = normalizeTemplateFields(json);
    return {
      status: 200,
      payload: {
        filename: decoded.filename,
        fields,
        confidence: typeof json.confidence === 'number' ? json.confidence : 0,
        messages: [result.stdout.trim(), result.stderr.trim()].filter(Boolean),
      },
    };
  } finally {
    await rm(workdir, { recursive: true, force: true }).catch(() => {});
  }
}

async function fillTemplate(payload) {
  const decoded = decodeHwpxPayload(payload);
  if (decoded.error) return { status: 400, payload: { error: decoded.error } };

  const values = payload.values && typeof payload.values === 'object' && !Array.isArray(payload.values)
    ? payload.values
    : {};
  const entries = Object.entries(values);
  if (entries.length === 0) {
    return { status: 400, payload: { error: { code: 'EMPTY_VALUES', message: '채울 값이 없습니다.' } } };
  }
  if (entries.length > MAX_FORM_VALUES) {
    return { status: 400, payload: { error: { code: 'TOO_MANY_VALUES', message: '한 번에 채울 수 있는 필드 수를 넘었습니다.' } } };
  }
  const normalizedValues = {};
  for (const [key, value] of entries) {
    if (typeof key !== 'string' || !key.trim()) continue;
    if (typeof value !== 'string') {
      return { status: 400, payload: { error: { code: 'BAD_VALUE', message: '필드 값은 문자열이어야 합니다.' } } };
    }
    if (value.length > 5000) {
      return { status: 400, payload: { error: { code: 'VALUE_TOO_LONG', message: '필드 값이 너무 깁니다.' } } };
    }
    normalizedValues[key] = value;
  }
  if (!Object.keys(normalizedValues).length) {
    return { status: 400, payload: { error: { code: 'EMPTY_VALUES', message: '채울 값이 없습니다.' } } };
  }

  const preview = Boolean(payload.preview);
  const workdir = await mkdtemp(path.join(tmpdir(), 'school-desk-template-fill-'));
  const templatePath = path.join(workdir, 'template.hwpx');
  const valuesPath = path.join(workdir, 'values.json');
  const filledPath = path.join(workdir, 'filled.hwpx');
  const svgPath = path.join(workdir, 'preview.svg');
  try {
    await writeFile(templatePath, decoded.buffer);
    await writeFile(valuesPath, JSON.stringify(normalizedValues), 'utf8');
    const fill = await runKordoc(['fill', templatePath, '-j', valuesPath, '-o', filledPath], 90000);
    if (fill.code !== 0 || !existsSync(filledPath)) {
      return {
        status: 422,
        payload: {
          error: {
            code: 'FORM_FILL_FAILED',
            message: '양식에 값을 채우지 못했습니다. 라벨과 파일 형식을 확인해 주세요.',
            detail: (fill.stderr || fill.stdout).slice(-1600),
          },
        },
      };
    }

    const validate = await runKordoc(['validate', filledPath]);
    if (validate.code !== 0) {
      return {
        status: 422,
        payload: {
          error: {
            code: 'FORM_VALIDATE_FAILED',
            message: '채운 HWPX가 구조 검증을 통과하지 못했습니다.',
            detail: (validate.stderr || validate.stdout).slice(-1600),
          },
        },
      };
    }

    const summary = summarizeFillOutput(`${fill.stdout}\n${fill.stderr}`);
    const filename = sanitizeFilename(payload.filename ? String(payload.filename).replace(/\.hwpx$/i, '') + '_채움.hwpx' : undefined, '채운_양식');

    if (preview) {
      const render = await runKordoc(['render', filledPath, '--format', 'svg', '-o', svgPath]);
      if (render.code !== 0 || !existsSync(svgPath)) {
        return {
          status: 422,
          payload: {
            error: {
              code: 'FORM_RENDER_FAILED',
              message: '채운 양식의 미리보기를 만들지 못했습니다.',
              detail: (render.stderr || render.stdout).slice(-1200),
            },
          },
        };
      }
      const svg = await readFile(svgPath, 'utf8');
      return {
        status: 200,
        payload: {
          svg,
          filename,
          filledCount: summary.filledCount,
          missingLabels: summary.missingLabels,
          validation: { pass: true, messages: [validate.stdout.trim(), render.stdout.trim()].filter(Boolean) },
          messages: [fill.stdout.trim(), render.stdout.trim()].filter(Boolean),
        },
      };
    }

    const buffer = await readFile(filledPath);
    const encodedName = encodeURIComponent(filename);
    return {
      status: 200,
      binary: buffer,
      headers: {
        'Content-Type': 'application/vnd.hancom.hwpx',
        'Content-Disposition': `attachment; filename="document.hwpx"; filename*=UTF-8''${encodedName}`,
        'X-Hwpx-Validation': 'pass',
        'X-Hwpx-Filled': String(summary.filledCount),
        'X-Hwpx-Missing-Count': String(summary.missingLabels.length),
        'X-Hwpx-Missing': encodeURIComponent(summary.missingLabels.join(',')),
        'Cache-Control': 'no-store',
        'Content-Length': String(buffer.length),
      },
    };
  } finally {
    await rm(workdir, { recursive: true, force: true }).catch(() => {});
  }
}

export async function handleHwpxRequest(req, res) {
  if (req.method === 'GET') {
    return sendJson(res, 200, {
      ok: true,
      kordoc: hasKordoc ? 'local' : 'npx',
      presets: [...PRESETS],
    });
  }
  if (req.method !== 'POST') {
    return sendJson(res, 405, { error: { code: 'METHOD_NOT_ALLOWED', message: 'POST 요청만 지원합니다.' } });
  }

  let payload;
  try {
    payload = await readBody(req);
  } catch (error) {
    return sendJson(res, 400, {
      error: { code: 'BAD_REQUEST', message: error instanceof Error ? error.message : '요청을 읽지 못했습니다.' },
    });
  }

  if (!hasKordoc) {
    return sendJson(res, 503, {
      error: {
        code: 'KORDOC_MISSING',
        message: 'kordoc가 설치되어 있지 않습니다. `npm install` 후 다시 시도해 주세요.',
      },
    });
  }

  if (payload.action === 'inspect') {
    const result = await inspectTemplate(payload);
    return sendJson(res, result.status, result.payload);
  }

  if (payload.action === 'fill') {
    const result = await fillTemplate(payload);
    if (result.binary) {
      res.writeHead(result.status, result.headers);
      res.end(result.binary);
      return;
    }
    return sendJson(res, result.status, result.payload);
  }

  const action = payload.action === 'preview' ? 'preview' : 'download';
  const markdown = typeof payload.markdown === 'string' ? payload.markdown.trim() : '';
  const preset = typeof payload.preset === 'string' ? payload.preset : '보고서';
  const filename = sanitizeFilename(payload.filename);

  if (!markdown) {
    return sendJson(res, 400, { error: { code: 'EMPTY_MARKDOWN', message: '문서 본문이 비어 있습니다.' } });
  }
  if (markdown.length > MAX_MARKDOWN_BYTES) {
    return sendJson(res, 413, { error: { code: 'MARKDOWN_TOO_LARGE', message: '문서 본문이 너무 깁니다.' } });
  }
  if (!PRESETS.has(preset)) {
    return sendJson(res, 400, { error: { code: 'BAD_PRESET', message: `지원하지 않는 서식입니다: ${preset}` } });
  }

  const workdir = await mkdtemp(path.join(tmpdir(), 'school-desk-hwpx-'));
  const markdownPath = path.join(workdir, 'draft.md');
  const hwpxPath = path.join(workdir, 'result.hwpx');
  const svgPath = path.join(workdir, 'preview.svg');

  try {
    await writeFile(markdownPath, markdown, 'utf8');
    const generate = await runKordoc([
      'generate',
      markdownPath,
      '-o',
      hwpxPath,
      '--preset',
      preset,
    ]);
    if (generate.code !== 0 || !existsSync(hwpxPath)) {
      return sendJson(res, 422, {
        error: {
          code: 'HWPX_GENERATE_FAILED',
          message: 'HWPX를 만들지 못했습니다. 본문 서식을 확인해 주세요.',
          detail: (generate.stderr || generate.stdout).slice(-1200),
        },
      });
    }

    const validate = await runKordoc(['validate', hwpxPath]);
    const validationPass = validate.code === 0;
    if (!validationPass) {
      return sendJson(res, 422, {
        error: {
          code: 'HWPX_VALIDATE_FAILED',
          message: 'HWPX 구조 검증을 통과하지 못했습니다.',
          detail: (validate.stderr || validate.stdout).slice(-1200),
        },
      });
    }

    const pageMatch = validate.stdout.match(/(\d+)\s*페이지/);
    const entryMatch = validate.stdout.match(/엔트리\s*(\d+)/);

    if (action === 'preview') {
      const render = await runKordoc(['render', hwpxPath, '--format', 'svg', '-o', svgPath]);
      if (render.code !== 0 || !existsSync(svgPath)) {
        return sendJson(res, 422, {
          error: {
            code: 'HWPX_RENDER_FAILED',
            message: 'HWPX 미리보기를 만들지 못했습니다.',
            detail: (render.stderr || render.stdout).slice(-1200),
          },
        });
      }
      const svg = await readFile(svgPath, 'utf8');
      const renderPages = render.stdout.match(/(\d+)페이지/);
      return sendJson(res, 200, {
        svg,
        preset,
        generatedAt: new Date().toISOString(),
        validation: {
          pass: true,
          pages: Number(renderPages?.[1] ?? pageMatch?.[1] ?? 0),
          entries: Number(entryMatch?.[1] ?? 0),
          messages: [validate.stdout.trim(), render.stdout.trim()].filter(Boolean),
        },
      });
    }

    const buffer = await readFile(hwpxPath);
    const encodedName = encodeURIComponent(filename);
    res.writeHead(200, {
      'Content-Type': 'application/vnd.hancom.hwpx',
      'Content-Length': buffer.length,
      'Content-Disposition': `attachment; filename="document.hwpx"; filename*=UTF-8''${encodedName}`,
      'X-Hwpx-Validation': 'pass',
      'X-Hwpx-Pages': String(pageMatch?.[1] ?? ''),
      'Cache-Control': 'no-store',
    });
    res.end(buffer);
  } catch (error) {
    return sendJson(res, 500, {
      error: {
        code: 'HWPX_INTERNAL',
        message: 'HWPX 변환 중 오류가 발생했습니다.',
        detail: error instanceof Error ? error.message : String(error),
      },
    });
  } finally {
    await rm(workdir, { recursive: true, force: true }).catch(() => {});
  }
}

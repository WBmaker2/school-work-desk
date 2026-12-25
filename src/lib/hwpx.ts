import { authHeaders } from './apiAuth';
import { assertHwpxAvailable } from './deployment';

export interface HwpxValidation {
  pass: boolean;
  pages?: number;
  entries?: number;
  messages: string[];
}

export interface HwpxPreviewResult {
  svg: string;
  validation: HwpxValidation;
  preset: string;
  generatedAt: string;
}

async function request(payload: Record<string, unknown>, timeoutMs = 120000): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch('/api/hwpx', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(await authHeaders()) },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

function errorMessageFrom(payload: unknown, fallback: string): string {
  if (payload && typeof payload === 'object') {
    const maybe = payload as { error?: { message?: string } | string; message?: string };
    if (typeof maybe.error === 'string') return maybe.error;
    if (maybe.error?.message) return maybe.error.message;
    if (maybe.message) return maybe.message;
  }
  return fallback;
}

export async function previewHwpx(markdown: string, preset: string): Promise<HwpxPreviewResult> {
  assertHwpxAvailable();
  let response: Response;
  try {
    response = await request({ action: 'preview', markdown, preset });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new Error('HWPX 변환 시간이 길어지고 있습니다. 잠시 후 다시 시도해 주세요.');
    }
    throw new Error('HWPX 변환 서버에 연결하지 못했습니다. `npm run dev`로 실행 중인지 확인해 주세요.');
  }
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(errorMessageFrom(payload, 'HWPX 미리보기를 만들지 못했습니다.'));
  }
  return payload as HwpxPreviewResult;
}

export async function downloadHwpx(
  markdown: string,
  preset: string,
  filename: string,
): Promise<{ blob: Blob; validation: HwpxValidation }> {
  assertHwpxAvailable();
  let response: Response;
  try {
    response = await request({ action: 'download', markdown, preset, filename });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new Error('HWPX 변환 시간이 길어지고 있습니다. 잠시 후 다시 시도해 주세요.');
    }
    throw new Error('HWPX 변환 서버에 연결하지 못했습니다. `npm run dev`로 실행 중인지 확인해 주세요.');
  }
  if (!response.ok) {
    const payload = await response.json().catch(() => ({}));
    throw new Error(errorMessageFrom(payload, 'HWPX 파일을 만들지 못했습니다.'));
  }
  const header = response.headers.get('X-Hwpx-Validation') ?? '';
  const pages = Number(response.headers.get('X-Hwpx-Pages') ?? '0');
  return {
    blob: await response.blob(),
    validation: {
      pass: header === 'pass',
      pages: Number.isFinite(pages) ? pages : undefined,
      messages: header ? [`kordoc 구조 검증 ${header === 'pass' ? '통과' : '경고'}`] : [],
    },
  };
}

export const HWPX_PRESETS = ['계획서', '보고서', '기안문', '통지', '회의록', '개조식'] as const;

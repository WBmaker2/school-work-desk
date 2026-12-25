import type { DocumentDraft, HwpxFormTemplate } from '../types';
import { authHeaders } from './apiAuth';
import { assertHwpxAvailable, assetUrl } from './deployment';
import { formatKoreanDate, formatWon } from './dates';
import { sumBudget } from './budget';

export interface HwpxSource {
  name: string;
  base64: string;
  size: number;
}

export interface HwpxTemplateField {
  label: string;
  value: string;
  row?: number;
  col?: number;
  occurrences?: number;
}

export interface HwpxInspectResult {
  filename: string;
  fields: HwpxTemplateField[];
  confidence: number;
  messages: string[];
}

export interface HwpxFillPreviewResult {
  svg: string;
  filename: string;
  filledCount: number;
  missingLabels: string[];
  validation: { pass: boolean; messages: string[] };
  messages: string[];
}

export interface HwpxFillDownloadResult {
  blob: Blob;
  filename: string;
  filledCount: number;
  missingLabels: string[];
}

const MAX_SOURCE_BYTES = 8 * 1024 * 1024;

function requestError(payload: unknown, fallback: string): string {
  if (payload && typeof payload === 'object') {
    const maybe = payload as { error?: { message?: string; detail?: string } | string; message?: string };
    if (typeof maybe.error === 'string') return maybe.error;
    if (maybe.error?.message) return maybe.error.message;
    if (maybe.message) return maybe.message;
  }
  return fallback;
}

async function post(payload: Record<string, unknown>, timeoutMs = 120000): Promise<Response> {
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

export function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      resolve(result.replace(/^data:[^;]+;base64,/, ''));
    };
    reader.onerror = () => reject(new Error('파일을 읽지 못했습니다.'));
    reader.readAsDataURL(file);
  });
}

export async function fileToHwpxSource(file: File): Promise<HwpxSource> {
  if (!/\.hwpx$/i.test(file.name)) {
    throw new Error('한글 .hwpx 파일만 지원합니다. 한글에서 “다른 이름으로 저장 → HWPX”로 저장해 주세요.');
  }
  if (file.size > MAX_SOURCE_BYTES) {
    throw new Error('HWPX 양식은 8MB 이하만 지원합니다.');
  }
  const base64 = await fileToBase64(file);
  return { name: file.name, base64, size: file.size };
}

export function storedToSource(template: HwpxFormTemplate): HwpxSource {
  return { name: template.name, base64: template.base64, size: template.size };
}

export async function fetchSampleTemplate(): Promise<HwpxSource> {
  assertHwpxAvailable();
  const response = await fetch(assetUrl('templates/fieldtrip-plan-template.hwpx'));
  if (!response.ok) throw new Error('예시 HWPX 양식을 불러오지 못했습니다.');
  const blob = await response.blob();
  const file = new File([blob], '현장체험학습_계획서_빈양식.hwpx', { type: 'application/vnd.hancom.hwpx' });
  return fileToHwpxSource(file);
}

export async function inspectHwpxTemplate(source: HwpxSource): Promise<HwpxInspectResult> {
  assertHwpxAvailable();
  let response: Response;
  try {
    response = await post({ action: 'inspect', fileBase64: source.base64, filename: source.name });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new Error('양식을 읽는 시간이 길어지고 있습니다. 잠시 후 다시 시도해 주세요.');
    }
    throw new Error('HWPX 변환 서버에 연결하지 못했습니다. `npm run dev`로 실행 중인지 확인해 주세요.');
  }
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(requestError(payload, 'HWPX 양식에서 필드를 찾지 못했습니다.'));
  }
  return payload as HwpxInspectResult;
}

export async function previewFilledTemplate(
  source: HwpxSource,
  values: Record<string, string>,
): Promise<HwpxFillPreviewResult> {
  assertHwpxAvailable();
  let response: Response;
  try {
    response = await post({
      action: 'fill',
      fileBase64: source.base64,
      filename: source.name,
      values,
      preview: true,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new Error('양식을 채우는 시간이 길어지고 있습니다. 잠시 후 다시 시도해 주세요.');
    }
    throw new Error('HWPX 변환 서버에 연결하지 못했습니다. `npm run dev`로 실행 중인지 확인해 주세요.');
  }
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(requestError(payload, '채운 양식의 미리보기를 만들지 못했습니다.'));
  }
  return payload as HwpxFillPreviewResult;
}

export async function downloadFilledTemplate(
  source: HwpxSource,
  values: Record<string, string>,
  filename?: string,
): Promise<HwpxFillDownloadResult> {
  assertHwpxAvailable();
  let response: Response;
  try {
    response = await post({
      action: 'fill',
      fileBase64: source.base64,
      filename: filename || source.name,
      values,
      preview: false,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new Error('양식을 채우는 시간이 길어지고 있습니다. 잠시 후 다시 시도해 주세요.');
    }
    throw new Error('HWPX 변환 서버에 연결하지 못했습니다. `npm run dev`로 실행 중인지 확인해 주세요.');
  }
  if (!response.ok) {
    const payload = await response.json().catch(() => ({}));
    throw new Error(requestError(payload, '채운 HWPX 파일을 만들지 못했습니다.'));
  }
  const disposition = response.headers.get('Content-Disposition') ?? '';
  const encoded = disposition.match(/filename\*=UTF-8''([^;]+)/i)?.[1];
  const finalName = encoded ? decodeURIComponent(encoded) : filename || source.name;
  const missingHeader = response.headers.get('X-Hwpx-Missing') ?? '';
  return {
    blob: await response.blob(),
    filename: finalName,
    filledCount: Number(response.headers.get('X-Hwpx-Filled') ?? '0'),
    missingLabels: missingHeader ? decodeURIComponent(missingHeader).split(',').filter(Boolean) : [],
  };
}

export function normalizeFieldLabel(label: string): string {
  return label.replace(/[:：\s()（）·,./\\[\]]/g, '').trim();
}

export function isOpenField(value: string): boolean {
  return !value.trim() || /^\{\{.+\}\}$/.test(value.trim()) || /^[_\-\s]+$/.test(value.trim());
}

export function uniqueFields(fields: HwpxTemplateField[]): HwpxTemplateField[] {
  const seen = new Map<string, HwpxTemplateField>();
  for (const field of fields) {
    const key = normalizeFieldLabel(field.label);
    if (!key) continue;
    const existing = seen.get(key);
    if (existing) {
      existing.occurrences = (existing.occurrences ?? 1) + 1;
      if (!existing.value && field.value) existing.value = field.value;
    } else {
      seen.set(key, { ...field, occurrences: field.occurrences ?? 1 });
    }
  }
  return [...seen.values()];
}

export interface TemplateSuggestionContext {
  schoolName: string;
  teacherName: string;
  department: string;
  draft?: DocumentDraft;
}

function tableValue(markdown: string, headings: string[]): string | undefined {
  if (!markdown) return undefined;
  for (const heading of headings) {
    const pattern = new RegExp(`^\\|\\s*${heading.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*\\|\\s*([^|]+?)\\s*\\|`, 'm');
    const match = markdown.match(pattern);
    if (match?.[1] && match[1].trim()) return match[1].trim();
  }
  const loose = markdown.match(new RegExp(`${headings.join('|')}\\s*[:：]\\s*([^\\n|]+)`));
  return loose?.[1]?.trim();
}

function draftPeriod(draft?: DocumentDraft): string | undefined {
  if (!draft?.schedule.length) return undefined;
  const dates = [...new Set(draft.schedule.map((item) => item.date))].sort();
  if (!dates.length) return undefined;
  if (dates.length === 1) return formatKoreanDate(dates[0], { withWeekday: true });
  return `${formatKoreanDate(dates[0])} ~ ${formatKoreanDate(dates[dates.length - 1])}`;
}

export function suggestTemplateValues(
  fields: HwpxTemplateField[],
  context: TemplateSuggestionContext,
): Record<string, string> {
  const draft = context.draft;
  const suggestions: Record<string, string> = {};
  const content = draft?.contentMarkdown ?? '';
  const target = tableValue(content, ['대상', '참여 대상', '대상자']);
  const venue = tableValue(content, ['장소', '체험 장소', '방문지', '행사 장소']);
  const people = content.match(/안전\s*요원\s*(\d+)\s*명/)?.[1];
  const period =
    tableValue(content, ['일시', '체험일', '행사일', '운영 일시', '기간', '운영 기간']) ??
    draftPeriod(draft);
  const budgetTotal = draft?.budget?.length ? formatWon(sumBudget(draft.budget)) : undefined;

  const valuesByKey: Record<string, string | undefined> = {
    학교명: context.schoolName,
    학교: context.schoolName,
    기관명: context.schoolName,
    소속학교: context.schoolName,
    제목: draft?.title,
    문서명: draft?.title,
    사업명: draft?.title,
    행사명: draft?.title,
    계획명: draft?.title,
    담당: context.teacherName,
    담당자: context.teacherName,
    작성자: context.teacherName,
    인솔: context.teacherName,
    인솔자: context.teacherName,
    인솔교사: context.teacherName,
    부서: context.department,
    소속: context.department,
    부서명: context.department,
    일시: period,
    기간: period,
    날짜: period,
    운영기간: period,
    체험일: period,
    행사일: period,
    대상: target,
    참여대상: target,
    대상자: target,
    장소: venue,
    체험장소: venue,
    방문지: venue,
    행사장소: venue,
    예산: budgetTotal,
    예상예산: budgetTotal,
    소요예산: budgetTotal,
    금액: budgetTotal,
    합계: budgetTotal,
    안전요원: people ? `${people}명` : undefined,
    안전요원수: people ? `${people}명` : undefined,
  };

  for (const field of fields) {
    const key = normalizeFieldLabel(field.label);
    const suggestion = valuesByKey[key];
    if (suggestion) suggestions[field.label] = suggestion;
  }
  return suggestions;
}

export function suggestedValuesForEmptyFields(
  fields: HwpxTemplateField[],
  current: Record<string, string>,
  context: TemplateSuggestionContext,
): Record<string, string> {
  const suggestions = suggestTemplateValues(fields, context);
  const merged = { ...current };
  for (const [label, value] of Object.entries(suggestions)) {
    if (!current[label]?.trim()) merged[label] = value;
  }
  return merged;
}

export function filledFilename(name: string): string {
  const base = name.replace(/\.hwpx$/i, '');
  return `${base}_채움.hwpx`;
}

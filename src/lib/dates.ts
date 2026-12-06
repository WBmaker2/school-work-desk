import {
  addDays,
  differenceInCalendarDays,
  format,
  isSameDay,
  isSameMonth,
  isWeekend,
  parseISO,
  startOfWeek,
} from 'date-fns';
import { ko } from 'date-fns/locale';
import { KOREAN_WEEKDAYS } from './constants';
import type { DateCandidate, ScheduleItem, Task } from '../types';

export function toISODate(date: Date | string): string {
  if (typeof date === 'string') return date.slice(0, 10);
  return format(date, 'yyyy-MM-dd');
}

export function parseDate(value: string): Date {
  return parseISO(value.length > 10 ? value : `${value}T00:00:00`);
}

export function todayISO(): string {
  return format(new Date(), 'yyyy-MM-dd');
}

export function nowISO(): string {
  return new Date().toISOString();
}

export function formatKoreanDate(value: string, options?: { withWeekday?: boolean }): string {
  const d = parseDate(value);
  if (Number.isNaN(d.getTime())) return value;
  const base = format(d, 'yyyy. M. d.', { locale: ko });
  return options?.withWeekday ? `${base} (${KOREAN_WEEKDAYS[d.getDay()]})` : base;
}

export function formatDotDate(value: string): string {
  const d = parseDate(value);
  if (Number.isNaN(d.getTime())) return value;
  return format(d, 'yyyy.MM.dd');
}

export function formatShortKorean(value: string): string {
  const d = parseDate(value);
  if (Number.isNaN(d.getTime())) return value;
  return format(d, 'M월 d일', { locale: ko });
}

export function formatTime(value?: string): string {
  if (!value) return '';
  const [h, m] = value.split(':');
  const hour = Number(h);
  if (Number.isNaN(hour)) return value;
  const period = hour < 12 ? '오전' : '오후';
  const display = hour % 12 === 0 ? 12 : hour % 12;
  return `${period} ${display}:${m ?? '00'}`;
}

export function formatDateTimeLabel(date: string, time?: string): string {
  return `${formatKoreanDate(date, { withWeekday: true })}${time ? ` ${formatTime(time)}` : ''}`;
}

export function weekStartOfWeek(value: Date | string = new Date()): Date {
  const d = typeof value === 'string' ? parseDate(value) : value;
  return startOfWeek(d, { weekStartsOn: 0 });
}

export function weekDays(start: Date): Date[] {
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

export function formatWeekRange(start: Date): string {
  const end = addDays(start, 6);
  if (isSameMonth(start, end)) {
    return `${format(start, 'yyyy년 M월 d일', { locale: ko })} ~ ${format(end, 'd일', { locale: ko })}`;
  }
  return `${format(start, 'yyyy년 M월 d일', { locale: ko })} ~ ${format(end, 'M월 d일', { locale: ko })}`;
}

export function daysUntil(value: string, from: Date = new Date()): number {
  return differenceInCalendarDays(parseDate(value), from);
}

export function dueLabel(date: string, time?: string): string {
  const diff = daysUntil(date);
  if (diff === 0) return `오늘${time ? ` ${formatTime(time)}` : ''}`;
  if (diff === 1) return `내일${time ? ` ${formatTime(time)}` : ''}`;
  if (diff === -1) return '어제 마감';
  if (diff < 0) return `${Math.abs(diff)}일 지남`;
  if (diff <= 7) return `${diff}일 뒤${time ? ` ${formatTime(time)}` : ''}`;
  return formatShortKorean(date);
}

export function isTaskOverdue(task: Task, now: Date = new Date()): boolean {
  if (task.status === 'done') return false;
  const due = new Date(`${task.dueDate}T${task.dueTime ?? '23:59'}:00`);
  return due.getTime() < now.getTime();
}

export function isWithinWeek(date: string, weekStart: Date): boolean {
  const d = parseDate(date);
  return d >= weekStart && d < addDays(weekStart, 7);
}

export function isToday(value: string): boolean {
  return isSameDay(parseDate(value), new Date());
}

export function isWeekendDate(date: Date): boolean {
  return isWeekend(date);
}

export function addDaysISO(base: string, days: number): string {
  return format(addDays(parseDate(base), days), 'yyyy-MM-dd');
}

export function nextWeekdayISO(base: string, minOffset = 1): string {
  let d = addDays(parseDate(base), minOffset);
  while (isWeekend(d)) d = addDays(d, 1);
  return format(d, 'yyyy-MM-dd');
}

export function koreanWeekday(value: string): string {
  return KOREAN_WEEKDAYS[parseDate(value).getDay()];
}

export function formatWon(amount: number): string {
  return `${amount.toLocaleString('ko-KR')}원`;
}

export function scheduleToMarkdown(schedule: ScheduleItem[]): string {
  if (!schedule.length) return '';
  const rows = schedule.map((item) => `| ${formatKoreanDate(item.date)} | ${item.item} | ${item.note ?? '-'} |`);
  return ['| 일시 | 내용 | 비고 |', '| --- | --- | --- |', ...rows].join('\n');
}

export interface ExtractOptions {
  baseDate?: string;
  contextRadius?: number;
}

const DATE_PATTERNS: Array<{
  regex: RegExp;
  build: (m: RegExpMatchArray, base: string) => string | null;
}> = [
  {
    regex: /(\d{4})\s*[.\-/년]\s*(\d{1,2})\s*[.\-/월]\s*(\d{1,2})\s*일?/g,
    build: (m) => `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`,
  },
  {
    regex: /(\d{1,2})\s*월\s*(\d{1,2})\s*일/g,
    build: (m, base) => {
      const baseYear = Number(base.slice(0, 4));
      const month = Number(m[1]);
      const baseMonth = Number(base.slice(5, 7));
      const year = month + 6 < baseMonth ? baseYear + 1 : baseYear;
      return `${year}-${String(month).padStart(2, '0')}-${String(Number(m[2])).padStart(2, '0')}`;
    },
  },
];

function normalizeTime(raw?: string): string | undefined {
  if (!raw) return undefined;
  const cleaned = raw.trim();
  const colon = cleaned.match(/(\d{1,2}):(\d{2})/);
  if (colon) return `${colon[1].padStart(2, '0')}:${colon[2]}`;
  const korean = cleaned.match(/(오전|오후)?\s*(\d{1,2})\s*시(?:\s*(\d{1,2})\s*분)?/);
  if (korean) {
    let hour = Number(korean[2]);
    if (korean[1] === '오후' && hour < 12) hour += 12;
    if (!korean[1] && hour < 9) hour += 12;
    return `${String(hour).padStart(2, '0')}:${String(Number(korean[3] ?? 0)).padStart(2, '0')}`;
  }
  return undefined;
}

function quoteAround(text: string, index: number, length: number, radius = 55): string {
  const start = Math.max(0, index - radius);
  const end = Math.min(text.length, index + length + radius);
  return text
    .slice(start, end)
    .replace(/\s+/g, ' ')
    .trim();
}

export function extractDateCandidates(text: string, options: ExtractOptions = {}): DateCandidate[] {
  const base = options.baseDate ?? todayISO();
  const found: DateCandidate[] = [];
  const seen = new Set<string>();

  for (const { regex, build } of DATE_PATTERNS) {
    regex.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = regex.exec(text)) !== null) {
      const iso = build(match, base);
      if (!iso) continue;
      const dateCheck = parseDate(iso);
      if (Number.isNaN(dateCheck.getTime())) continue;
      const after = text.slice(match.index + match[0].length, match.index + match[0].length + 30);
      const before = text.slice(Math.max(0, match.index - 12), match.index);
      const time = normalizeTime(after.match(/\s*((?:오전|오후)?\s*\d{1,2}\s*(?::\s*\d{2}|시(?:\s*\d{1,2}\s*분)?))/)?.[1]);
      const key = `${iso}-${time ?? ''}`;
      if (seen.has(key)) continue;
      seen.add(key);
      found.push({
        date: iso,
        time,
        quote: quoteAround(text, match.index, match[0].length, options.contextRadius).replace(/\n/g, ' '),
        sourceIndex: match.index,
      });
      if (before.includes('까지') || after.includes('까지')) {
        // keep the quote as is; due-date cues are handled by the extractor
      }
    }
  }

  return found.sort((a, b) => a.sourceIndex - b.sourceIndex);
}

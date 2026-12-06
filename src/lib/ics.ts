import type { Member, Task } from '../types';

function escapeICSText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

function toLocalStamp(date: string, time = '09:00'): string {
  const [year, month, day] = date.split('-').map(Number);
  const [hour, minute] = time.split(':').map(Number);
  return `${year}${pad(month)}${pad(day)}T${pad(hour)}${pad(minute)}00`;
}

function addHour(stamp: string): string {
  const match = stamp.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})00$/);
  if (!match) return stamp;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), Number(match[4]), Number(match[5]));
  date.setHours(date.getHours() + 1);
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}T${pad(date.getHours())}${pad(date.getMinutes())}00`;
}

function utcStamp(date = new Date()): string {
  return `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}T${pad(date.getUTCHours())}${pad(
    date.getUTCMinutes(),
  )}${pad(date.getUTCSeconds())}Z`;
}

function foldLine(line: string): string {
  if (line.length <= 73) return line;
  const parts: string[] = [];
  let current = '';
  let byteLength = 0;
  for (const char of line) {
    const charBytes = new TextEncoder().encode(char).length;
    if (byteLength + charBytes > 73 && current) {
      parts.push(current);
      current = ' ';
      byteLength = 1;
    }
    current += char;
    byteLength += charBytes;
  }
  if (current) parts.push(current);
  return parts.join('\r\n');
}

export interface ICSOptions {
  calendarName?: string;
  includeDone?: boolean;
}

export function buildICS(tasks: Task[], members: Member[], options: ICSOptions = {}): string {
  const memberMap = new Map(members.map((member) => [member.uid, member.displayName]));
  const selected = options.includeDone ? tasks : tasks.filter((task) => task.status !== 'done');
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//School Work Desk//KO',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeICSText(options.calendarName ?? '학교 업무 데스크')}`,
    'X-WR-TIMEZONE:Asia/Seoul',
    'BEGIN:VTIMEZONE',
    'TZID:Asia/Seoul',
    'BEGIN:STANDARD',
    'DTSTART:19700101T000000',
    'TZOFFSETFROM:+0900',
    'TZOFFSETTO:+0900',
    'TZNAME:KST',
    'END:STANDARD',
    'END:VTIMEZONE',
  ];

  for (const task of selected) {
    const start = toLocalStamp(task.dueDate, task.dueTime ?? '09:00');
    const owner = memberMap.get(task.ownerUid) ?? '담당 미정';
    const description = [
      `담당: ${owner}`,
      task.submissionTo ? `제출처: ${task.submissionTo}` : '',
      task.requiredDocuments?.length ? `필요 서류: ${task.requiredDocuments.join(', ')}` : '',
      task.sourceQuote ? `원문 근거: ${task.sourceQuote}` : '',
      task.notes ? `메모: ${task.notes}` : '',
    ]
      .filter(Boolean)
      .join('\n');
    lines.push(
      'BEGIN:VEVENT',
      `UID:${task.id}@school-work-desk`,
      `DTSTAMP:${utcStamp()}`,
      `DTSTART;TZID=Asia/Seoul:${start}`,
      `DTEND;TZID=Asia/Seoul:${addHour(start)}`,
      `SUMMARY:${escapeICSText(`[${task.status === 'done' ? '완료' : '업무'}] ${task.title}`)}`,
      `DESCRIPTION:${escapeICSText(description)}`,
      task.submissionTo ? `LOCATION:${escapeICSText(task.submissionTo)}` : '',
      `PRIORITY:${task.priority === 'high' ? 1 : task.priority === 'medium' ? 5 : 9}`,
      `STATUS:${task.status === 'done' ? 'COMPLETED' : 'CONFIRMED'}`,
      'BEGIN:VALARM',
      'TRIGGER:-P1D',
      'ACTION:DISPLAY',
      `DESCRIPTION:${escapeICSText(`${task.title} 마감 하루 전입니다.`)}`,
      'END:VALARM',
      'END:VEVENT',
    );
  }

  lines.push('END:VCALENDAR');
  return lines
    .filter((line) => line !== '')
    .map(foldLine)
    .join('\r\n');
}

export function icsFilename(prefix = '학교업무'): string {
  const now = new Date();
  return `${prefix}_${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}.ics`;
}

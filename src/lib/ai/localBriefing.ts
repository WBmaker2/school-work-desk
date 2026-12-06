import type { DocumentDraft, Member, Task } from '../../types';
import { formatShortKorean, isTaskOverdue, isWithinWeek, addDaysISO, formatWeekRange, weekStartOfWeek, weekDays } from '../dates';
import { formatTime } from '../dates';

export interface BriefingData {
  weekLabel: string;
  dueThisWeek: Task[];
  delayed: Task[];
  nextWeek: Task[];
  docsMissing: Task[];
  byOwner: Array<{ member?: Member; tasks: Task[] }>;
  narrative: string;
}

export function buildBriefing(
  tasks: Task[],
  members: Member[],
  drafts: DocumentDraft[],
  weekStart: Date = weekStartOfWeek(),
): BriefingData {
  const nextStart = new Date(weekStart);
  nextStart.setDate(nextStart.getDate() + 7);
  const active = tasks.filter((task) => task.status !== 'done');
  const dueThisWeek = active
    .filter((task) => isWithinWeek(task.dueDate, weekStart))
    .sort((a, b) => `${a.dueDate}${a.dueTime ?? ''}`.localeCompare(`${b.dueDate}${b.dueTime ?? ''}`));
  const delayed = active.filter((task) => isTaskOverdue(task)).sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const nextWeek = active
    .filter((task) => task.dueDate >= addDaysISO(formatDate(nextStart), 0) && task.dueDate <= addDaysISO(formatDate(nextStart), 6))
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const docsMissing = active.filter((task) => !task.linkedDraftId && (task.requiredDocuments?.length ?? 0) > 0);

  const memberMap = new Map(members.map((member) => [member.uid, member]));
  const ownerIds = [...new Set(active.map((task) => task.ownerUid))];
  const byOwner = ownerIds.map((uid) => ({
    member: memberMap.get(uid),
    tasks: active.filter((task) => task.ownerUid === uid).sort((a, b) => a.dueDate.localeCompare(b.dueDate)),
  }));

  const dueText = dueThisWeek.map(
    (task) => `${task.title}(${formatShortKorean(task.dueDate)}${task.dueTime ? ` ${formatTime(task.dueTime)}` : ''})`,
  ).join(', ');
  const narrativeParts = [
    dueThisWeek.length
      ? `이번 주 마감은 ${dueThisWeek.length}개입니다. ${dueText} 일정을 확인하세요.`
      : '이번 주 마감이 없습니다.',
  ];
  if (delayed.length) {
    narrativeParts.push(`지연된 일은 ${delayed.length}건입니다. ${delayed.map((task) => task.title).join(', ')}부터 확인하세요.`);
  }
  if (docsMissing.length) {
    narrativeParts.push(
      `연결된 초안이 없는 업무는 ${docsMissing.map((task) => task.title).join(', ')}입니다. 문서실에서 시작을 권장합니다.`,
    );
  }
  if (nextWeek.length) {
    narrativeParts.push(`다음 주 준비할 일은 ${nextWeek.map((task) => task.title).join(', ')}입니다.`);
  }

  return {
    weekLabel: formatWeekRange(weekStart),
    dueThisWeek,
    delayed,
    nextWeek,
    docsMissing,
    byOwner,
    narrative: narrativeParts.join(' '),
  };
}

function formatDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function briefingWeekDays(weekStart: Date): Date[] {
  return weekDays(weekStart);
}

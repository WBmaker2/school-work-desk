import { Check, Clock } from 'lucide-react';
import { cn } from '../../lib/utils';
import { formatTime, isTaskOverdue, isToday, toISODate, weekDays } from '../../lib/dates';
import type { Task } from '../../types';

const WEEKDAY_NAMES = ['일', '월', '화', '수', '목', '금', '토'];

export function WeekCalendar({
  weekStart,
  tasks,
  selectedTaskId,
  onSelectTask,
  onToggleDone,
  compact = false,
}: {
  weekStart: Date;
  tasks: Task[];
  selectedTaskId?: string;
  onSelectTask: (task: Task) => void;
  onToggleDone?: (task: Task) => void;
  compact?: boolean;
}) {
  const days = weekDays(weekStart);

  return (
    <div className={cn('week-calendar', compact && 'is-compact')}>
      {days.map((day, index) => {
        const iso = toISODate(day);
        const dayTasks = tasks
          .filter((task) => task.dueDate === iso)
          .sort((a, b) => (a.dueTime ?? '23:59').localeCompare(b.dueTime ?? '23:59'));
        const today = isToday(iso);
        const weekend = index >= 5;
        return (
          <div key={iso} className={cn('calendar-day', today && 'is-today', weekend && 'is-weekend')}>
            <div className="calendar-day-head">
              <span>{WEEKDAY_NAMES[index]}</span>
              <strong>{day.getDate()}</strong>
              {today && <small>오늘</small>}
            </div>
            <div className="calendar-day-body">
              {dayTasks.map((task) => {
                const overdue = isTaskOverdue(task);
                return (
                  <button
                    key={task.id}
                    type="button"
                    className={cn(
                      'calendar-task',
                      `priority-${task.priority}`,
                      task.status === 'done' && 'is-done',
                      overdue && 'is-overdue',
                      selectedTaskId === task.id && 'is-selected',
                    )}
                    onClick={() => onSelectTask(task)}
                    aria-pressed={selectedTaskId === task.id}
                  >
                    <span className="calendar-task-top">
                      <span className="calendar-task-dot" aria-hidden />
                      {task.dueTime && <span className="calendar-task-time"><Clock aria-hidden /> {formatTime(task.dueTime)}</span>}
                      {task.status === 'done' && <Check aria-hidden className="calendar-task-check" />}
                    </span>
                    <span className="calendar-task-title">{task.title}</span>
                    {compact && task.ownerUid && <span className="calendar-task-owner">담당 확인</span>}
                  </button>
                );
              })}
              {dayTasks.length === 0 && <div className="calendar-day-empty" aria-hidden />}
            </div>
            {onToggleDone && dayTasks.some((task) => task.status !== 'done') && (
              <button
                type="button"
                className="calendar-day-complete"
                onClick={() => {
                  const first = dayTasks.find((task) => task.status !== 'done');
                  if (first) onToggleDone(first);
                }}
                aria-label={`${day.getMonth() + 1}월 ${day.getDate()}일 첫 업무 완료 처리`}
              >
                <Check aria-hidden /> 첫 업무 완료
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}

import {
  ArrowRight,
  CalendarDays,
  CalendarPlus,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileText,
  Plus,
  Sparkles,
  TriangleAlert,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { TaskDetailPanel } from '../../components/deadline/TaskDetailPanel';
import { WeekCalendar } from '../../components/deadline/WeekCalendar';
import { Badge, EmptyState, PageHeader, Panel } from '../../components/ui';
import {
  addDaysISO,
  formatKoreanDate,
  formatShortKorean,
  formatWeekRange,
  isTaskOverdue,
  isWithinWeek,
  toISODate,
  todayISO,
  weekStartOfWeek,
} from '../../lib/dates';
import { buildBriefing } from '../../lib/ai/localBriefing';
import { truncate } from '../../lib/utils';
import { useAppStore } from '../../store/useAppStore';
import type { Task } from '../../types';

export default function DeadlineHome() {
  const session = useAppStore((state) => state.session)!;
  const tasks = useAppStore((state) => state.tasks);
  const drafts = useAppStore((state) => state.drafts);
  const members = useAppStore((state) => state.members);
  const notices = useAppStore((state) => state.notices);
  const updateTask = useAppStore((state) => state.updateTask);
  const [weekStart, setWeekStart] = useState(weekStartOfWeek());
  const [selectedId, setSelectedId] = useState<string>('');

  const visibleTasks = useMemo(
    () => (session.role === 'teacher' ? tasks.filter((task) => task.ownerUid === session.uid) : tasks),
    [tasks, session],
  );
  const thisWeek = visibleTasks
    .filter((task) => task.status !== 'done' && isWithinWeek(task.dueDate, weekStart))
    .sort((a, b) => `${a.dueDate}${a.dueTime ?? ''}`.localeCompare(`${b.dueDate}${b.dueTime ?? ''}`));
  const overdue = visibleTasks.filter((task) => isTaskOverdue(task)).sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const selectedTask = visibleTasks.find((task) => task.id === selectedId) ?? thisWeek[0] ?? overdue[0] ?? null;
  const briefing = useMemo(() => buildBriefing(visibleTasks, members, drafts, weekStart), [visibleTasks, members, drafts, weekStart]);
  const newNotices = notices.filter((notice) => notice.status === 'new');
  const todayCount = visibleTasks.filter((task) => task.status !== 'done' && task.dueDate === todayISO()).length;

  const selectTask = (task: Task) => {
    setSelectedId(task.id);
    if (!isWithinWeek(task.dueDate, weekStart)) {
      setWeekStart(weekStartOfWeek(task.dueDate));
    }
  };

  return (
    <div className="deadline-home">
      <PageHeader
        eyebrow="마감 레이더 · 챙기는 일"
        title="공지에서 할 일을 뽑고, 놓치지 않게"
        description="날짜는 AI가 확정하지 않습니다. 교사가 후보를 확인한 업무만 캘린더에 들어가고, 필요한 문서는 문서실로 바로 연결됩니다."
        actions={
          <>
            <Link to="/deadline/briefing" className="btn btn-secondary"><Sparkles aria-hidden /> 주간 브리핑</Link>
            <Link to="/deadline/inbox" className="btn btn-primary btn-pulse"><CalendarPlus aria-hidden /> 공지 정리</Link>
          </>
        }
      />

      <div className="stat-strip deadline-stats">
        <div className="stat-item"><span>이번 주 마감</span><strong>{thisWeek.length}</strong><small>{formatWeekRange(weekStart)}</small></div>
        <div className="stat-item"><span>오늘 마감</span><strong>{todayCount}</strong><small>{formatKoreanDate(todayISO(), { withWeekday: true })}</small></div>
        <div className="stat-item"><span>지연</span><strong className={overdue.length ? 'text-danger' : ''}>{overdue.length}</strong><small>먼저 확인할 일</small></div>
        <div className="stat-item"><span>새 공지</span><strong>{newNotices.length}</strong><small>아직 정리하지 않음</small></div>
      </div>

      <div className="deadline-board">
        <Panel
          title="마감 목록"
          subtitle="이번 주와 지연된 업무입니다."
          className="deadline-list-panel"
          actions={<Link to="/deadline/calendar" className="text-link">전체 <ArrowRight aria-hidden /></Link>}
        >
          <div className="deadline-list-tabs">
            <span>이번 주 <strong>{thisWeek.length}</strong></span>
            <span className={overdue.length ? 'text-danger' : ''}>지연 <strong>{overdue.length}</strong></span>
          </div>
          <div className="deadline-task-list">
            {thisWeek.map((task) => (
              <button
                key={task.id}
                type="button"
                className={`deadline-task ${selectedTask?.id === task.id ? 'is-selected' : ''}`}
                onClick={() => selectTask(task)}
              >
                <span className={`deadline-task-dot priority-${task.priority}`} aria-hidden />
                <span className="deadline-task-copy">
                  <strong>{task.title}</strong>
                  <span>{formatKoreanDate(task.dueDate)} {task.dueTime ? `· ${task.dueTime}` : ''}</span>
                </span>
                <ChevronRight aria-hidden />
              </button>
            ))}
            {thisWeek.length === 0 && (
              <EmptyState icon={<CheckCircle2 />} title="이번 주 마감이 없습니다" description="새 공지를 확인하거나 수동으로 일정을 추가하세요." />
            )}
          </div>

          {overdue.length > 0 && (
            <div className="deadline-overdue">
              <h3><TriangleAlert aria-hidden /> 지연된 일</h3>
              {overdue.map((task) => (
                <button key={task.id} type="button" className={`deadline-task overdue ${selectedTask?.id === task.id ? 'is-selected' : ''}`} onClick={() => selectTask(task)}>
                  <span className="deadline-task-dot priority-high" aria-hidden />
                  <span className="deadline-task-copy">
                    <strong>{task.title}</strong>
                    <span>{formatShortKorean(task.dueDate)} 마감 · {task.ownerUid === session.uid ? '내 업무' : '팀 업무'}</span>
                  </span>
                  <ChevronRight aria-hidden />
                </button>
              ))}
            </div>
          )}
        </Panel>

        <Panel
          title="주간 캘린더"
          subtitle={formatWeekRange(weekStart)}
          className="deadline-calendar-panel"
          actions={
            <div className="week-nav">
              <button type="button" className="icon-btn" aria-label="이전 주" onClick={() => setWeekStart(new Date(weekStart.getFullYear(), weekStart.getMonth(), weekStart.getDate() - 7))}><ChevronLeft /></button>
              <button type="button" className="week-today" onClick={() => setWeekStart(weekStartOfWeek())}>이번 주</button>
              <button type="button" className="icon-btn" aria-label="다음 주" onClick={() => setWeekStart(new Date(weekStart.getFullYear(), weekStart.getMonth(), weekStart.getDate() + 7))}><ChevronRight /></button>
            </div>
          }
        >
          <WeekCalendar weekStart={weekStart} tasks={visibleTasks} selectedTaskId={selectedTask?.id} onSelectTask={selectTask} />
          <div className="calendar-quick-add">
            <Link to="/deadline/calendar" className="btn btn-secondary btn-sm"><Plus aria-hidden /> 일정 추가·수정</Link>
            <span className="muted small">교사 확인 전 업무는 캘린더에 들어가지 않습니다.</span>
          </div>
        </Panel>

        <aside className="deadline-detail-column">
          {selectedTask ? (
            <Panel title="선택한 업무" subtitle="원문 근거와 연결 문서를 확인하세요.">
              <TaskDetailPanel task={selectedTask} embedded />
            </Panel>
          ) : (
            <Panel title="선택한 업무">
              <EmptyState icon={<CalendarDays />} title="업무를 선택하세요" description="달력이나 목록에서 업무를 고르면 상세가 표시됩니다." />
            </Panel>
          )}
        </aside>
      </div>

      <div className="deadline-bottom-grid">
        <Panel
          title="새 공지"
          subtitle="아직 업무를 추출하지 않은 공지입니다."
          actions={<Link to="/deadline/inbox" className="text-link">인박스 <ArrowRight aria-hidden /></Link>}
        >
          {newNotices.length ? (
            <div className="notice-card-list">
              {newNotices.map((notice) => (
                <Link key={notice.id} to={`/deadline/inbox?notice=${notice.id}`} className="notice-card">
                  <span className="notice-card-icon"><FileText aria-hidden /></span>
                  <div>
                    <strong>{notice.title}</strong>
                    <span>{notice.publisher} · {formatShortKorean(notice.receivedAt)} 접수</span>
                  </div>
                  <Badge tone="amber">정리 필요</Badge>
                  <ChevronRight aria-hidden />
                </Link>
              ))}
            </div>
          ) : (
            <EmptyState icon={<CheckCircle2 />} title="새 공지가 없습니다" description="인박스의 공지를 모두 정리했습니다." />
          )}
        </Panel>

        <Panel
          title="주간 브리핑 미리보기"
          subtitle="이번 주 마감과 준비할 일을 요약합니다."
          actions={<Link to="/deadline/briefing" className="text-link">전체 브리핑 <ArrowRight aria-hidden /></Link>}
        >
          <div className="briefing-mini">
            <div className="briefing-mini-stats">
              <div><span>이번 주</span><strong>{briefing.dueThisWeek.length}</strong></div>
              <div><span>지연</span><strong className={briefing.delayed.length ? 'text-danger' : ''}>{briefing.delayed.length}</strong></div>
              <div><span>문서 필요</span><strong>{briefing.docsMissing.length}</strong></div>
            </div>
            <p>{truncate(briefing.narrative, 220)}</p>
            <Link to="/deadline/briefing" className="btn btn-secondary btn-sm">주간 브리핑 열기</Link>
          </div>
        </Panel>
      </div>
    </div>
  );
}

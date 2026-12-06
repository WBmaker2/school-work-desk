import {
  ArrowRight,
  CalendarDays,
  CalendarPlus,
  Check,
  CheckCircle2,
  ChevronRight,
  Circle,
  Clock,
  FileText,
  Plus,
  Quote,
  Scale,
  Sparkles,
  TriangleAlert,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  Badge,
  ConfidenceBadge,
  EmptyState,
  PageHeader,
  Panel,
  ProgressBar,
  SensitivityBadge,
} from '../components/ui';
import {
  DOC_STATUS_META,
  DOC_TYPE_META,
  SENSITIVITY_META,
} from '../lib/constants';
import {
  addDaysISO,
  formatKoreanDate,
  formatShortKorean,
  formatTime,
  formatWeekRange,
  isTaskOverdue,
  isToday,
  isWithinWeek,
  toISODate,
  todayISO,
  weekDays,
  weekStartOfWeek,
} from '../lib/dates';
import { cn, truncate } from '../lib/utils';
import { useAppStore } from '../store/useAppStore';
import type { Task } from '../types';

function relativeUpdated(iso: string): string {
  const date = iso.slice(0, 10);
  const today = todayISO();
  if (date === today) return '오늘';
  if (date === addDaysISO(today, -1)) return '어제';
  return `${formatShortKorean(date)}`;
}

function TaskRow({ task, onToggle }: { task: Task; onToggle: () => void }) {
  const overdue = isTaskOverdue(task);
  return (
    <div className={cn('task-row', task.status === 'done' && 'is-done', overdue && 'is-overdue')}>
      <button
        type="button"
        className={cn('task-check', task.status === 'done' && 'is-checked')}
        onClick={onToggle}
        aria-label={task.status === 'done' ? `${task.title} 완료 취소` : `${task.title} 완료 처리`}
      >
        {task.status === 'done' ? <Check aria-hidden /> : <Circle aria-hidden />}
      </button>
      <Link to={`/deadline/calendar?task=${task.id}`} className="task-row-main">
        <strong>{task.title}</strong>
        <span>
          {overdue && <TriangleAlert aria-hidden />}
          {formatKoreanDate(task.dueDate, { withWeekday: true })}
          {task.dueTime ? ` ${formatTime(task.dueTime)}` : ''}
          {task.priority === 'high' && <Badge tone="danger">높음</Badge>}
        </span>
      </Link>
      {task.linkedDraftId ? (
        <Link to={`/doc/${task.linkedDraftId}`} className="task-doc-link" aria-label="연결된 문서 열기">
          <FileText aria-hidden />
        </Link>
      ) : (
        <Link to={`/doc/new?notice=${task.sourceNoticeId ?? ''}&title=${encodeURIComponent(task.title)}`} className="task-doc-link" aria-label="이 업무로 문서 시작">
          <Plus aria-hidden />
        </Link>
      )}
    </div>
  );
}

export default function Desk() {
  const session = useAppStore((state) => state.session)!;
  const school = useAppStore((state) => state.school);
  const tasks = useAppStore((state) => state.tasks);
  const drafts = useAppStore((state) => state.drafts);
  const queries = useAppStore((state) => state.policyQueries);
  const notices = useAppStore((state) => state.notices);
  const members = useAppStore((state) => state.members);
  const updateTask = useAppStore((state) => state.updateTask);

  const canSeeAll = session.role !== 'teacher';
  const visibleTasks = canSeeAll ? tasks : tasks.filter((task) => task.ownerUid === session.uid);
  const visibleDrafts = canSeeAll ? drafts : drafts.filter((draft) => draft.authorUid === session.uid);
  const visibleQueries = canSeeAll ? queries : queries.filter((query) => query.uid === session.uid);
  const weekStart = weekStartOfWeek();
  const days = weekDays(weekStart);
  const thisWeek = visibleTasks.filter((task) => task.status !== 'done' && isWithinWeek(task.dueDate, weekStart));
  const overdue = visibleTasks.filter((task) => isTaskOverdue(task));
  const todayTasks = visibleTasks.filter((task) => task.status !== 'done' && isToday(task.dueDate));
  const pendingDrafts = visibleDrafts.filter((draft) => draft.status === 'draft' || draft.status === 'review');
  const unreadNotices = notices.filter((notice) => notice.status === 'new');
  const needsCheckDraft = pendingDrafts.filter(
    (draft) => draft.aiGenerated && draft.checklist.some((item) => item.required && !item.checked),
  );
  const recentDrafts = [...visibleDrafts].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 4);
  const recentQueries = [...visibleQueries].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 3);
  const today = todayISO();

  const greet = new Date().getHours() < 12 ? '좋은 아침입니다' : new Date().getHours() < 18 ? '좋은 오후입니다' : '오늘도 수고 많으셨습니다';

  return (
    <div className="dashboard">
      <PageHeader
        eyebrow={`${school.name} · ${formatKoreanDate(today, { withWeekday: true })}`}
        title={
          <>
            {session.name} 선생님, <em>{greet}.</em>
          </>
        }
        description="오늘 챙길 문서·근거·마감을 한눈에 모았습니다. AI 결과는 교사 확인 전에는 확정되지 않습니다."
        actions={
          <>
            <Link to="/deadline/inbox" className="btn btn-secondary">
              <CalendarPlus aria-hidden /> 공지 정리
            </Link>
            <Link to="/doc/new" className="btn btn-primary btn-pulse">
              <Plus aria-hidden /> 새 문서 만들기
            </Link>
          </>
        }
      />

      <div className="room-summary-grid">
        <article className="room-summary room-summary-doc">
          <div className="room-summary-head">
            <span className="room-summary-icon"><FileText aria-hidden /></span>
            <span className="room-summary-label">문서실</span>
            <span className="room-summary-count">{pendingDrafts.length}</span>
          </div>
          <h2>작성 중인 초안</h2>
          <p>초안 {pendingDrafts.length}개 · 확인 필요 {needsCheckDraft.length}개</p>
          <div className="room-summary-list">
            {pendingDrafts.slice(0, 2).map((draft) => (
              <Link key={draft.id} to={`/doc/${draft.id}`} className="room-summary-item">
                <span>{truncate(draft.title, 26)}</span>
                <Badge tone={DOC_STATUS_META[draft.status].tone as 'info'}>{DOC_STATUS_META[draft.status].label}</Badge>
              </Link>
            ))}
            {pendingDrafts.length === 0 && <span className="room-summary-empty">작성 중인 초안이 없습니다.</span>}
          </div>
          <Link to="/doc/new" className="btn btn-secondary btn-sm btn-pulse">
            <Plus aria-hidden /> 새 문서
          </Link>
        </article>

        <article className="room-summary room-summary-policy">
          <div className="room-summary-head">
            <span className="room-summary-icon"><Scale aria-hidden /></span>
            <span className="room-summary-label">규정 레이더</span>
            <span className="room-summary-count">{visibleQueries.length}</span>
          </div>
          <h2>최근 규정 질문</h2>
          <p>최근 질문 {visibleQueries.length}개 · 출처가 붙은 답변</p>
          <div className="room-summary-list">
            {recentQueries.slice(0, 2).map((query) => (
              <Link key={query.id} to="/policy" className="room-summary-item">
                <span>{truncate(query.question, 28)}</span>
                <Badge tone={query.confidence === 'high' ? 'success' : 'warn'}>{query.citations.length}개 출처</Badge>
              </Link>
            ))}
            {recentQueries.length === 0 && <span className="room-summary-empty">아직 질문한 기록이 없습니다.</span>}
          </div>
          <Link to="/policy/ask" className="btn btn-secondary btn-sm btn-pulse">
            <Scale aria-hidden /> 규정에 묻기
          </Link>
        </article>

        <article className="room-summary room-summary-deadline">
          <div className="room-summary-head">
            <span className="room-summary-icon"><CalendarDays aria-hidden /></span>
            <span className="room-summary-label">마감 레이더</span>
            <span className="room-summary-count">{thisWeek.length}</span>
          </div>
          <h2>이번 주 마감</h2>
          <p>이번 주 {thisWeek.length}개 · 지연 {overdue.length}개 · 새 공지 {unreadNotices.length}개</p>
          <div className="room-summary-list">
            {thisWeek.slice(0, 2).map((task) => (
              <Link key={task.id} to={`/deadline/calendar?task=${task.id}`} className="room-summary-item">
                <span>{truncate(task.title, 26)}</span>
                <Badge tone={task.priority === 'high' ? 'danger' : 'warn'}>{formatShortKorean(task.dueDate)}</Badge>
              </Link>
            ))}
            {thisWeek.length === 0 && <span className="room-summary-empty">이번 주 마감이 없습니다.</span>}
          </div>
          <Link to="/deadline/inbox" className="btn btn-secondary btn-sm btn-pulse">
            <CalendarPlus aria-hidden /> 공지 정리
          </Link>
        </article>
      </div>

      <div className="desk-main-grid">
        <Panel
          title="이번 주 책상"
          subtitle={formatWeekRange(weekStart)}
          className="week-panel"
          actions={
            <Link to="/deadline/calendar" className="text-link">
              캘린더 <ArrowRight aria-hidden />
            </Link>
          }
        >
          <div className="week-strip">
            {days.map((day) => {
              const iso = toISODate(day);
              const dayTasks = visibleTasks.filter((task) => task.dueDate === iso);
              const isCurrent = iso === today;
              return (
                <div key={iso} className={cn('week-day', isCurrent && 'is-today')}>
                  <span className="week-day-name">{['일', '월', '화', '수', '목', '금', '토'][day.getDay()]}</span>
                  <strong className="week-day-num">{day.getDate()}</strong>
                  <div className="week-day-tasks">
                    {dayTasks.slice(0, 3).map((task) => (
                      <Link
                        key={task.id}
                        to={`/deadline/calendar?task=${task.id}`}
                        className={cn('week-task', task.status === 'done' && 'is-done', task.priority === 'high' && 'is-high')}
                        title={task.title}
                      >
                        {truncate(task.title, 13)}
                      </Link>
                    ))}
                    {dayTasks.length > 3 && <span className="week-more">+{dayTasks.length - 3}</span>}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="today-block">
            <div className="today-block-head">
              <h3>오늘 할 일</h3>
              <Badge tone={todayTasks.length ? 'amber' : 'muted'}>{todayTasks.length}개</Badge>
            </div>
            {todayTasks.length ? (
              <div className="task-list">
                {todayTasks.map((task) => (
                  <TaskRow
                    key={task.id}
                    task={task}
                    onToggle={() => updateTask(task.id, { status: task.status === 'done' ? 'todo' : 'done' })}
                  />
                ))}
              </div>
            ) : (
              <p className="today-empty">
                <CheckCircle2 aria-hidden /> 오늘 마감 업무가 없습니다. 이번 주 흐름을 미리 확인해 보세요.
              </p>
            )}
          </div>

          {overdue.length > 0 && (
            <div className="overdue-block">
              <div className="today-block-head">
                <h3><TriangleAlert aria-hidden /> 지연된 일</h3>
                <Badge tone="danger">{overdue.length}개</Badge>
              </div>
              <div className="task-list">
                {overdue.slice(0, 3).map((task) => (
                  <TaskRow
                    key={task.id}
                    task={task}
                    onToggle={() => updateTask(task.id, { status: 'done' })}
                  />
                ))}
              </div>
            </div>
          )}
        </Panel>

        <div className="desk-side">
          <Panel title="확인이 필요한 초안" subtitle="AI가 만든 초안은 교사 확인 전 확정되지 않습니다.">
            {needsCheckDraft.length ? (
              <div className="check-draft-list">
                {needsCheckDraft.slice(0, 3).map((draft) => {
                  const required = draft.checklist.filter((item) => item.required);
                  const done = required.filter((item) => item.checked).length;
                  return (
                    <Link key={draft.id} to={`/doc/${draft.id}`} className="check-draft">
                      <div className="check-draft-head">
                        <strong>{truncate(draft.title, 30)}</strong>
                        <ChevronRight aria-hidden />
                      </div>
                      <div className="check-draft-meta">
                        <SensitivityBadge level={draft.sensitivity} compact />
                        <span>{done}/{required.length} 확인</span>
                      </div>
                      <ProgressBar value={done} max={required.length} tone={done === required.length ? 'success' : 'warn'} />
                    </Link>
                  );
                })}
              </div>
            ) : (
              <EmptyState
                icon={<CheckCircle2 />}
                title="확인할 초안이 없습니다"
                description="모든 AI 초안의 필수 항목이 확인되었습니다."
              />
            )}
          </Panel>

          <Panel title="AI 원칙" className="ai-principle-panel">
            <div className="ai-principle">
              <Sparkles aria-hidden />
              <p><strong>초안과 보조만.</strong> 발송·결재·제출은 사람이 합니다.</p>
            </div>
            <div className="ai-principle">
              <Quote aria-hidden />
              <p><strong>출처 없는 답변 없음.</strong> 규정에 없으면 찾지 못했다고 답합니다.</p>
            </div>
            <div className="ai-principle">
              <Clock aria-hidden />
              <p><strong>날짜는 교사가 확정.</strong> AI는 후보만 보여줍니다.</p>
            </div>
          </Panel>

          <Panel title="새 공지" subtitle="아직 정리하지 않은 공지입니다.">
            {unreadNotices.length ? (
              <div className="notice-mini-list">
                {unreadNotices.map((notice) => (
                  <Link key={notice.id} to="/deadline/inbox" className="notice-mini">
                    <span className="notice-mini-dot" aria-hidden />
                    <div>
                      <strong>{truncate(notice.title, 34)}</strong>
                      <span>{notice.publisher} · {formatShortKorean(notice.receivedAt)}</span>
                    </div>
                    <ChevronRight aria-hidden />
                  </Link>
                ))}
              </div>
            ) : (
              <EmptyState icon={<CalendarDays />} title="새 공지가 없습니다" description="인박스의 공지를 모두 확인했습니다." />
            )}
          </Panel>
        </div>
      </div>

      <div className="desk-bottom-grid">
        <Panel
          title="최근 문서"
          subtitle="마지막으로 손댄 순서입니다."
          actions={<Link to="/doc" className="text-link">전체 문서 <ArrowRight aria-hidden /></Link>}
        >
          {recentDrafts.length ? (
            <div className="simple-table" role="table" aria-label="최근 문서">
              <div className="simple-table-head" role="row">
                <span role="columnheader">문서</span>
                <span role="columnheader">유형</span>
                <span role="columnheader">민감도</span>
                <span role="columnheader">수정</span>
              </div>
              {recentDrafts.map((draft) => (
                <Link key={draft.id} to={`/doc/${draft.id}`} className="simple-table-row" role="row">
                  <span className="simple-table-title" role="cell">
                    <FileText aria-hidden />
                    <span>{draft.title}</span>
                  </span>
                  <span role="cell"><Badge tone="navy">{DOC_TYPE_META[draft.type].label}</Badge></span>
                  <span role="cell"><SensitivityBadge level={draft.sensitivity} compact /></span>
                  <span role="cell" className="mono muted">{relativeUpdated(draft.updatedAt)}</span>
                </Link>
              ))}
            </div>
          ) : (
            <EmptyState icon={<FileText />} title="아직 문서가 없습니다" action={<Link to="/doc/new" className="btn btn-primary btn-sm">새 문서 만들기</Link>} />
          )}
        </Panel>

        <Panel
          title="최근 규정 질문"
          subtitle="답변마다 출처와 신뢰도를 함께 남깁니다."
          actions={<Link to="/policy" className="text-link">규정 레이더 <ArrowRight aria-hidden /></Link>}
        >
          {recentQueries.length ? (
            <div className="query-mini-list">
              {recentQueries.map((query) => (
                <Link key={query.id} to="/policy" className="query-mini">
                  <Scale aria-hidden />
                  <div>
                    <strong>{query.question}</strong>
                    <div className="query-mini-meta">
                      <ConfidenceBadge confidence={query.confidence} />
                      <span>{query.citations.length}개 출처</span>
                      <span>{relativeUpdated(query.createdAt)}</span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <EmptyState
              icon={<Scale />}
              title="규정에 대해 물어보세요"
              description="자료에 있는 내용만 근거와 함께 답합니다."
              action={<Link to="/policy/ask" className="btn btn-primary btn-sm">규정에 묻기</Link>}
            />
          )}
        </Panel>
      </div>
    </div>
  );
}

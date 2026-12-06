import {
  AlertTriangle,
  ArrowLeft,
  CalendarDays,
  CalendarPlus,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  Plus,
  Trash2,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { TaskDetailPanel } from '../../components/deadline/TaskDetailPanel';
import { WeekCalendar } from '../../components/deadline/WeekCalendar';
import {
  Badge,
  Button,
  EmptyState,
  Field,
  Input,
  Modal,
  PageHeader,
  Panel,
  Select,
  Textarea,
} from '../../components/ui';
import { PRIORITY_META } from '../../lib/constants';
import {
  formatKoreanDate,
  formatShortKorean,
  formatTime,
  formatWeekRange,
  isTaskOverdue,
  isWithinWeek,
  todayISO,
  weekStartOfWeek,
} from '../../lib/dates';
import { buildICS, icsFilename } from '../../lib/ics';
import { downloadBlob } from '../../lib/utils';
import { useAppStore } from '../../store/useAppStore';
import type { Task, TaskPriority, TaskStatus } from '../../types';

interface TaskForm {
  title: string;
  dueDate: string;
  dueTime: string;
  ownerUid: string;
  priority: TaskPriority;
  status: TaskStatus;
  submissionTo: string;
  format: string;
  requiredDocuments: string;
  notes: string;
}

export default function DeadlineCalendar() {
  const [params, setParams] = useSearchParams();
  const session = useAppStore((state) => state.session)!;
  const school = useAppStore((state) => state.school);
  const tasks = useAppStore((state) => state.tasks);
  const members = useAppStore((state) => state.members);
  const addTask = useAppStore((state) => state.addTask);
  const updateTask = useAppStore((state) => state.updateTask);
  const deleteTask = useAppStore((state) => state.deleteTask);
  const addAudit = useAppStore((state) => state.addAudit);
  const showToast = useAppStore((state) => state.showToast);
  const initialTask = tasks.find((task) => task.id === params.get('task'));
  const [weekStart, setWeekStart] = useState(weekStartOfWeek(initialTask?.dueDate ?? new Date()));
  const [selectedId, setSelectedId] = useState(params.get('task') ?? '');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Task | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Task | null>(null);
  const [form, setForm] = useState<TaskForm>({
    title: '',
    dueDate: todayISO(),
    dueTime: '17:00',
    ownerUid: session.uid,
    priority: 'medium',
    status: 'todo',
    submissionTo: '',
    format: '',
    requiredDocuments: '',
    notes: '',
  });
  const [formError, setFormError] = useState('');

  const visibleTasks = useMemo(
    () => (session.role === 'teacher' ? tasks.filter((task) => task.ownerUid === session.uid) : tasks),
    [tasks, session],
  );
  const thisWeek = visibleTasks
    .filter((task) => isWithinWeek(task.dueDate, weekStart))
    .sort((a, b) => `${a.dueDate}${a.dueTime ?? ''}`.localeCompare(`${b.dueDate}${b.dueTime ?? ''}`));
  const pendingWeek = thisWeek.filter((task) => task.status !== 'done');
  const overdue = visibleTasks.filter((task) => isTaskOverdue(task)).sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const doneTasks = thisWeek.filter((task) => task.status === 'done');
  const selectedTask = visibleTasks.find((task) => task.id === selectedId) ?? pendingWeek[0] ?? null;

  const selectTask = (task: Task) => {
    setSelectedId(task.id);
    if (!isWithinWeek(task.dueDate, weekStart)) {
      setWeekStart(weekStartOfWeek(task.dueDate));
    }
    setParams({ task: task.id }, { replace: true });
  };

  const openNew = () => {
    setEditing(null);
    setForm({
      title: '',
      dueDate: todayISO(),
      dueTime: '17:00',
      ownerUid: session.uid,
      priority: 'medium',
      status: 'todo',
      submissionTo: '',
      format: '',
      requiredDocuments: '',
      notes: '',
    });
    setFormError('');
    setFormOpen(true);
  };

  const openEdit = (task: Task) => {
    setEditing(task);
    setForm({
      title: task.title,
      dueDate: task.dueDate,
      dueTime: task.dueTime ?? '',
      ownerUid: task.ownerUid,
      priority: task.priority,
      status: task.status,
      submissionTo: task.submissionTo ?? '',
      format: task.format ?? '',
      requiredDocuments: (task.requiredDocuments ?? []).join(', '),
      notes: task.notes ?? '',
    });
    setFormError('');
    setFormOpen(true);
  };

  const saveTask = () => {
    if (!form.title.trim() || !form.dueDate) {
      setFormError('업무명과 마감일을 입력해 주세요.');
      return;
    }
    const payload = {
      title: form.title.trim(),
      dueDate: form.dueDate,
      dueTime: form.dueTime || undefined,
      ownerUid: form.ownerUid,
      priority: form.priority,
      status: form.status,
      submissionTo: form.submissionTo.trim() || undefined,
      format: form.format.trim() || undefined,
      requiredDocuments: form.requiredDocuments.split(',').map((value) => value.trim()).filter(Boolean),
      notes: form.notes.trim() || undefined,
    };
    if (editing) {
      updateTask(editing.id, payload);
      setFormOpen(false);
      showToast({ tone: 'success', title: '업무를 수정했습니다' });
    } else {
      const id = addTask(payload);
      setSelectedId(id);
      setParams({ task: id }, { replace: true });
      setFormOpen(false);
    }
  };

  const exportICS = () => {
    const ics = buildICS(visibleTasks, members, { calendarName: `${school.name} 마감` });
    const filename = icsFilename('한샘초_업무');
    downloadBlob(filename, new Blob([ics], { type: 'text/calendar;charset=utf-8' }));
    addAudit({
      action: 'doc.export',
      targetType: 'calendar',
      targetTitle: '업무 캘린더 ICS',
      detail: `업무 ${visibleTasks.filter((task) => task.status !== 'done').length}건 내보냄`,
    });
    showToast({ tone: 'success', title: 'ICS 파일을 내보냈습니다', message: '구글 캘린더·아웃룩에 가져올 수 있습니다.' });
  };

  const shiftWeek = (delta: number) => {
    setWeekStart(new Date(weekStart.getFullYear(), weekStart.getMonth(), weekStart.getDate() + delta * 7));
  };

  return (
    <div className="calendar-page">
      <PageHeader
        eyebrow="마감 레이더 · 주간 캘린더"
        title="이번 주에 무엇을 끝내야 하나요"
        description="교사가 확인한 업무만 표시됩니다. 업무를 선택하면 원문 근거·필요 서류·연결 문서가 보입니다."
        actions={
          <>
            <Button variant="secondary" onClick={exportICS} icon={<Download aria-hidden />}>ICS 내보내기</Button>
            <Button variant="primary" pulse onClick={openNew} icon={<Plus aria-hidden />}>일정 추가</Button>
          </>
        }
      />

      <div className="calendar-toolbar">
        <div className="calendar-week-nav">
          <button type="button" className="icon-btn" onClick={() => shiftWeek(-1)} aria-label="이전 주"><ChevronLeft /></button>
          <div>
            <h2>{formatWeekRange(weekStart)}</h2>
            <p>{pendingWeek.length}개 남음 · 지연 {overdue.length}개 · 완료 {doneTasks.length}개</p>
          </div>
          <button type="button" className="icon-btn" onClick={() => shiftWeek(1)} aria-label="다음 주"><ChevronRight /></button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setWeekStart(weekStartOfWeek())}>이번 주</button>
        </div>
        <div className="calendar-legend">
          <span><i className="legend-dot priority-high" aria-hidden /> 높음</span>
          <span><i className="legend-dot priority-medium" aria-hidden /> 보통</span>
          <span><i className="legend-dot priority-low" aria-hidden /> 낮음</span>
        </div>
      </div>

      <div className="calendar-layout">
        <aside className="calendar-side-list">
          <Panel title="이번 주" subtitle="교사 확인이 끝난 업무입니다.">
            <div className="side-task-list">
              {thisWeek.map((task) => (
                <button key={task.id} type="button" className={`side-task ${selectedTask?.id === task.id ? 'is-selected' : ''} ${task.status === 'done' ? 'is-done' : ''}`} onClick={() => selectTask(task)}>
                  <span className={`priority-bar priority-${task.priority}`} aria-hidden />
                  <span>
                    <strong>{task.title}</strong>
                    <small>{formatShortKorean(task.dueDate)}{task.dueTime ? ` ${formatTime(task.dueTime)}` : ''} · {members.find((member) => member.uid === task.ownerUid)?.displayName ?? '미지정'}</small>
                  </span>
                  {task.status === 'done' && <CheckCircle2 aria-hidden />}
                </button>
              ))}
              {thisWeek.length === 0 && <p className="muted small">이번 주 업무가 없습니다.</p>}
            </div>
          </Panel>

          <Panel title={<>지연 <Badge tone={overdue.length ? 'danger' : 'muted'}>{overdue.length}</Badge></>}>
            {overdue.length ? (
              <div className="side-task-list">
                {overdue.map((task) => (
                  <button key={task.id} type="button" className={`side-task overdue ${selectedTask?.id === task.id ? 'is-selected' : ''}`} onClick={() => selectTask(task)}>
                    <span className="priority-bar priority-high" aria-hidden />
                    <span>
                      <strong>{task.title}</strong>
                      <small>{formatShortKorean(task.dueDate)} 마감 · 확인 필요</small>
                    </span>
                  </button>
                ))}
              </div>
            ) : <p className="muted small">지연된 업무가 없습니다.</p>}
          </Panel>

          <div className="calendar-side-note">
            <CalendarPlus aria-hidden />
            <div>
              <strong>업무 → 문서 연결</strong>
              <p>업무 상세에서 “문서실에서 시작”을 누르면 제목과 공지가 그대로 넘어갑니다.</p>
            </div>
          </div>
        </aside>

        <section className="calendar-main">
          <WeekCalendar
            weekStart={weekStart}
            tasks={visibleTasks}
            selectedTaskId={selectedTask?.id}
            onSelectTask={selectTask}
          />
          <div className="calendar-bottom-note">
            <span><CheckCircle2 aria-hidden /> 완료한 업무는 흐리게 표시됩니다.</span>
            <Link to="/deadline/briefing" className="text-link">주간 브리핑 보기 <ChevronRight aria-hidden /></Link>
          </div>
        </section>

        <aside className="calendar-detail">
          {selectedTask ? (
            <Panel title="업무 상세" subtitle="수정하거나 문서를 연결하세요.">
              <TaskDetailPanel task={selectedTask} embedded onEdit={openEdit} onDelete={(task) => setDeleteTarget(task)} />
            </Panel>
          ) : (
            <Panel title="업무 상세">
              <EmptyState
                icon={<CalendarDays />}
                title="업무를 선택하세요"
                description="왼쪽 목록이나 달력에서 업무를 고르면 상세와 원문 근거가 표시됩니다."
                action={<Button variant="secondary" size="sm" onClick={openNew}><Plus aria-hidden /> 새 업무</Button>}
              />
            </Panel>
          )}
        </aside>
      </div>

      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? '업무 수정' : '새 업무 추가'}
        description="교사가 직접 추가하는 일정입니다. 공지에서 추출한 업무와 같은 캘린더에 표시됩니다."
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setFormOpen(false)}>취소</Button>
            <Button variant="primary" pulse onClick={saveTask} icon={<CalendarPlus aria-hidden />}>{editing ? '수정 저장' : '일정에 추가'}</Button>
          </>
        }
      >
        {formError && <div className="form-error" role="alert"><AlertTriangle aria-hidden /><p>{formError}</p></div>}
        <div className="task-form">
          <Field label="업무명" htmlFor="task-form-title" required>
            <Input id="task-form-title" value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} placeholder="예: 12월 안전 점검표 제출" />
          </Field>
          <div className="field-row">
            <Field label="마감일" htmlFor="task-form-date" required>
              <Input id="task-form-date" type="date" value={form.dueDate} onChange={(event) => setForm({ ...form, dueDate: event.target.value })} />
            </Field>
            <Field label="마감 시각" htmlFor="task-form-time">
              <Input id="task-form-time" type="time" value={form.dueTime} onChange={(event) => setForm({ ...form, dueTime: event.target.value })} />
            </Field>
            <Field label="우선순위" htmlFor="task-form-priority">
              <Select id="task-form-priority" value={form.priority} onChange={(event) => setForm({ ...form, priority: event.target.value as TaskPriority })}>
                {Object.entries(PRIORITY_META).map(([key, meta]) => <option key={key} value={key}>{meta.label}</option>)}
              </Select>
            </Field>
          </div>
          <div className="field-row">
            <Field label="담당" htmlFor="task-form-owner">
              <Select id="task-form-owner" value={form.ownerUid} onChange={(event) => setForm({ ...form, ownerUid: event.target.value })}>
                {members.map((member) => <option key={member.uid} value={member.uid}>{member.displayName} · {member.department}</option>)}
              </Select>
            </Field>
            <Field label="상태" htmlFor="task-form-status">
              <Select id="task-form-status" value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value as TaskStatus })}>
                <option value="todo">할 일</option>
                <option value="doing">진행 중</option>
                <option value="done">완료</option>
              </Select>
            </Field>
          </div>
          <div className="field-row">
            <Field label="제출처" htmlFor="task-form-to">
              <Input id="task-form-to" value={form.submissionTo} onChange={(event) => setForm({ ...form, submissionTo: event.target.value })} placeholder="교무실, 교육지원청 등" />
            </Field>
            <Field label="제출 형식" htmlFor="task-form-format">
              <Input id="task-form-format" value={form.format} onChange={(event) => setForm({ ...form, format: event.target.value })} placeholder="HWPX 1부, PDF 1부" />
            </Field>
          </div>
          <Field label="필요 서류" htmlFor="task-form-docs" hint="쉼표로 구분합니다.">
            <Input id="task-form-docs" value={form.requiredDocuments} onChange={(event) => setForm({ ...form, requiredDocuments: event.target.value })} placeholder="계획서, 안전 계획, 동의서" />
          </Field>
          <Field label="메모" htmlFor="task-form-notes">
            <Textarea id="task-form-notes" rows={3} value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} />
          </Field>
        </div>
      </Modal>

      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="업무를 삭제할까요?"
        description="삭제한 업무는 되돌릴 수 없습니다. 공지와의 연결도 사라집니다."
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setDeleteTarget(null)}>취소</Button>
            <Button
              variant="danger"
              onClick={() => {
                if (!deleteTarget) return;
                deleteTask(deleteTarget.id);
                if (selectedId === deleteTarget.id) {
                  setSelectedId('');
                  setParams({}, { replace: true });
                }
                setDeleteTarget(null);
                showToast({ tone: 'info', title: '업무를 삭제했습니다' });
              }}
            >
              삭제
            </Button>
          </>
        }
      >
        <p><strong>{deleteTarget?.title}</strong></p>
      </Modal>
    </div>
  );
}

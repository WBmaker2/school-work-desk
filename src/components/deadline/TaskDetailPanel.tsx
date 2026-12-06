import {
  AlarmClock,
  AlertTriangle,
  ArrowRight,
  CalendarDays,
  Check,
  CheckCircle2,
  Clock,
  FileText,
  Link2,
  ListChecks,
  Plus,
  Trash2,
  UserRound,
  X,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge, Button, IconButton, SensitivityBadge } from '../ui';
import { PRIORITY_META, TASK_STATUS_META } from '../../lib/constants';
import { dueLabel, formatDateTimeLabel, formatKoreanDate, formatTime, isTaskOverdue } from '../../lib/dates';
import { useAppStore } from '../../store/useAppStore';
import type { Task } from '../../types';

export function TaskDetailPanel({
  task,
  onClose,
  onEdit,
  onDelete,
  embedded = false,
}: {
  task: Task;
  onClose?: () => void;
  onEdit?: (task: Task) => void;
  onDelete?: (task: Task) => void;
  embedded?: boolean;
}) {
  const members = useAppStore((state) => state.members);
  const drafts = useAppStore((state) => state.drafts);
  const notices = useAppStore((state) => state.notices);
  const updateTask = useAppStore((state) => state.updateTask);
  const owner = members.find((member) => member.uid === task.ownerUid);
  const linkedDraft = drafts.find((draft) => draft.id === task.linkedDraftId);
  const notice = notices.find((item) => item.id === task.sourceNoticeId);
  const overdue = isTaskOverdue(task);
  const done = task.status === 'done';

  return (
    <div className={`task-detail ${done ? 'is-done' : ''} ${embedded ? 'is-embedded' : ''}`}>
      <div className="task-detail-head">
        <div className="task-detail-badges">
          <Badge tone={task.priority === 'high' ? 'danger' : task.priority === 'medium' ? 'warn' : 'muted'}>
            우선순위 {PRIORITY_META[task.priority].label}
          </Badge>
          <Badge tone={done ? 'success' : overdue ? 'danger' : 'amber'}>
            {done ? '완료' : overdue ? '지연' : TASK_STATUS_META[task.status].label}
          </Badge>
        </div>
        {onClose && <IconButton label="상세 닫기" onClick={onClose}><X /></IconButton>}
      </div>

      <h2 className="task-detail-title">{task.title}</h2>

      <div className={`task-due-card ${overdue ? 'is-overdue' : ''}`}>
        {overdue ? <AlertTriangle aria-hidden /> : <CalendarDays aria-hidden />}
        <div>
          <strong>{formatDateTimeLabel(task.dueDate, task.dueTime)}</strong>
          <span>{dueLabel(task.dueDate, task.dueTime)}</span>
        </div>
        {done && <span className="task-done-stamp">완료</span>}
      </div>

      <dl className="task-detail-dl">
        <div><dt><UserRound aria-hidden /> 담당</dt><dd>{owner?.displayName ?? '미지정'} <span className="muted">· {owner?.department ?? ''}</span></dd></div>
        {task.submissionTo && <div><dt><Link2 aria-hidden /> 제출처</dt><dd>{task.submissionTo}</dd></div>}
        {task.format && <div><dt><FileText aria-hidden /> 제출 형식</dt><dd>{task.format}</dd></div>}
        {notice && <div><dt><CalendarDays aria-hidden /> 출처 공지</dt><dd><Link to={`/deadline/inbox?notice=${notice.id}`} className="text-link">{notice.title}</Link></dd></div>}
      </dl>

      {task.requiredDocuments?.length ? (
        <div className="task-docs">
          <h3><ListChecks aria-hidden /> 필요 서류</h3>
          <ul>
            {task.requiredDocuments.map((document) => (
              <li key={document}><span className="doc-check" aria-hidden><Check /></span>{document}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {task.sourceQuote && (
        <blockquote className="task-quote">
          <span>원문 근거</span>
          {task.sourceQuote}
        </blockquote>
      )}

      {task.notes && <p className="task-notes">{task.notes}</p>}

      <div className="task-doc-status">
        <div>
          <span>{linkedDraft ? <CheckCircle2 aria-hidden /> : <Clock aria-hidden />} 연결된 문서</span>
          <strong>{linkedDraft ? linkedDraft.title : '아직 없음'}</strong>
        </div>
        {linkedDraft ? (
          <Link to={`/doc/${linkedDraft.id}`} className="btn btn-secondary btn-sm">
            문서 열기 <ArrowRight aria-hidden />
          </Link>
        ) : (
          <Link
            to={`/doc/new?notice=${task.sourceNoticeId ?? ''}&title=${encodeURIComponent(task.title)}`}
            className="btn btn-primary btn-sm btn-pulse"
          >
            <Plus aria-hidden /> 문서실에서 시작
          </Link>
        )}
      </div>

      {linkedDraft && <SensitivityBadge level={linkedDraft.sensitivity} compact />}

      <div className="task-detail-actions">
        <Button
          variant={done ? 'secondary' : 'primary'}
          onClick={() => updateTask(task.id, { status: done ? 'todo' : 'done' })}
          icon={done ? <Clock aria-hidden /> : <Check aria-hidden />}
        >
          {done ? '완료 취소' : '완료 처리'}
        </Button>
        {onEdit && <Button variant="ghost" size="md" onClick={() => onEdit(task)}>수정</Button>}
        {onDelete && (
          <Button variant="ghost" size="md" onClick={() => onDelete(task)} icon={<Trash2 aria-hidden />}>삭제</Button>
        )}
      </div>

      <div className="task-detail-foot">
        <AlarmClock aria-hidden />
        <span>마감 하루 전 캘린더 알림이 포함됩니다. ICS로 내보내 다른 캘린더에 넣을 수도 있습니다.</span>
      </div>
    </div>
  );
}

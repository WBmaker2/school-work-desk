import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  CalendarPlus,
  Check,
  CheckCircle2,
  ChevronRight,
  ClipboardPaste,
  FileText,
  FileUp,
  Inbox as InboxIcon,
  Loader2,
  LockKeyhole,
  Plus,
  Search,
  Sparkles,
  WandSparkles,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Badge,
  Button,
  Field,
  Input,
  Modal,
  PageHeader,
  Panel,
  ProgressBar,
  Select,
  SensitivityBadge,
  Textarea,
} from '../../components/ui';
import { assessSensitivity, maskText } from '../../lib/sensitivity';
import { extractNoticeLocal, estimateNoticeTokens } from '../../lib/ai/localNotice';
import { extractNoticeRemote, getAiStatus, RemoteAiError, remoteFailureTitle } from '../../lib/ai/remote';
import { addDaysISO, extractDateCandidates, formatKoreanDate, formatShortKorean, formatTime, todayISO } from '../../lib/dates';
import { QualityFeedbackBox } from '../../components/QualityFeedbackBox';
import { extractTextFromFile } from '../../lib/pdf';
import { truncate } from '../../lib/utils';
import { useAppStore } from '../../store/useAppStore';
import type { ExtractedTask, Notice, NoticeExtraction, Sensitivity, TaskPriority } from '../../types';

type EditableTask = ExtractedTask & { ownerUid: string };
type StatusFilter = 'all' | 'new' | 'extracted' | 'confirmed';

const STATUS_LABEL: Record<Notice['status'], { label: string; tone: 'warn' | 'info' | 'success' }> = {
  new: { label: '정리 전', tone: 'warn' },
  extracted: { label: '추출됨', tone: 'info' },
  confirmed: { label: '일정 반영', tone: 'success' },
};

export default function Inbox() {
  const [params, setParams] = useSearchParams();
  const session = useAppStore((state) => state.session)!;
  const notices = useAppStore((state) => state.notices);
  const tasks = useAppStore((state) => state.tasks);
  const members = useAppStore((state) => state.members);
  const addNotice = useAppStore((state) => state.addNotice);
  const markNoticeExtracted = useAppStore((state) => state.markNoticeExtracted);
  const confirmExtraction = useAppStore((state) => state.confirmExtraction);
  const recordAiCall = useAppStore((state) => state.recordAiCall);
  const showToast = useAppStore((state) => state.showToast);
  const usage = useAppStore((state) => state.usage);
  const settings = useAppStore((state) => state.settings);

  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState(params.get('notice') ?? '');
  const [extraction, setExtraction] = useState<NoticeExtraction | null>(null);
  const [draftTasks, setDraftTasks] = useState<EditableTask[]>([]);
  const [activeTask, setActiveTask] = useState(0);
  const [extracting, setExtracting] = useState(false);
  const [stage, setStage] = useState(0);
  const [error, setError] = useState('');
  const [addOpen, setAddOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newPublisher, setNewPublisher] = useState('');
  const [newReceivedAt, setNewReceivedAt] = useState(todayISO());
  const [newRawText, setNewRawText] = useState('');
  const [newSensitivity, setNewSensitivity] = useState<Sensitivity | null>(null);
  const [uploading, setUploading] = useState(false);
  const [ocrProgress, setOcrProgress] = useState<{ status: string; progress: number } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const handleFileRef = useRef<(file?: File) => void>(() => undefined);

  const visibleNotices = useMemo(() => {
    const query = search.trim().toLowerCase();
    return notices
      .filter((notice) => statusFilter === 'all' || notice.status === statusFilter)
      .filter((notice) => !query || `${notice.title} ${notice.publisher} ${notice.rawText}`.toLowerCase().includes(query))
      .sort((a, b) => b.receivedAt.localeCompare(a.receivedAt));
  }, [notices, statusFilter, search]);

  const selectedNotice =
    notices.find((notice) => notice.id === selectedId) ??
    visibleNotices.find((notice) => notice.status === 'new') ??
    visibleNotices[0] ??
    notices[0];
  const confirmedTasks = tasks.filter((task) => task.sourceNoticeId === selectedNotice?.id);
  const autoSensitivity = useMemo(
    () => assessSensitivity(newRawText, 'green'),
    [newRawText],
  );
  const effectiveSensitivity = newSensitivity ?? autoSensitivity.level;
  const usageCount = usage.filter((item) => item.uid === session.uid && item.date === todayISO()).length;

  useEffect(() => {
    if (selectedNotice && selectedNotice.id !== selectedId) setSelectedId(selectedNotice.id);
    setExtraction(null);
    setDraftTasks([]);
    setActiveTask(0);
    setError('');
  }, [selectedId]);

  const chooseNotice = (notice: Notice) => {
    setSelectedId(notice.id);
    setParams({ notice: notice.id }, { replace: true });
    setExtraction(null);
    setDraftTasks([]);
    setError('');
  };

  const runExtraction = async () => {
    if (!selectedNotice) return;
    if (selectedNotice.sensitivity === 'red') {
      setError('빨강 등급 공지는 AI로 추출할 수 없습니다. 원문을 직접 확인해 업무를 추가해 주세요.');
      return;
    }
    if (usageCount >= settings.dailyAiQuota) {
      setError('오늘 AI 사용량을 모두 썼습니다. 내일 다시 시도해 주세요.');
      return;
    }
    setError('');
    setExtracting(true);
    setStage(0);
    const interval = setInterval(() => setStage((value) => Math.min(value + 1, 2)), 320);
    const sourceText = selectedNotice.sensitivity === 'yellow'
      ? maskText(selectedNotice.rawText, members.map((member) => member.displayName)).masked
      : selectedNotice.rawText;
    try {
      const candidates = extractDateCandidates(sourceText, { baseDate: selectedNotice.receivedAt });
      const status = await getAiStatus();
      const remoteAvailable = (settings.aiProvider ?? 'auto') !== 'local' && status.configured && candidates.length > 0;
      let result: NoticeExtraction | null = null;
      let provider: 'local' | 'remote' = 'local';
      let model = 'local-rule-v1';
      let tokensIn = 0;
      let tokensOut = 0;
      let fallbackUsed = false;

      if (remoteAvailable) {
        try {
          const remote = await extractNoticeRemote(
            {
              title: selectedNotice.title,
              publisher: selectedNotice.publisher,
              receivedAt: selectedNotice.receivedAt,
              rawText: sourceText,
              sensitivity: selectedNotice.sensitivity,
              dateCandidates: candidates,
            },
            {
              receivedAt: selectedNotice.receivedAt,
              publisher: selectedNotice.publisher,
              dateCandidates: candidates,
            },
          );
          if (!remote.data.tasks.length) throw new Error('empty remote extraction');
          result = remote.data;
          provider = 'remote';
          model = remote.model;
          tokensIn = remote.usage.tokensIn;
          tokensOut = remote.usage.tokensOut;
        } catch (remoteError) {
          if (remoteError instanceof RemoteAiError && remoteError.code === 'AI_SENSITIVITY_BLOCKED') {
            throw remoteError;
          }
          fallbackUsed = true;
          showToast({
            tone: 'warn',
            title: remoteFailureTitle(remoteError),
            message: '로컬 엔진으로 공지를 다시 읽었습니다.',
          });
        }
      }

      if (!result) {
        result = await extractNoticeLocal({
          rawText: sourceText,
          fallbackTitle: selectedNotice.title,
          publisher: selectedNotice.publisher,
          receivedAt: selectedNotice.receivedAt,
        });
        const localTokens = estimateNoticeTokens(sourceText);
        tokensIn = localTokens.tokensIn;
        tokensOut = localTokens.tokensOut;
      }

      const editable: EditableTask[] = (result.tasks.length
        ? result.tasks
        : [
            {
              title: result.noticeTitle.replace(/\s*안내$/, '') || '공지 업무',
              dueDate: result.dateCandidates[0]?.date ?? addDaysISO(todayISO(), 7),
              dueTime: result.dateCandidates[0]?.time,
              submissionTo: selectedNotice.publisher,
              format: undefined,
              requiredDocuments: [],
              priority: 'medium' as TaskPriority,
              sourceQuote: result.dateCandidates[0]?.quote ?? '',
            },
          ]
      ).map((task) => ({ ...task, ownerUid: session.uid }));
      setExtraction(result);
      setDraftTasks(editable);
      setActiveTask(0);
      markNoticeExtracted(selectedNotice.id);
      recordAiCall({
        action: 'ai.extract',
        operation: 'noticeExtract',
        targetType: 'notice',
        targetId: selectedNotice.id,
        targetTitle: selectedNotice.title,
        tokensIn,
        tokensOut,
        costUsd: 0.001,
        model,
        detail: `업무 후보 ${editable.length}건 · 날짜 후보 ${result.dateCandidates.length}개${selectedNotice.sensitivity === 'yellow' ? ' · 마스킹 후 추출' : ''}${fallbackUsed ? ' · 원격 실패 후 로컬 폴백' : ''}`,
      });
    } catch (err) {
      if (err instanceof RemoteAiError && err.code === 'AI_SENSITIVITY_BLOCKED') {
        setError('민감한 내용이 포함되어 AI로 추출할 수 없습니다. 원문을 직접 확인해 주세요.');
      } else {
        setError('공지를 읽지 못했습니다. 원문을 확인해 주세요.');
      }
    } finally {
      clearInterval(interval);
      setExtracting(false);
    }
  };

  const updateTask = (index: number, patch: Partial<EditableTask>) => {
    setDraftTasks((current) => current.map((task, i) => (i === index ? { ...task, ...patch } : task)));
  };

  const applyDateCandidate = (date: string, time?: string) => {
    updateTask(activeTask, { dueDate: date, dueTime: time });
  };

  const saveTasks = () => {
    if (!selectedNotice || !extraction || !draftTasks.length) return;
    const invalid = draftTasks.find((task) => !task.title.trim() || !task.dueDate);
    if (invalid) {
      setError('업무명과 마감일을 모두 입력해 주세요.');
      return;
    }
    const payload = draftTasks.map((task) => ({
      ...task,
      sourceNoticeId: selectedNotice.id,
      sourceQuote: task.sourceQuote,
    }));
    confirmExtraction(
      selectedNotice.id,
      { ...extraction, tasks: draftTasks.map(({ ownerUid: _ownerUid, ...task }) => task) },
      payload,
    );
    setExtraction(null);
    setDraftTasks([]);
    setError('');
    setParams({ notice: selectedNotice.id }, { replace: true });
  };

  const handleFile = async (file?: File) => {
    if (!file) return;
    setUploading(true);
    setOcrProgress(null);
    setError('');
    try {
      const text = await extractTextFromFile(file, (progress) => setOcrProgress(progress));
      setNewRawText(text);
      const isPastedImage = /^image\.(png|jpe?g|webp|bmp)$/i.test(file.name) || file.name === 'blob';
      if (!newTitle) {
        setNewTitle(isPastedImage ? '붙여넣은 화면 캡처' : file.name.replace(/\.[^.]+$/, ''));
      }
      if (/^image\//i.test(file.type) || /\.(png|jpe?g|webp|bmp)$/i.test(file.name)) {
        showToast({
          tone: 'success',
          title: '이미지에서 텍스트를 가져왔습니다',
          message: '인식 결과를 원문에서 확인하고 필요한 부분을 고쳐 주세요.',
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : '파일을 읽지 못했습니다.');
    } finally {
      setUploading(false);
      setOcrProgress(null);
    }
  };
  handleFileRef.current = handleFile;

  useEffect(() => {
    if (!addOpen) return;
    const onPaste = (event: ClipboardEvent) => {
      const items = event.clipboardData?.items;
      if (!items) return;
      const imageItem = Array.from(items).find((item) => item.type.startsWith('image/'));
      if (!imageItem) return;
      const file = imageItem.getAsFile();
      if (!file) return;
      event.preventDefault();
      void handleFileRef.current(file);
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [addOpen]);

  const saveNotice = () => {
    if (!newTitle.trim() || !newRawText.trim()) {
      setError('공지 제목과 원문을 입력해 주세요.');
      return;
    }
    const id = addNotice({
      title: newTitle.trim(),
      publisher: newPublisher.trim(),
      receivedAt: newReceivedAt,
      rawText: newRawText.trim(),
      sensitivity: effectiveSensitivity,
    });
    setSelectedId(id);
    setParams({ notice: id }, { replace: true });
    setAddOpen(false);
    setNewTitle('');
    setNewPublisher('');
    setNewReceivedAt(todayISO());
    setNewRawText('');
    setNewSensitivity(null);
    setError('');
  };

  return (
    <div className="inbox-page">
      <PageHeader
        eyebrow="마감 레이더 · 공지 인박스"
        title="공지를 넣으면, 할 일이 보입니다"
        description="AI가 업무·마감·제출처·필요 서류를 추출합니다. 날짜 후보를 모두 보여주고, 교사가 확인해야 일정에 들어갑니다."
        actions={
          <>
            <Link to="/deadline" className="btn btn-ghost"><ArrowLeft aria-hidden /> 마감 현황</Link>
            <Button variant="primary" pulse onClick={() => setAddOpen(true)} icon={<Plus aria-hidden />}>공지 추가</Button>
          </>
        }
      />

      <div className="inbox-layout">
        <aside className="inbox-list-column">
          <div className="inbox-toolbar">
            <div className="list-search">
              <Search aria-hidden />
              <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="공지 검색" aria-label="공지 검색" />
            </div>
            <div className="inbox-filters" role="group" aria-label="공지 상태 필터">
              {([
                ['all', '전체'],
                ['new', '정리 전'],
                ['extracted', '추출됨'],
                ['confirmed', '반영'],
              ] as Array<[StatusFilter, string]>).map(([key, label]) => (
                <button key={key} type="button" className={statusFilter === key ? 'is-active' : ''} onClick={() => setStatusFilter(key)}>
                  {label}
                  <span>{key === 'all' ? notices.length : notices.filter((notice) => notice.status === key).length}</span>
                </button>
              ))}
            </div>
          </div>
          <div className="notice-list">
            {visibleNotices.map((notice) => {
              const status = STATUS_LABEL[notice.status];
              return (
                <button
                  key={notice.id}
                  type="button"
                  className={`notice-list-item ${selectedNotice?.id === notice.id ? 'is-selected' : ''}`}
                  onClick={() => chooseNotice(notice)}
                >
                  <span className="notice-list-top">
                    <span>{notice.publisher}</span>
                    <span className="mono">{formatShortKorean(notice.receivedAt)}</span>
                  </span>
                  <strong>{notice.title}</strong>
                  <span className="notice-list-meta">
                    <Badge tone={status.tone}>{status.label}</Badge>
                    <SensitivityBadge level={notice.sensitivity} compact />
                    {notice.extractedTaskIds.length > 0 && <span className="muted small">업무 {notice.extractedTaskIds.length}</span>}
                  </span>
                </button>
              );
            })}
            {visibleNotices.length === 0 && (
              <div className="inbox-empty">
                <InboxIcon aria-hidden />
                <strong>조건에 맞는 공지가 없습니다</strong>
                <span>공지를 추가하거나 필터를 바꿔 보세요.</span>
              </div>
            )}
          </div>
        </aside>

        <section className="inbox-detail-column">
          {selectedNotice ? (
            <>
              <div className="notice-detail-head">
                <div className="notice-detail-top">
                  <Badge tone={STATUS_LABEL[selectedNotice.status].tone}>{STATUS_LABEL[selectedNotice.status].label}</Badge>
                  <SensitivityBadge level={selectedNotice.sensitivity} />
                  <span className="muted small">{selectedNotice.publisher} · {formatKoreanDate(selectedNotice.receivedAt)} 접수</span>
                </div>
                <h2>{selectedNotice.title}</h2>
                {selectedNotice.sensitivity === 'yellow' && (
                  <div className="notice-gate-note">
                    <LockKeyhole aria-hidden />
                    <span>노랑 등급 공지입니다. AI 추출 시 이름·연락처를 마스킹한 사본만 사용합니다.</span>
                  </div>
                )}
                {selectedNotice.sensitivity === 'red' && (
                  <div className="notice-gate-note red">
                    <LockKeyhole aria-hidden />
                    <span>빨강 등급 공지는 AI로 보낼 수 없습니다. 원문을 직접 확인해 업무를 추가하세요.</span>
                  </div>
                )}
                <div className="notice-detail-actions">
                  {selectedNotice.status !== 'confirmed' && (
                    <Button
                      variant="primary"
                      className="btn-pulse"
                      onClick={runExtraction}
                      loading={extracting}
                      disabled={selectedNotice.sensitivity === 'red'}
                      icon={<WandSparkles aria-hidden />}
                    >
                      {selectedNotice.status === 'extracted' ? '다시 추출' : 'AI로 업무 추출'}
                    </Button>
                  )}
                  {selectedNotice.status === 'confirmed' && (
                    <Link to="/deadline/calendar" className="btn btn-primary btn-pulse">
                      <CalendarDays aria-hidden /> 캘린더에서 보기
                    </Link>
                  )}
                  <details className="raw-notice-toggle">
                    <summary>원문 보기</summary>
                    <pre className="notice-raw">{selectedNotice.rawText}</pre>
                  </details>
                </div>
              </div>

              {error && <div className="form-error" role="alert"><AlertTriangle aria-hidden /><p>{error}</p></div>}

              {extracting && (
                <div className="extract-loading">
                  <div className="extract-orb"><Loader2 className="spin" /><Sparkles /></div>
                  <div>
                    <h3>{['공지 문장을 나누는 중', '업무와 마감을 찾는 중', '날짜 후보와 서류를 정리하는 중'][stage]}</h3>
                    <p>교사 확인 전에는 일정이 만들어지지 않습니다.</p>
                  </div>
                </div>
              )}

              {!extracting && extraction && (
                <div className="extraction-panel">
                  <div className="extraction-head">
                    <div>
                      <div className="eyebrow">AI 추출 결과 · 교사 확인 필요</div>
                      <h3>이 내용이 맞나요?</h3>
                      <p>마감일·제출처·필요 서류를 확인한 뒤 일정에 추가하세요.</p>
                    </div>
                    <Button variant="primary" pulse onClick={saveTasks} icon={<CalendarPlus aria-hidden />}>일정에 추가</Button>
                  </div>

                  <div className="extraction-grid">
                    <div className="extraction-tasks">
                      {draftTasks.map((task, index) => (
                        <div
                          key={index}
                          className={`extracted-task ${activeTask === index ? 'is-active' : ''}`}
                          onClick={() => setActiveTask(index)}
                          role="button"
                          tabIndex={0}
                          onKeyDown={(event) => { if (event.key === 'Enter') setActiveTask(index); }}
                        >
                          <div className="extracted-task-head">
                            <span className="extract-task-no">{index + 1}</span>
                            <Field label="업무명" htmlFor={`task-title-${index}`}>
                              <Input id={`task-title-${index}`} value={task.title} onChange={(event) => updateTask(index, { title: event.target.value })} />
                            </Field>
                            <Select value={task.priority} onChange={(event) => updateTask(index, { priority: event.target.value as TaskPriority })} aria-label="우선순위">
                              <option value="high">높음</option>
                              <option value="medium">보통</option>
                              <option value="low">낮음</option>
                            </Select>
                          </div>
                          <div className="field-row">
                            <Field label="마감일" htmlFor={`task-date-${index}`} required>
                              <Input id={`task-date-${index}`} type="date" value={task.dueDate} onChange={(event) => updateTask(index, { dueDate: event.target.value })} />
                            </Field>
                            <Field label="마감 시각" htmlFor={`task-time-${index}`}>
                              <Input id={`task-time-${index}`} type="time" value={task.dueTime ?? ''} onChange={(event) => updateTask(index, { dueTime: event.target.value || undefined })} />
                            </Field>
                            <Field label="담당" htmlFor={`task-owner-${index}`}>
                              <Select id={`task-owner-${index}`} value={task.ownerUid} onChange={(event) => updateTask(index, { ownerUid: event.target.value })}>
                                {members.map((member) => <option key={member.uid} value={member.uid}>{member.displayName} · {member.department}</option>)}
                              </Select>
                            </Field>
                          </div>
                          <div className="field-row">
                            <Field label="제출처" htmlFor={`task-to-${index}`}>
                              <Input id={`task-to-${index}`} value={task.submissionTo ?? ''} onChange={(event) => updateTask(index, { submissionTo: event.target.value })} />
                            </Field>
                            <Field label="제출 형식" htmlFor={`task-format-${index}`}>
                              <Input id={`task-format-${index}`} value={task.format ?? ''} onChange={(event) => updateTask(index, { format: event.target.value })} />
                            </Field>
                          </div>
                          <Field label="필요 서류" htmlFor={`task-docs-${index}`} hint="쉼표로 구분합니다.">
                            <Input
                              id={`task-docs-${index}`}
                              value={task.requiredDocuments.join(', ')}
                              onChange={(event) => updateTask(index, { requiredDocuments: event.target.value.split(',').map((value) => value.trim()).filter(Boolean) })}
                            />
                          </Field>
                          {task.sourceQuote && (
                            <blockquote className="extracted-quote">{task.sourceQuote}</blockquote>
                          )}
                        </div>
                      ))}
                    </div>

                    <aside className="extraction-side">
                      <div className="date-candidates">
                        <h3>날짜 후보 <Badge tone="amber">{extraction.dateCandidates.length}</Badge></h3>
                        <p>공지에 나온 날짜를 모두 모았습니다. 마감일이 맞는지 확인하세요.</p>
                        {extraction.dateCandidates.map((candidate, index) => (
                          <button
                            key={`${candidate.date}-${candidate.time}-${index}`}
                            type="button"
                            className={draftTasks[activeTask]?.dueDate === candidate.date ? 'date-candidate is-active' : 'date-candidate'}
                            onClick={() => applyDateCandidate(candidate.date, candidate.time)}
                          >
                            <span className="date-candidate-date">{formatKoreanDate(candidate.date, { withWeekday: true })}{candidate.time ? ` ${formatTime(candidate.time)}` : ''}</span>
                            <span className="date-candidate-quote">{truncate(candidate.quote, 100)}</span>
                          </button>
                        ))}
                        {extraction.dateCandidates.length === 0 && <p className="muted small">날짜를 찾지 못했습니다. 위에서 직접 입력하세요.</p>}
                      </div>

                      {extraction.ambiguities.length > 0 && (
                        <div className="ambiguities">
                          <h3><AlertTriangle aria-hidden /> 확인할 점</h3>
                          <ul>{extraction.ambiguities.map((item) => <li key={item}>{item}</li>)}</ul>
                        </div>
                      )}

                      <QualityFeedbackBox
                        targetType="notice"
                        targetId={selectedNotice.id}
                        targetTitle={selectedNotice.title}
                        compact
                      />

                      <div className="extraction-note">
                        <CheckCircle2 aria-hidden />
                        <p>일정에 추가하기 전에는 캘린더·브리핑에 반영되지 않습니다.</p>
                      </div>
                    </aside>
                  </div>
                </div>
              )}

              {!extracting && !extraction && selectedNotice.status === 'confirmed' && (
                <Panel title="반영된 업무" subtitle="이 공지에서 만든 일정입니다.">
                  {confirmedTasks.length ? (
                    <div className="confirmed-task-list">
                      {confirmedTasks.map((task) => (
                        <Link key={task.id} to={`/deadline/calendar?task=${task.id}`} className="confirmed-task">
                          <span className="confirmed-task-check"><Check aria-hidden /></span>
                          <div>
                            <strong>{task.title}</strong>
                            <span>{formatKoreanDate(task.dueDate, { withWeekday: true })}{task.dueTime ? ` ${formatTime(task.dueTime)}` : ''} · 담당 {members.find((member) => member.uid === task.ownerUid)?.displayName ?? '미지정'}</span>
                          </div>
                          {task.linkedDraftId ? <Badge tone="success">문서 연결</Badge> : <Badge tone="warn">문서 필요</Badge>}
                          <ChevronRight aria-hidden />
                        </Link>
                      ))}
                    </div>
                  ) : (
                    <p className="muted">연결된 업무가 없습니다.</p>
                  )}
                </Panel>
              )}

              {!extracting && !extraction && selectedNotice.status !== 'confirmed' && (
                <div className="extract-ready">
                  <div className="extract-ready-icon"><Sparkles aria-hidden /></div>
                  <h3>아직 업무를 추출하지 않았습니다</h3>
                  <p>AI가 공지에서 업무명·마감일·제출처·필요 서류를 찾습니다. 날짜는 후보로만 제안합니다.</p>
                  <Button variant="primary" className="btn-pulse" onClick={runExtraction} disabled={selectedNotice.sensitivity === 'red'} icon={<WandSparkles aria-hidden />}>
                    AI로 업무 추출
                  </Button>
                  <details className="raw-notice-accordion">
                    <summary>공지 원문 먼저 보기</summary>
                    <pre className="notice-raw">{selectedNotice.rawText}</pre>
                  </details>
                </div>
              )}
            </>
          ) : (
            <div className="inbox-empty-detail">
              <ClipboardPaste aria-hidden />
              <h2>공지를 선택하세요</h2>
              <p>왼쪽 목록에서 공지를 고르면 추출 결과와 원문을 볼 수 있습니다.</p>
            </div>
          )}
        </section>
      </div>

      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="공지 추가"
        description="텍스트를 붙여넣거나 PDF·TXT·이미지 파일에서 원문을 가져옵니다. 화면 캡처는 Ctrl+V로 붙여넣어도 되고, 이미지는 브라우저에서 OCR로 읽습니다."
        size="xl"
        footer={
          <>
            <Button variant="secondary" onClick={() => setAddOpen(false)}>취소</Button>
            <Button variant="primary" pulse onClick={saveNotice} disabled={uploading} icon={<Plus aria-hidden />}>인박스에 추가</Button>
          </>
        }
      >
        <div className="notice-add-layout">
          <div className="notice-add-main">
            <div className="source-file-drop">
              <FileUp aria-hidden />
              <div>
                <strong>공지 파일에서 텍스트 가져오기</strong>
                <span>PDF, TXT, MD, PNG, JPG, WEBP · 화면 캡처는 Ctrl+V로 붙여넣어도 됩니다</span>
              </div>
              <input
                ref={fileRef}
                type="file"
                accept=".pdf,.txt,.md,.png,.jpg,.jpeg,.webp,.bmp,application/pdf,text/plain,image/png,image/jpeg,image/webp,image/bmp"
                aria-label="공지 PDF·이미지·텍스트 파일 선택"
                onChange={(event) => void handleFile(event.target.files?.[0])}
                className="sr-only"
                id="notice-file"
              />
              <Button variant="secondary" size="sm" loading={uploading} onClick={() => fileRef.current?.click()} icon={<FileUp aria-hidden />}>파일 선택</Button>
            </div>
            {uploading && ocrProgress && (
              <div className="ocr-progress" role="status">
                <div className="ocr-progress-head">
                  <Loader2 className="spin" aria-hidden />
                  <strong>{ocrProgress.status}</strong>
                  <span className="mono">{Math.round(ocrProgress.progress * 100)}%</span>
                </div>
                <ProgressBar value={ocrProgress.progress * 100} tone="success" label="이미지 텍스트 인식" />
                <p>화면 캡처는 글자가 선명하고 여백이 있을수록 잘 읽힙니다. 인식 후 원문을 꼭 확인하세요.</p>
              </div>
            )}
            <Field label="공지 원문" htmlFor="notice-raw" hint="제목, 제출 기한, 제출 서류, 제출처가 포함되도록 붙여넣어 주세요." required>
              <Textarea
                id="notice-raw"
                value={newRawText}
                onChange={(event) => setNewRawText(event.target.value)}
                rows={14}
                placeholder="예: 2026학년도 겨울 현장체험학습 계획 제출 안내&#10;1. 제출 기한: 2026. 12. 11.(금) 17:00까지&#10;2. 제출 서류: 계획서 1부, 안전 계획 1부…"
              />
            </Field>
          </div>
          <aside className="notice-add-side">
            <Field label="공지 제목" htmlFor="notice-title" required>
              <Input id="notice-title" value={newTitle} onChange={(event) => setNewTitle(event.target.value)} placeholder="2026학년도 겨울 현장체험학습 계획 제출 안내" />
            </Field>
            <Field label="발행처" htmlFor="notice-publisher">
              <Input id="notice-publisher" value={newPublisher} onChange={(event) => setNewPublisher(event.target.value)} placeholder="동부교육지원청 체험교육팀" />
            </Field>
            <Field label="접수일" htmlFor="notice-received">
              <Input id="notice-received" type="date" value={newReceivedAt} onChange={(event) => setNewReceivedAt(event.target.value)} />
            </Field>
            <div className={`sensitivity-box sensitivity-box-${effectiveSensitivity} compact`}>
              <div className="sensitivity-box-head">
                <SensitivityBadge level={effectiveSensitivity} />
              </div>
              <p>{autoSensitivity.reasons.length ? autoSensitivity.reasons.join(' · ') : '개인정보 신호를 찾지 못했습니다.'}</p>
              <div className="sensitivity-choice">
                {(['green', 'yellow', 'red'] as Sensitivity[]).map((level) => (
                  <button key={level} type="button" className={effectiveSensitivity === level ? 'is-active' : ''} onClick={() => setNewSensitivity(level)}>
                    {level === 'green' ? '초록' : level === 'yellow' ? '노랑' : '빨강'}
                  </button>
                ))}
              </div>
              {effectiveSensitivity === 'red' && <small className="text-danger">빨강 공지는 AI 추출이 차단됩니다.</small>}
            </div>
            <div className="source-add-warning">
              <AlertTriangle aria-hidden />
              <p>학생 개인정보가 담긴 공지는 빨강으로 두고 AI 추출을 사용하지 마세요.</p>
            </div>
          </aside>
        </div>
        {error && <div className="form-error" role="alert"><AlertTriangle aria-hidden /><p>{error}</p></div>}
      </Modal>
    </div>
  );
}

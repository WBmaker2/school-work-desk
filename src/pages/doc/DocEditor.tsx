import {
  AlertTriangle,
  ArrowLeft,
  Bold,
  Calendar,
  Check,
  ChevronRight,
  Clock,
  FileDown,
  FileText,
  FileCheck2,
  GitCompare,
  Heading2,
  Heading3,
  History,
  Italic,
  List,
  ListChecks,
  ListOrdered,
  Loader2,
  Plus,
  Printer,
  Quote,
  Save,
  Sparkles,
  Table,
  Trash2,
  Undo2,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { DraftHistoryDialog } from '../../components/DraftHistoryDialog';
import { ExportDialog } from '../../components/ExportDialog';
import { QualityFeedbackBox } from '../../components/QualityFeedbackBox';
import {
  Badge,
  Button,
  Checkbox,
  EmptyState,
  IconButton,
  Input,
  Modal,
  ProgressBar,
  SensitivityBadge,
  Textarea,
} from '../../components/ui';
import { DOC_STATUS_META, DOC_TYPE_META, SENSITIVITY_META } from '../../lib/constants';
import { formatKoreanDate, formatShortKorean, formatWon, todayISO } from '../../lib/dates';
import { extractHeadings, markdownStats, renderMarkdown } from '../../lib/markdown';
import { openPrintPreview } from '../../lib/print';
import { sumBudget } from '../../lib/budget';
import { checklistProgress } from '../../lib/formatCheck';
import { sensitivityRank } from '../../lib/sensitivity';
import { cn, truncate } from '../../lib/utils';
import { useAppStore } from '../../store/useAppStore';
import type { DraftStatus, Sensitivity } from '../../types';

type PanelTab = 'checklist' | 'citations' | 'info';
type ViewMode = 'edit' | 'preview';

function insertAtSelection(
  value: string,
  before: string,
  after: string,
  selectionStart: number,
  selectionEnd: number,
): { value: string; cursor: number } {
  const selected = value.slice(selectionStart, selectionEnd);
  const next = value.slice(0, selectionStart) + before + selected + after + value.slice(selectionEnd);
  return { value: next, cursor: selectionStart + before.length + selected.length + after.length };
}

export default function DocEditor() {
  const { id } = useParams();
  const navigate = useNavigate();
  const draft = useAppStore((state) => state.drafts.find((item) => item.id === id));
  const templates = useAppStore((state) => state.templates);
  const members = useAppStore((state) => state.members);
  const updateDraft = useAppStore((state) => state.updateDraft);
  const toggleChecklist = useAppStore((state) => state.toggleChecklist);
  const addChecklistItem = useAppStore((state) => state.addChecklistItem);
  const removeCitation = useAppStore((state) => state.removeCitation);
  const deleteDraft = useAppStore((state) => state.deleteDraft);
  const addAudit = useAppStore((state) => state.addAudit);
  const showToast = useAppStore((state) => state.showToast);
  const template = templates.find((item) => item.id === draft?.templateId);

  const [title, setTitle] = useState(draft?.title ?? '');
  const [content, setContent] = useState(draft?.contentMarkdown ?? '');
  const [saveState, setSaveState] = useState<'saved' | 'saving' | 'dirty'>('saved');
  const [panelTab, setPanelTab] = useState<PanelTab>('checklist');
  const [view, setView] = useState<ViewMode>('edit');
  const [exportOpen, setExportOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [newItem, setNewItem] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const latestRef = useRef({ title, content });

  useEffect(() => {
    if (!draft) return;
    setTitle(draft.title);
    setContent(draft.contentMarkdown);
    setSaveState('saved');
    latestRef.current = { title: draft.title, content: draft.contentMarkdown };
  }, [draft?.id]);

  useEffect(() => {
    latestRef.current = { title, content };
  }, [title, content]);

  useEffect(() => {
    if (!draft) return;
    if (title === draft.title && content === draft.contentMarkdown) return;
    setSaveState('saving');
    const timer = setTimeout(() => {
      updateDraft(draft.id, { title, contentMarkdown: content });
      setSaveState('saved');
    }, 650);
    return () => clearTimeout(timer);
  }, [title, content, draft?.id]);

  useEffect(() => {
    if (!draft) return;
    document.title = `${draft.title} · 문서실`;
  }, [draft?.title]);

  useEffect(() => {
    return () => {
      const state = useAppStore.getState();
      const current = state.drafts.find((item) => item.id === id);
      if (!current) return;
      if (latestRef.current.title !== current.title || latestRef.current.content !== current.contentMarkdown) {
        state.updateDraft(current.id, {
          title: latestRef.current.title,
          contentMarkdown: latestRef.current.content,
        });
      }
    };
  }, [id]);

  const headings = useMemo(() => extractHeadings(content), [content]);
  const stats = useMemo(() => markdownStats(content), [content]);
  const progress = useMemo(() => checklistProgress(draft?.checklist ?? []), [draft?.checklist]);
  const author = members.find((member) => member.uid === draft?.authorUid);
  const requiredUnchecked = (draft?.checklist ?? []).filter((item) => item.required && !item.checked).length;

  if (!draft) {
    return (
      <div className="not-found-inline">
        <EmptyState
          icon={<FileText />}
          title="문서를 찾을 수 없습니다"
          description="삭제되었거나 다른 학교의 문서입니다."
          action={<Link to="/doc" className="btn btn-primary">문서실로 돌아가기</Link>}
        />
      </div>
    );
  }

  const dirty = title !== draft.title || content !== draft.contentMarkdown;

  const flushSave = () => {
    updateDraft(draft.id, { title, contentMarkdown: content });
    setSaveState('saved');
  };

  const openExport = () => {
    flushSave();
    setExportOpen(true);
  };

  const openHistory = () => {
    flushSave();
    setHistoryOpen(true);
  };

  const goCheck = () => {
    flushSave();
    addAudit({
      action: 'ai.check',
      targetType: 'draft',
      targetId: draft.id,
      targetTitle: title,
      detail: '로컬 규칙 기반 서식 체크',
    });
    navigate(`/doc/${draft.id}/check`);
  };

  const handleToolbar = (kind: 'h2' | 'h3' | 'bold' | 'italic' | 'bullet' | 'ordered' | 'quote' | 'date' | 'table') => {
    const textarea = textareaRef.current;
    const start = textarea?.selectionStart ?? content.length;
    const end = textarea?.selectionEnd ?? content.length;
    let before = '';
    let after = '';
    switch (kind) {
      case 'h2':
        before = '\n## ';
        break;
      case 'h3':
        before = '\n### ';
        break;
      case 'bold':
        before = '**';
        after = '**';
        break;
      case 'italic':
        before = '_';
        after = '_';
        break;
      case 'bullet':
        before = '\n- ';
        break;
      case 'ordered':
        before = '\n1. ';
        break;
      case 'quote':
        before = '\n> ';
        break;
      case 'date':
        before = formatKoreanDate(todayISO());
        break;
      case 'table':
        before = '\n| 구분 | 내용 |\n| --- | --- |\n|  |  |\n';
        break;
    }
    const result = insertAtSelection(content, before, after, start, end);
    setContent(result.value);
    setSaveState('dirty');
    requestAnimationFrame(() => {
      textarea?.focus();
      textarea?.setSelectionRange(result.cursor, result.cursor);
    });
  };

  const jumpToLine = (line: number) => {
    const lines = content.split('\n');
    let position = 0;
    for (let i = 0; i < Math.min(line - 1, lines.length); i += 1) {
      position += lines[i].length + 1;
    }
    setView('edit');
    requestAnimationFrame(() => {
      const textarea = textareaRef.current;
      if (!textarea) return;
      textarea.focus();
      textarea.setSelectionRange(position, position + (lines[line - 1]?.length ?? 0));
      const top = (position / Math.max(1, content.length)) * textarea.scrollHeight;
      textarea.scrollTop = Math.max(0, top - 120);
    });
  };

  const setSensitivity = (level: Sensitivity) => {
    if (sensitivityRank(level) < sensitivityRank(draft.sensitivity)) {
      const confirmed = window.confirm(
        `문서의 민감도를 ${SENSITIVITY_META[draft.sensitivity].short}에서 ${SENSITIVITY_META[level].short}로 낮춥니다. 개인정보가 없는지 확인했나요?`,
      );
      if (!confirmed) return;
    }
    updateDraft(draft.id, { sensitivity: level });
    addAudit({
      action: 'draft.update',
      targetType: 'draft',
      targetId: draft.id,
      targetTitle: draft.title,
      detail: `민감도 ${draft.sensitivity} → ${level}`,
    });
    showToast({ tone: 'info', title: '민감도를 변경했습니다', message: SENSITIVITY_META[level].label });
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's') {
      event.preventDefault();
      flushSave();
      showToast({ tone: 'success', title: '저장했습니다' });
    }
  };

  const createdAt = draft.createdAt.slice(0, 10);

  return (
    <div className="doc-editor-page">
      <div className="doc-editor-top">
        <div className="doc-editor-top-left">
          <Link to="/doc" className="back-link"><ArrowLeft aria-hidden /> 문서실</Link>
          <span className="top-sep" aria-hidden />
          <Badge tone="navy">{DOC_TYPE_META[draft.type].label}</Badge>
          <Badge tone={DOC_STATUS_META[draft.status].tone as 'info'}>{DOC_STATUS_META[draft.status].label}</Badge>
          <SensitivityBadge level={draft.sensitivity} compact />
          <span className="save-state" aria-live="polite">
            {saveState === 'saving' || dirty ? <><Loader2 className="spin" aria-hidden /> 저장 중</> : <><Check aria-hidden /> 저장됨</>}
          </span>
        </div>
        <div className="doc-editor-actions">
          <Button variant="ghost" size="sm" onClick={openHistory} icon={<History aria-hidden />}>
            기록 {draft.snapshots.length}
          </Button>
          <Link to={`/doc/${draft.id}/compare`} className="btn btn-ghost btn-sm">
            <GitCompare aria-hidden /> 신구대조표
          </Link>
          <Button variant="secondary" size="sm" onClick={goCheck} icon={<ListChecks aria-hidden />}>
            서식 체크
          </Button>
          <Button variant="primary" size="sm" pulse onClick={openExport} icon={<FileDown aria-hidden />}>
            HWPX 내보내기
          </Button>
        </div>
      </div>

      <div className="editor-grid">
        <aside className="editor-outline">
          <div className="editor-outline-head">
            <span className="eyebrow">문서 개요</span>
            <span className="mono muted">{stats.characters.toLocaleString()}자</span>
          </div>
          <div className="outline-list">
            {headings.map((heading, index) => (
              <button
                key={`${heading.line}-${index}`}
                type="button"
                className={`outline-item level-${heading.level}`}
                onClick={() => jumpToLine(heading.line)}
              >
                {heading.text}
              </button>
            ))}
            {headings.length === 0 && <p className="muted small">제목을 추가하면 개요가 표시됩니다.</p>}
          </div>

          <div className="outline-meta">
            <div><span>템플릿</span><strong>{template?.title ?? '직접 작성'}</strong></div>
            <div><span>작성</span><strong>{author?.displayName ?? '알 수 없음'}</strong></div>
            <div><span>만든 날</span><strong>{formatShortKorean(createdAt)}</strong></div>
            <div><span>수정</span><strong>{formatShortKorean(draft.updatedAt.slice(0, 10))}</strong></div>
          </div>

          <div className="outline-links">
            <button type="button" className="outline-link-btn" onClick={openHistory}>
              <History aria-hidden /> 본문 기록 <span>{draft.snapshots.length}</span>
            </button>
            <Link to={`/doc/${draft.id}/check`}><ListChecks aria-hidden /> 서식 체크</Link>
            <Link to={`/doc/${draft.id}/compare`}><GitCompare aria-hidden /> 신구대조표</Link>
            <Link to="/policy/ask"><Quote aria-hidden /> 규정 찾기</Link>
          </div>

          {draft.topic && (
            <div className="outline-ai-note">
              <Sparkles aria-hidden />
              <span>{draft.aiGenerated ? 'AI 초안으로 시작했습니다' : '직접 작성한 문서입니다'}{draft.generationMasked ? ' · 마스킹 적용' : ''}</span>
            </div>
          )}
        </aside>

        <section className="editor-center">
          <div className="doc-title-row">
            <label htmlFor="doc-title" className="sr-only">문서 제목</label>
            <textarea
              id="doc-title"
              className="doc-title-input"
              value={title}
              rows={2}
              onChange={(event) => setTitle(event.target.value.replace(/\n/g, ' '))}
              aria-label="문서 제목"
            />
            {draft.titleOptions.length > 1 && (
              <details className="title-suggest">
                <summary>제목 후보</summary>
                <div>
                  {draft.titleOptions.map((option) => (
                    <button key={option} type="button" onClick={() => { setTitle(option); }}>{option}</button>
                  ))}
                </div>
              </details>
            )}
          </div>

          <div className="editor-toolbar">
            <div className="toolbar-left">
              <div className="segmented" role="group" aria-label="편집 보기 전환">
                <button type="button" className={view === 'edit' ? 'is-active' : ''} onClick={() => setView('edit')}>편집</button>
                <button type="button" className={view === 'preview' ? 'is-active' : ''} onClick={() => setView('preview')}>미리보기</button>
              </div>
              <span className="toolbar-divider" aria-hidden />
              <div className="toolbar-buttons" aria-label="서식 도구">
                <IconButton label="상위 제목" onClick={() => handleToolbar('h2')}><Heading2 /></IconButton>
                <IconButton label="하위 제목" onClick={() => handleToolbar('h3')}><Heading3 /></IconButton>
                <IconButton label="굵게" onClick={() => handleToolbar('bold')}><Bold /></IconButton>
                <IconButton label="기울임" onClick={() => handleToolbar('italic')}><Italic /></IconButton>
                <IconButton label="글머리 목록" onClick={() => handleToolbar('bullet')}><List /></IconButton>
                <IconButton label="번호 목록" onClick={() => handleToolbar('ordered')}><ListOrdered /></IconButton>
                <IconButton label="인용" onClick={() => handleToolbar('quote')}><Quote /></IconButton>
                <IconButton label="날짜 넣기" onClick={() => handleToolbar('date')}><Calendar /></IconButton>
                <IconButton label="표 넣기" onClick={() => handleToolbar('table')}><Table /></IconButton>
              </div>
            </div>
            <div className="toolbar-right">
              <IconButton label="인쇄 / PDF" onClick={() => openPrintPreview(title, content)}><Printer /></IconButton>
              <IconButton label="저장" onClick={() => { flushSave(); showToast({ tone: 'success', title: '저장했습니다' }); }}><Save /></IconButton>
            </div>
          </div>

          <div className="editor-surface">
            {view === 'edit' ? (
              <textarea
                ref={textareaRef}
                className="doc-textarea"
                value={content}
                onChange={(event) => {
                  setContent(event.target.value);
                  setSaveState('dirty');
                }}
                onKeyDown={handleKeyDown}
                spellCheck={false}
                aria-label="문서 본문 (마크다운)"
              />
            ) : (
              <div className="doc-preview print-doc" dangerouslySetInnerHTML={{ __html: renderMarkdown(content) }} />
            )}
          </div>

          <div className="editor-statusbar">
            <span>{stats.characters.toLocaleString()}자 · 문단 {stats.paragraphs} · 제목 {stats.headings}</span>
            <span>마크다운으로 작성됩니다 · <kbd>⌘/Ctrl</kbd> + <kbd>S</kbd> 저장</span>
            <span className={requiredUnchecked ? 'text-warn' : 'text-success'}>
              {requiredUnchecked ? `필수 확인 ${requiredUnchecked}개 남음` : '필수 확인 완료'}
            </span>
          </div>
        </section>

        <aside className="editor-side">
          <div className="editor-side-tabs" role="tablist" aria-label="문서 보조 패널">
            <button type="button" role="tab" aria-selected={panelTab === 'checklist'} className={panelTab === 'checklist' ? 'is-active' : ''} onClick={() => setPanelTab('checklist')}>
              확인 {requiredUnchecked > 0 && <span>{requiredUnchecked}</span>}
            </button>
            <button type="button" role="tab" aria-selected={panelTab === 'citations'} className={panelTab === 'citations' ? 'is-active' : ''} onClick={() => setPanelTab('citations')}>
              인용 {draft.citations.length}
            </button>
            <button type="button" role="tab" aria-selected={panelTab === 'info'} className={panelTab === 'info' ? 'is-active' : ''} onClick={() => setPanelTab('info')}>
              정보
            </button>
          </div>

          {panelTab === 'checklist' && (
            <div className="editor-panel">
              <div className="editor-panel-head">
                <div>
                  <h3>누락·확인 체크</h3>
                  <p>{progress.done}/{progress.total} 완료 · 필수 {requiredUnchecked}개 남음</p>
                </div>
                <span className="score-mini">{Math.round((progress.done / Math.max(1, progress.total)) * 100)}%</span>
              </div>
              <ProgressBar value={progress.done} max={progress.total || 1} tone={requiredUnchecked ? 'warn' : 'success'} />
              <div className="checklist-editor">
                {draft.checklist.map((item) => (
                  <Checkbox
                    key={item.id}
                    checked={item.checked}
                    onChange={() => toggleChecklist(draft.id, item.id)}
                    label={<span className={item.required ? 'checklist-required' : ''}>{item.label}{item.required && <Badge tone="muted">필수</Badge>}</span>}
                  />
                ))}
              </div>
              <form
                className="add-check-form"
                onSubmit={(event) => {
                  event.preventDefault();
                  addChecklistItem(draft.id, newItem);
                  setNewItem('');
                }}
              >
                <Input value={newItem} onChange={(event) => setNewItem(event.target.value)} placeholder="확인 항목 추가" aria-label="새 확인 항목" />
                <Button type="submit" variant="secondary" size="sm" icon={<Plus aria-hidden />}>추가</Button>
              </form>
              <Button variant="secondary" className="full-width" onClick={goCheck}>
                <ListChecks aria-hidden /> 상세 서식 체크 열기
              </Button>
              <p className="panel-footnote"><AlertTriangle aria-hidden /> 필수 항목을 확인해야 HWPX 제출 사고를 줄일 수 있습니다.</p>
            </div>
          )}

          {panelTab === 'citations' && (
            <div className="editor-panel">
              <div className="editor-panel-head">
                <div>
                  <h3>규정 인용</h3>
                  <p>답변의 조항·페이지·원문을 함께 남깁니다.</p>
                </div>
              </div>
              {draft.citations.length ? (
                <div className="citation-editor-list">
                  {draft.citations.map((citation, index) => (
                    <div key={`${citation.sourceId}-${index}`} className="citation-editor">
                      <div className="citation-editor-head">
                        <Quote aria-hidden />
                        <div>
                          <strong>{citation.title}</strong>
                          <span>{citation.clause ?? '조항 미표기'}{citation.page ? ` · p.${citation.page}` : ''}</span>
                        </div>
                        <IconButton label="인용 삭제" onClick={() => removeCitation(draft.id, index)}><Trash2 /></IconButton>
                      </div>
                      <blockquote>{citation.quote}</blockquote>
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyState
                  icon={<Quote />}
                  title="인용한 규정이 없습니다"
                  description="규정 레이더에서 근거를 찾아 이 문서에 넣을 수 있습니다."
                  action={<Link to="/policy/ask" className="btn btn-secondary btn-sm">규정에 묻기</Link>}
                />
              )}
              <Link to="/policy/ask" className="btn btn-secondary full-width">
                <Quote aria-hidden /> 규정 레이더에서 인용 찾기
              </Link>
            </div>
          )}

          {panelTab === 'info' && (
            <div className="editor-panel">
              <div className="editor-panel-head">
                <div>
                  <h3>문서 정보</h3>
                  <p>민감도·일정·예산·버전을 확인합니다.</p>
                </div>
              </div>

              <div className="info-section">
                <h4>민감도</h4>
                <div className="sensitivity-choice info-sensitivity">
                  {(['green', 'yellow', 'red'] as Sensitivity[]).map((level) => (
                    <button key={level} type="button" className={draft.sensitivity === level ? 'is-active' : ''} onClick={() => setSensitivity(level)}>
                      {SENSITIVITY_META[level].short}
                    </button>
                  ))}
                </div>
                <p className="small muted">{SENSITIVITY_META[draft.sensitivity].ai}</p>
              </div>

              {draft.titleOptions.length > 1 && (
                <div className="info-section">
                  <h4>제목 후보</h4>
                  {draft.titleOptions.map((option) => (
                    <button key={option} type="button" className="title-option-line" onClick={() => setTitle(option)}>{option}</button>
                  ))}
                </div>
              )}

              {draft.schedule.length > 0 && (
                <div className="info-section">
                  <h4>일정</h4>
                  <div className="info-schedule">
                    {draft.schedule.map((item) => (
                      <div key={`${item.date}-${item.item}`}>
                        <span className="mono">{formatKoreanDate(item.date)}</span>
                        <strong>{item.item}</strong>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {draft.budget.length > 0 && (
                <div className="info-section">
                  <h4>예산</h4>
                  <div className="info-budget">
                    {draft.budget.map((item) => (
                      <div key={item.item}><span>{item.item}</span><span className="mono">{formatWon(item.amount)}</span></div>
                    ))}
                    <div className="info-budget-total"><span>합계</span><strong>{formatWon(sumBudget(draft.budget))}</strong></div>
                  </div>
                </div>
              )}

              {draft.attachments.length > 0 && (
                <div className="info-section">
                  <h4>붙임</h4>
                  <ul className="info-attachments">
                    {draft.attachments.map((attachment) => <li key={attachment}>{attachment}</li>)}
                  </ul>
                </div>
              )}

              <div className="info-section">
                <h4>기존 HWPX 양식</h4>
                <p className="small muted">학교에서 쓰는 HWPX 양식의 빈칸을 이 문서 값으로 채웁니다.</p>
                <Link to={`/doc/templates?fill=1&draft=${draft.id}`} className="btn btn-secondary btn-sm full-width">
                  <FileCheck2 aria-hidden /> 양식에 값 채우기
                </Link>
              </div>

              <div className="info-section">
                <h4>본문 기록</h4>
                <p className="small muted">AI 교체 전·내보내기 전 본문을 자동으로 남깁니다. 현재 {draft.snapshots.length}개 기록이 있습니다.</p>
                <Button variant="secondary" size="sm" className="full-width" onClick={openHistory} icon={<History aria-hidden />}>
                  본문 기록 열기
                </Button>
              </div>

              <div className="info-section">
                <h4>내보낸 버전</h4>
                {draft.versions.length ? (
                  <div className="info-versions">
                    {draft.versions.slice().reverse().map((version) => (
                      <div key={version.id}>
                        <FileText aria-hidden />
                        <div><strong>{version.label}</strong><span>{version.filename} · {formatShortKorean(version.createdAt.slice(0, 10))}</span></div>
                        <Badge tone={version.validation === 'pass' ? 'success' : 'warn'}>{version.validation === 'pass' ? '검증' : '경고'}</Badge>
                      </div>
                    ))}
                  </div>
                ) : <p className="small muted">아직 내보낸 버전이 없습니다.</p>}
              </div>

              <div className="info-section">
                <h4>상태</h4>
                <div className="info-status-buttons">
                  {(['draft', 'review', 'archived'] as DraftStatus[]).map((status) => (
                    <button
                      key={status}
                      type="button"
                      className={draft.status === status ? 'is-active' : ''}
                      onClick={() => updateDraft(draft.id, { status })}
                    >
                      {DOC_STATUS_META[status].label}
                    </button>
                  ))}
                </div>
              </div>

              {draft.memo && (
                <div className="info-section">
                  <h4>AI 초안 메모</h4>
                  <p className="info-memo">{truncate(draft.memo, 240)}</p>
                </div>
              )}

              <div className="info-section">
                <h4>AI 결과 피드백</h4>
                <QualityFeedbackBox targetType="draft" targetId={draft.id} targetTitle={draft.title} />
              </div>

              <div className="info-danger">
                <Button variant="danger" size="sm" onClick={() => setDeleteOpen(true)} icon={<Trash2 aria-hidden />}>문서 삭제</Button>
              </div>
            </div>
          )}
        </aside>
      </div>

      <ExportDialog draft={{ ...draft, title, contentMarkdown: content }} open={exportOpen} onClose={() => setExportOpen(false)} />

      <DraftHistoryDialog
        open={historyOpen}
        onClose={() => setHistoryOpen(false)}
        draftId={draft.id}
        currentTitle={title}
        currentContent={content}
        onRestore={(snapshot) => {
          setTitle(snapshot.title);
          setContent(snapshot.contentMarkdown);
          latestRef.current = { title: snapshot.title, content: snapshot.contentMarkdown };
          setSaveState('saved');
        }}
      />

      <Modal
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        title="문서를 삭제할까요?"
        description="삭제한 문서는 되돌릴 수 없습니다. 연결된 마감 업무의 문서 링크도 해제됩니다."
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setDeleteOpen(false)}>취소</Button>
            <Button
              variant="danger"
              onClick={() => {
                deleteDraft(draft.id);
                navigate('/doc');
              }}
            >
              삭제
            </Button>
          </>
        }
      >
        <p><strong>{title}</strong></p>
      </Modal>
    </div>
  );
}

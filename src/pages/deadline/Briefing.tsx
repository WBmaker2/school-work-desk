import {
  AlertTriangle,
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileText,
  Printer,
  Sparkles,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Badge, Button, EmptyState, PageHeader, Panel, ProgressBar } from '../../components/ui';
import { PRIORITY_META } from '../../lib/constants';
import {
  formatKoreanDate,
  formatShortKorean,
  formatTime,
  formatWeekRange,
  todayISO,
  weekStartOfWeek,
} from '../../lib/dates';
import { buildBriefing } from '../../lib/ai/localBriefing';
import { generateBriefingRemote, getAiStatus } from '../../lib/ai/remote';
import { useAiStatus } from '../../lib/ai/useAiStatus';
import { openPrintPreview } from '../../lib/print';
import { wait } from '../../lib/utils';
import { useAppStore } from '../../store/useAppStore';
import type { Task } from '../../types';

function taskLine(task: Task, memberName: string): string {
  return `- ${task.title} · ${formatKoreanDate(task.dueDate)}${task.dueTime ? ` ${formatTime(task.dueTime)}` : ''} · 담당 ${memberName}`;
}

export default function Briefing() {
  const session = useAppStore((state) => state.session)!;
  const tasks = useAppStore((state) => state.tasks);
  const drafts = useAppStore((state) => state.drafts);
  const members = useAppStore((state) => state.members);
  const settings = useAppStore((state) => state.settings);
  const markBriefingGenerated = useAppStore((state) => state.markBriefingGenerated);
  const lastBriefingAt = useAppStore((state) => state.lastBriefingAt);
  const showToast = useAppStore((state) => state.showToast);
  const aiStatus = useAiStatus();
  const [weekStart, setWeekStart] = useState(weekStartOfWeek());
  const [generating, setGenerating] = useState(false);
  const [generated, setGenerated] = useState(Boolean(lastBriefingAt));
  const [narrative, setNarrative] = useState('');
  const [narrativeProvider, setNarrativeProvider] = useState<'local' | 'remote'>('local');
  const [narrativeModel, setNarrativeModel] = useState('local-rule-v1');

  const visibleTasks = session.role === 'teacher' ? tasks.filter((task) => task.ownerUid === session.uid) : tasks;
  const briefing = useMemo(() => buildBriefing(visibleTasks, members, drafts, weekStart), [visibleTasks, members, drafts, weekStart]);
  const memberName = (uid: string) => members.find((member) => member.uid === uid)?.displayName ?? '미지정';
  const weekKey = weekStart.toISOString().slice(0, 10);

  useEffect(() => {
    setGenerated(false);
    setNarrative('');
    setNarrativeProvider('local');
  }, [weekKey]);

  useEffect(() => {
    if (!narrative) setNarrative(briefing.narrative);
  }, [briefing.narrative, narrative]);

  const generate = async () => {
    setGenerating(true);
    await wait(250);
    let nextNarrative = briefing.narrative;
    let provider: 'local' | 'remote' = 'local';
    let model = 'local-rule-v1';
    let tokensIn = 1800;
    let tokensOut = 420;
    let fallbackUsed = false;
    const remoteAvailable = (settings.aiProvider ?? 'auto') !== 'local' && aiStatus.configured;

    if (remoteAvailable) {
      try {
        const remote = await generateBriefingRemote({
          weekLabel: briefing.weekLabel,
          dueThisWeek: briefing.dueThisWeek.map((task) => ({
            title: task.title,
            dueDate: task.dueDate,
            dueTime: task.dueTime,
            owner: memberName(task.ownerUid),
          })),
          delayed: briefing.delayed.map((task) => ({ title: task.title, dueDate: task.dueDate, owner: memberName(task.ownerUid) })),
          nextWeek: briefing.nextWeek.map((task) => ({ title: task.title, dueDate: task.dueDate, owner: memberName(task.ownerUid) })),
          docsMissing: briefing.docsMissing.map((task) => ({ title: task.title, dueDate: task.dueDate, owner: memberName(task.ownerUid) })),
          byOwner: briefing.byOwner.map(({ member, tasks }) => ({
            name: member?.displayName ?? '미지정',
            count: tasks.length,
            high: tasks.filter((task) => task.priority === 'high').length,
          })),
        });
        nextNarrative = remote.data.narrative;
        provider = 'remote';
        model = remote.model;
        tokensIn = remote.usage.tokensIn;
        tokensOut = remote.usage.tokensOut;
      } catch {
        fallbackUsed = true;
        showToast({
          tone: 'warn',
          title: '원격 AI가 잠시 불안정합니다',
          message: '로컬 엔진으로 브리핑을 만들었습니다.',
        });
      }
    }

    setNarrativeProvider(provider);
    setNarrativeModel(model);
    setNarrative(nextNarrative);
    markBriefingGenerated({
      tokensIn,
      tokensOut,
      costUsd: 0.001,
      model,
      detail: `주간 브리핑 생성${fallbackUsed ? ' · 원격 실패 후 로컬 폴백' : ''}`,
    });
    setGenerated(true);
    setGenerating(false);
  };

  const printMarkdown = `# 주간 브리핑 · ${briefing.weekLabel}

## 요약

${narrative || briefing.narrative}

## 이번 주 마감 (${briefing.dueThisWeek.length})

${briefing.dueThisWeek.map((task) => taskLine(task, memberName(task.ownerUid))).join('\n') || '- 없음'}

## 지연 (${briefing.delayed.length})

${briefing.delayed.map((task) => taskLine(task, memberName(task.ownerUid))).join('\n') || '- 없음'}

## 다음 주 준비 (${briefing.nextWeek.length})

${briefing.nextWeek.map((task) => taskLine(task, memberName(task.ownerUid))).join('\n') || '- 없음'}

## 문서가 필요한 일 (${briefing.docsMissing.length})

${briefing.docsMissing.map((task) => taskLine(task, memberName(task.ownerUid))).join('\n') || '- 없음'}
`;

  const dueRatio = briefing.dueThisWeek.length ? Math.round(((briefing.dueThisWeek.length - briefing.delayed.length) / briefing.dueThisWeek.length) * 100) : 100;

  return (
    <div className="briefing-page">
      <PageHeader
        eyebrow="마감 레이더 · 주간 브리핑"
        title="이번 주, 무엇부터 끝내야 할까요"
        description="마감·지연·문서 없는 일을 한 번에 정리합니다. 브리핑 문장은 실제 업무 데이터에서만 만듭니다."
        actions={
          <>
            <Button variant="ghost" onClick={() => openPrintPreview(`주간 브리핑 · ${briefing.weekLabel}`, printMarkdown)} icon={<Printer aria-hidden />}>인쇄</Button>
            <Button variant="primary" className="btn-pulse" onClick={generate} loading={generating} icon={<Sparkles aria-hidden />}>
              브리핑 생성
            </Button>
          </>
        }
      />

      <div className="briefing-weekbar">
        <button type="button" className="icon-btn" aria-label="이전 주" onClick={() => setWeekStart(new Date(weekStart.getFullYear(), weekStart.getMonth(), weekStart.getDate() - 7))}><ChevronLeft /></button>
        <div>
          <h2>{briefing.weekLabel}</h2>
          <span className="muted small">{formatKoreanDate(todayISO(), { withWeekday: true })} 기준</span>
        </div>
        <button type="button" className="icon-btn" aria-label="다음 주" onClick={() => setWeekStart(new Date(weekStart.getFullYear(), weekStart.getMonth(), weekStart.getDate() + 7))}><ChevronRight /></button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setWeekStart(weekStartOfWeek())}>이번 주</button>
        <Link to="/deadline/calendar" className="text-link briefing-calendar-link">캘린더 <ArrowRight aria-hidden /></Link>
      </div>

      <div className="briefing-stats">
        <div className="briefing-stat briefing-stat-main">
          <span>이번 주 마감</span>
          <strong>{briefing.dueThisWeek.length}</strong>
          <small>확인된 일정</small>
        </div>
        <div className="briefing-stat">
          <span>지연</span>
          <strong className={briefing.delayed.length ? 'text-danger' : ''}>{briefing.delayed.length}</strong>
          <small>먼저 확인</small>
        </div>
        <div className="briefing-stat">
          <span>다음 주</span>
          <strong>{briefing.nextWeek.length}</strong>
          <small>미리 준비</small>
        </div>
        <div className="briefing-stat">
          <span>문서 필요</span>
          <strong>{briefing.docsMissing.length}</strong>
          <small>초안 없는 업무</small>
        </div>
        <div className="briefing-stat briefing-stat-progress">
          <span>이번 주 진척</span>
          <ProgressBar value={briefing.dueThisWeek.length - briefing.delayed.length} max={briefing.dueThisWeek.length || 1} tone={briefing.delayed.length ? 'warn' : 'success'} />
          <small>{dueRatio}% · 지연 {briefing.delayed.length}건</small>
        </div>
      </div>

      <div className="briefing-layout">
        <div className="briefing-main">
          <Panel
            className="briefing-ai-panel"
            title={<><Sparkles aria-hidden /> 이번 주 브리핑</>}
            subtitle={generated ? `AI 초안 · ${new Date().toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' })} 생성` : '버튼을 누르면 실제 업무 데이터로 문장을 만듭니다.'}
          >
            {generated ? (
              <>
                <div className="briefing-narrative">
                  <span className="briefing-quote-mark" aria-hidden>“</span>
                  <p>{narrative || briefing.narrative}</p>
                </div>
                <div className="briefing-ai-foot">
                  <Badge tone={narrativeProvider === 'remote' ? 'navy' : 'teal'}>
                    <Sparkles aria-hidden /> {narrativeProvider === 'remote' ? `원격 AI · ${narrativeModel}` : '로컬 규칙 엔진'}
                  </Badge>
                  <span>날짜·업무는 캘린더 데이터에서만 가져왔습니다. 발송 전에 담당자가 확인하세요.</span>
                </div>
              </>
            ) : (
              <div className="briefing-placeholder">
                <div className="briefing-placeholder-icon"><Sparkles aria-hidden /></div>
                <h3>이번 주 업무를 문장으로 정리해 드립니다</h3>
                <p>이번 주 마감 {briefing.dueThisWeek.length}개, 지연 {briefing.delayed.length}개, 문서가 필요한 일 {briefing.docsMissing.length}개를 바탕으로 브리핑을 만듭니다.</p>
                <Button variant="primary" pulse onClick={generate} loading={generating}><Sparkles aria-hidden /> 브리핑 문장 생성</Button>
              </div>
            )}
          </Panel>

          <Panel title="이번 주 마감" subtitle="교사 확인이 끝난 업무입니다." actions={<Badge tone="amber">{briefing.dueThisWeek.length}개</Badge>}>
            {briefing.dueThisWeek.length ? (
              <div className="briefing-task-list">
                {briefing.dueThisWeek.map((task) => {
                  const linked = drafts.find((draft) => draft.id === task.linkedDraftId);
                  return (
                    <div key={task.id} className="briefing-task">
                      <div className={`briefing-task-date priority-${task.priority}`}>
                        <span>{formatShortKorean(task.dueDate)}</span>
                        <strong>{task.dueTime ? formatTime(task.dueTime) : '시간 미정'}</strong>
                      </div>
                      <div className="briefing-task-copy">
                        <Link to={`/deadline/calendar?task=${task.id}`} className="briefing-task-title">{task.title}</Link>
                        <span>담당 {memberName(task.ownerUid)} · {PRIORITY_META[task.priority].label} 우선순위</span>
                        {task.sourceQuote && <small>{task.sourceQuote}</small>}
                      </div>
                      <div className="briefing-task-state">
                        {linked ? (
                          <Badge tone="success"><CheckCircle2 aria-hidden /> 초안 있음</Badge>
                        ) : (
                          <Badge tone="warn"><FileText aria-hidden /> 초안 없음</Badge>
                        )}
                        {linked ? (
                          <Link to={`/doc/${linked.id}`} className="btn btn-ghost btn-sm">문서 열기</Link>
                        ) : (
                          <Link to={`/doc/new?notice=${task.sourceNoticeId ?? ''}&title=${encodeURIComponent(task.title)}`} className="btn btn-secondary btn-sm">문서실에서 시작</Link>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <EmptyState icon={<CheckCircle2 />} title="이번 주 마감이 없습니다" description="새 공지를 확인하거나 다음 주 준비를 살펴보세요." />
            )}
          </Panel>

          <div className="briefing-two-col">
            <Panel title="지연된 일" subtitle="완료하지 않은 지난 마감입니다.">
              {briefing.delayed.length ? (
                <div className="briefing-mini-list">
                  {briefing.delayed.map((task) => (
                    <Link key={task.id} to={`/deadline/calendar?task=${task.id}`} className="briefing-mini-item is-danger">
                      <AlertTriangle aria-hidden />
                      <div><strong>{task.title}</strong><span>{formatKoreanDate(task.dueDate)} 마감 · 담당 {memberName(task.ownerUid)}</span></div>
                      <ChevronRight aria-hidden />
                    </Link>
                  ))}
                </div>
              ) : <p className="panel-empty-text"><CheckCircle2 aria-hidden /> 지연된 일이 없습니다.</p>}
            </Panel>

            <Panel title="다음 주 준비" subtitle="미리 살펴볼 업무입니다.">
              {briefing.nextWeek.length ? (
                <div className="briefing-mini-list">
                  {briefing.nextWeek.map((task) => (
                    <Link key={task.id} to={`/deadline/calendar?task=${task.id}`} className="briefing-mini-item">
                      <CalendarDays aria-hidden />
                      <div><strong>{task.title}</strong><span>{formatKoreanDate(task.dueDate)} · 담당 {memberName(task.ownerUid)}</span></div>
                      <ChevronRight aria-hidden />
                    </Link>
                  ))}
                </div>
              ) : <p className="panel-empty-text"><Clock aria-hidden /> 다음 주 일정이 아직 없습니다.</p>}
            </Panel>
          </div>
        </div>

        <aside className="briefing-side">
          <Panel title="문서가 필요한 일" subtitle="초안이 아직 연결되지 않은 업무입니다.">
            {briefing.docsMissing.length ? (
              <div className="docs-needed-list">
                {briefing.docsMissing.map((task) => (
                  <div key={task.id} className="docs-needed">
                    <div>
                      <strong>{task.title}</strong>
                      <span>{formatKoreanDate(task.dueDate)} · 필요 서류 {task.requiredDocuments?.length ?? 0}개</span>
                    </div>
                    <Link to={`/doc/new?notice=${task.sourceNoticeId ?? ''}&title=${encodeURIComponent(task.title)}`} className="btn btn-primary btn-sm">문서 시작</Link>
                  </div>
                ))}
              </div>
            ) : <p className="panel-empty-text"><CheckCircle2 aria-hidden /> 문서가 필요한 업무가 없습니다.</p>}
          </Panel>

          <Panel title="담당자별" subtitle="업무 부담을 확인합니다.">
            <div className="owner-summary">
              {briefing.byOwner.map(({ member, tasks: ownerTasks }) => (
                <div key={member?.uid ?? 'none'} className="owner-row">
                  <span className="avatar avatar-sm">{member?.displayName.slice(0, 1) ?? '?'}</span>
                  <div>
                    <strong>{member?.displayName ?? '미지정'}</strong>
                    <span>{member?.department ?? ''} · {ownerTasks.length}건</span>
                  </div>
                  <div className="owner-priority">
                    {ownerTasks.filter((task) => task.priority === 'high').length > 0 && (
                      <Badge tone="danger">높음 {ownerTasks.filter((task) => task.priority === 'high').length}</Badge>
                    )}
                    <Badge tone="muted">{ownerTasks.filter((task) => task.status === 'doing').length} 진행</Badge>
                  </div>
                </div>
              ))}
              {briefing.byOwner.length === 0 && <p className="muted small">담당 업무가 없습니다.</p>}
            </div>
          </Panel>

          <div className="side-note">
            <Sparkles aria-hidden />
            <div>
              <strong>AI는 날짜를 확정하지 않습니다</strong>
              <p>브리핑에 나온 마감일은 교사가 확인한 캘린더 일정입니다. 변경이 필요하면 업무 상세에서 수정하세요.</p>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

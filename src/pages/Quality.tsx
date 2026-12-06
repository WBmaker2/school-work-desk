import {
  AlertTriangle,
  BarChart3,
  CalendarCheck2,
  CheckCircle2,
  CircleAlert,
  Download,
  FileCheck2,
  FileText,
  Loader2,
  Play,
  Quote,
  Scale,
  Sparkles,
  ThumbsUp,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Badge,
  Button,
  EmptyState,
  PageHeader,
  Panel,
  ProgressBar,
} from '../components/ui';
import { AUDIT_ACTION_META, ROLE_META } from '../lib/constants';
import { formatKoreanDate, formatShortKorean, todayISO } from '../lib/dates';
import {
  computePilotMetrics,
  feedbackDateLabel,
  feedbackTypeLabel,
  runLocalQualityChecks,
  summarizeFeedback,
  type QualityRun,
} from '../lib/quality';
import { downloadBlob, safeFilename } from '../lib/utils';
import { useAppStore } from '../store/useAppStore';

const METRIC_ICONS = {
  drafts: FileText,
  versions: FileCheck2,
  citations: Scale,
  notices: CalendarCheck2,
  feedback: ThumbsUp,
  cost: Sparkles,
  review: AlertTriangle,
} as const;

export default function Quality() {
  const session = useAppStore((state) => state.session)!;
  const school = useAppStore((state) => state.school);
  const members = useAppStore((state) => state.members);
  const drafts = useAppStore((state) => state.drafts);
  const notices = useAppStore((state) => state.notices);
  const policyQueries = useAppStore((state) => state.policyQueries);
  const usage = useAppStore((state) => state.usage);
  const qualityFeedback = useAppStore((state) => state.qualityFeedback);
  const auditLogs = useAppStore((state) => state.auditLogs);
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState({ completed: 0, total: 11, title: '' });
  const [run, setRun] = useState<QualityRun | null>(null);
  const [error, setError] = useState('');

  const pilot = useMemo(
    () => computePilotMetrics({ drafts, policyQueries, notices, usage, qualityFeedback, members }),
    [drafts, policyQueries, notices, usage, qualityFeedback, members],
  );
  const feedbackRows = useMemo(() => summarizeFeedback(pilot.feedback, 24), [pilot.feedback]);

  if (session.role === 'teacher') {
    return (
      <div className="quality-page">
        <PageHeader
          eyebrow="파일럿 품질"
          title="품질 콘솔은 부장·행정 이상이 볼 수 있습니다"
          description="선생님은 문서 편집기와 공지 추출 결과에서 AI 품질 의견을 남길 수 있습니다."
        />
        <EmptyState
          icon={<BarChart3 />}
          title="접근 권한이 없습니다"
          description={`${ROLE_META.teacher.label} 계정은 자신의 문서·질문·업무를 볼 수 있고, 학교 전체 품질 지표는 부장·행정과 관리자만 확인합니다.`}
          action={<Link to="/desk" className="btn btn-primary">대시보드로</Link>}
        />
      </div>
    );
  }

  const runChecks = async () => {
    setRunning(true);
    setError('');
    setProgress({ completed: 0, total: 11, title: '점검 준비 중' });
    try {
      const result = await runLocalQualityChecks((completed, total, title) => {
        setProgress({ completed, total, title });
      });
      setRun(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : '품질 점검을 실행하지 못했습니다.');
    } finally {
      setRunning(false);
    }
  };

  const exportReport = () => {
    const payload = {
      generatedAt: new Date().toISOString(),
      school: { name: school.name, district: school.district },
      generatedBy: session.name,
      metrics: pilot.raw,
      feedback: pilot.feedback,
      regression: run,
      latestAudit: auditLogs.slice(0, 30).map((log) => ({
        action: log.action,
        targetTitle: log.targetTitle,
        model: log.model,
        createdAt: log.createdAt,
      })),
    };
    const filename = safeFilename(`파일럿품질리포트_${todayISO()}.json`);
    downloadBlob(filename, new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }));
  };

  const currentProgress = progress.total > 0 ? Math.round((progress.completed / progress.total) * 100) : 0;

  return (
    <div className="quality-page">
      <PageHeader
        eyebrow="파일럿 품질 · 교사 피드백"
        title="AI가 실제 업무에 도움이 되는지 확인합니다"
        description="AI 초안·HWPX 검증·규정 출처·공지 추출·교사 피드백을 한 화면에 모읍니다. 회귀 점검은 고정 fixture로 로컬 엔진을 다시 확인합니다."
        actions={
          <>
            <Button variant="secondary" onClick={exportReport} icon={<Download aria-hidden />}>리포트 내보내기</Button>
            <Button variant="primary" className="btn-pulse" onClick={runChecks} loading={running} icon={<Play aria-hidden />}>
              회귀 점검 실행
            </Button>
          </>
        }
      />

      <div className="quality-summary-row">
        <div className="quality-score-card">
          <div className="quality-score-head">
            <span className="quality-score-icon"><BarChart3 aria-hidden /></span>
            <div>
              <span>파일럿 품질 현황</span>
              <strong>{run ? `${run.score}점` : '점검 전'}</strong>
            </div>
            {run && <Badge tone={run.failed ? 'warn' : 'success'}>{run.failed ? `실패 ${run.failed}` : '모두 통과'}</Badge>}
          </div>
          <p>
            {run
              ? `${run.passed}/${run.total} fixture 통과 · ${formatKoreanDate(run.finishedAt.slice(0, 10))} ${run.finishedAt.slice(11, 16)}`
              : '아직 이번 세션에서 회귀 점검을 실행하지 않았습니다. 고정 fixture 11개로 로컬 엔진을 확인하세요.'}
          </p>
          <div className="quality-score-foot">
            <span>교사 피드백 {pilot.totalFeedback}건</span>
            <span>도움됨 {pilot.helpfulRatio}%</span>
            <span>AI 호출 {pilot.raw.aiCalls}회</span>
          </div>
        </div>

        <div className="quality-metric-grid">
          {pilot.metrics.map((metric) => {
            const Icon = METRIC_ICONS[metric.id as keyof typeof METRIC_ICONS] ?? BarChart3;
            return (
              <div key={metric.id} className={`quality-metric tone-${metric.tone}`}>
                <div className="quality-metric-head">
                  <span><Icon aria-hidden /></span>
                  <strong>{metric.label}</strong>
                </div>
                <div className="quality-metric-value">{metric.value}</div>
                <p>{metric.detail}</p>
                {typeof metric.progress === 'number' && (
                  <ProgressBar
                    value={metric.progress}
                    tone={metric.tone === 'danger' ? 'danger' : metric.tone === 'warn' ? 'warn' : 'success'}
                  />
                )}
              </div>
            );
          })}
        </div>
      </div>

      {error && (
        <div className="form-error" role="alert">
          <CircleAlert aria-hidden />
          <p>{error}</p>
        </div>
      )}

      <div className="quality-grid">
        <Panel
          title="교사 피드백"
          subtitle="문서 초안·공지 추출·규정 답변에 남긴 의견입니다."
          actions={<Badge tone={pilot.helpfulRatio >= 70 ? 'success' : 'warn'}>{pilot.helpfulRatio}% 도움됨</Badge>}
        >
          {feedbackRows.length ? (
            <div className="quality-feedback-list">
              {feedbackRows.map((row) => (
                <article key={row.id} className="quality-feedback-row">
                  <div className={`quality-feedback-rating rating-${row.rating}`}>
                    {row.rating === 'helpful' ? <ThumbsUp aria-hidden /> : <AlertTriangle aria-hidden />}
                  </div>
                  <div className="quality-feedback-copy">
                    <div className="quality-feedback-title">
                      <strong>{row.targetTitle}</strong>
                      <Badge tone="muted">{feedbackTypeLabel(row.targetType)}</Badge>
                      <Badge tone={row.rating === 'helpful' ? 'success' : 'warn'}>
                        {row.rating === 'helpful' ? '도움됨' : '아쉬움'}
                      </Badge>
                    </div>
                    {row.comment && <p>“{row.comment}”</p>}
                    <span className="quality-feedback-meta">{row.userName} · {feedbackDateLabel(row.createdAt)}</span>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <EmptyState
              icon={<Quote />}
              title="아직 피드백이 없습니다"
              description="문서 편집기와 공지 추출 결과에서 도움됨/아님 의견을 남길 수 있습니다."
            />
          )}
        </Panel>

        <Panel title="점검 기준" subtitle="정답이 결정되는 항목만 자동 판정합니다.">
          <div className="quality-rubric">
            <div><FileText aria-hidden /><div><strong>문서</strong><p>필수 항목, 예산 합계, 규정 인용, 가정통신문 3개 어조</p></div></div>
            <div><Quote aria-hidden /><div><strong>규정</strong><p>출처·조항 일치, 자료에 없으면 “찾지 못함”, 법률·징계 질문 차단</p></div></div>
            <div><CalendarCheck2 aria-hidden /><div><strong>공지</strong><p>마감일·시간·필요 서류, 날짜 후보 표시</p></div></div>
            <div><Sparkles aria-hidden /><div><strong>피드백</strong><p>교사가 남긴 도움됨/아님과 의견을 함께 확인</p></div></div>
          </div>
          <div className="quality-rubric-note">
            <AlertTriangle aria-hidden />
            <p>이 점검은 <strong>현재 로컬 엔진</strong> 기준입니다. 실제 키가 연결된 원격 AI의 품질은 별도 평가가 필요합니다.</p>
          </div>
        </Panel>
      </div>

      <Panel
        title="로컬 회귀 점검"
        subtitle="문서 4 · 규정 5 · 공지 2 fixture를 실행합니다."
        actions={
          run
            ? <span className="mono muted">마지막 실행 {run.finishedAt.slice(11, 16)}</span>
            : <Badge tone="muted">대기 중</Badge>
        }
      >
        {running && (
          <div className="quality-run-progress">
            <div>
              <Loader2 className="spin" aria-hidden />
              <strong>{progress.title || '점검 중입니다'}</strong>
              <span>{progress.completed}/{progress.total}</span>
            </div>
            <ProgressBar value={progress.completed} max={progress.total} tone="warn" />
          </div>
        )}

        {run ? (
          <>
            <div className="quality-run-summary">
              <div className="quality-run-score">{run.score}<small>점</small></div>
              <div className="quality-run-counts">
                <span><CheckCircle2 aria-hidden /> 통과 {run.passed}</span>
                <span className={run.failed ? 'text-danger' : ''}><CircleAlert aria-hidden /> 실패 {run.failed}</span>
                <span>총 {run.total}개</span>
              </div>
              <div className="quality-category-summary">
                {Object.entries(run.byCategory).map(([category, data]) => (
                  <span key={category}>{category} {data.passed}/{data.total}</span>
                ))}
              </div>
            </div>
            <div className="quality-check-list">
              {run.results.map((result) => (
                <div key={result.id} className={`quality-check ${result.pass ? 'is-pass' : 'is-fail'}`}>
                  <span className="quality-check-icon">
                    {result.pass ? <CheckCircle2 aria-hidden /> : <CircleAlert aria-hidden />}
                  </span>
                  <Badge tone="muted">{result.category}</Badge>
                  <div className="quality-check-copy">
                    <strong>{result.title}</strong>
                    <span>{result.detail}</span>
                  </div>
                  <span className="mono muted">{result.durationMs}ms</span>
                </div>
              ))}
            </div>
          </>
        ) : (
          !running && (
            <div className="quality-check-empty">
              <div className="quality-check-empty-icon"><BarChart3 aria-hidden /></div>
              <h3>고정 fixture로 로컬 엔진을 다시 확인하세요</h3>
              <p>문서 필수 항목·예산·인용, 규정 출처와 “찾지 못함”, 공지 마감 추출을 자동 판정합니다. 실행 중에는 데이터가 바뀌지 않습니다.</p>
              <Button variant="primary" onClick={runChecks} icon={<Play aria-hidden />}>회귀 점검 실행</Button>
            </div>
          )
        )}
      </Panel>

      <div className="quality-audit-strip">
        <span><BarChart3 aria-hidden /> 최근 품질 활동</span>
        {auditLogs
          .filter((log) => ['quality.feedback', 'ai.generate', 'ai.ask', 'ai.extract', 'doc.export'].includes(log.action))
          .slice(0, 5)
          .map((log) => (
            <span key={log.id} className="quality-audit-item">
              <Badge tone={(AUDIT_ACTION_META[log.action]?.tone ?? 'muted') as 'teal'}>{AUDIT_ACTION_META[log.action]?.label ?? log.action}</Badge>
              {log.actorName} · {formatShortKorean(log.createdAt.slice(0, 10))}
            </span>
          ))}
        {!auditLogs.some((log) => log.action === 'quality.feedback') && <span className="muted small">아직 품질 피드백 활동이 없습니다.</span>}
      </div>
    </div>
  );
}

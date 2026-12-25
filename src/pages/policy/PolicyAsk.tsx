import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  Copy,
  Quote,
  Scale,
  Search,
  ShieldAlert,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  UserRoundX,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CitationTargetModal } from '../../components/CitationTargetModal';
import {
  Badge,
  Button,
  ConfidenceBadge,
  EmptyState,
  LoadingBlock,
  PageHeader,
  Panel,
  SensitivityBadge,
  Textarea,
} from '../../components/ui';
import { askPolicy, POLICY_SUGGESTIONS } from '../../lib/ai/localPolicy';
import { askPolicyRemote, buildEvidence, getAiStatus, RemoteAiError, remoteFailureTitle } from '../../lib/ai/remote';
import { useAiStatus } from '../../lib/ai/useAiStatus';
import { maskText } from '../../lib/sensitivity';
import { formatShortKorean, todayISO } from '../../lib/dates';
import { truncate, wait } from '../../lib/utils';
import { useAppStore } from '../../store/useAppStore';
import type { Citation, PolicyAnswer } from '../../types';

const PERSONAL_TYPES = new Set(['이름', '주민등록번호', '휴대전화', '전화번호', '이메일', '학번']);

export default function PolicyAsk() {
  const [params, setParams] = useSearchParams();
  const initialQuestion = params.get('q') ?? '';
  const session = useAppStore((state) => state.session)!;
  const chunks = useAppStore((state) => state.chunks);
  const sources = useAppStore((state) => state.sources);
  const queries = useAppStore((state) => state.policyQueries);
  const members = useAppStore((state) => state.members);
  const addPolicyQuery = useAppStore((state) => state.addPolicyQuery);
  const recordAiCall = useAppStore((state) => state.recordAiCall);
  const giveFeedback = useAppStore((state) => state.givePolicyFeedback);
  const showToast = useAppStore((state) => state.showToast);
  const usage = useAppStore((state) => state.usage);
  const settings = useAppStore((state) => state.settings);
  const aiStatus = useAiStatus();

  const [question, setQuestion] = useState(initialQuestion);
  const [result, setResult] = useState<PolicyAnswer | null>(null);
  const [queryId, setQueryId] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [citationTarget, setCitationTarget] = useState<Citation | null>(null);
  const autoAsked = useRef(false);
  const answerRef = useRef<HTMLDivElement>(null);

  const visibleQueries = useMemo(
    () => (session.role === 'teacher' ? queries.filter((query) => query.uid === session.uid) : queries)
      .slice()
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 5),
    [queries, session],
  );
  const storedQuery = queries.find((query) => query.id === queryId);
  const usageCount = usage.filter((item) => item.uid === session.uid && item.date === todayISO()).length;

  const ask = async (rawQuestion: string) => {
    const trimmed = rawQuestion.trim();
    if (!trimmed) return;
    const personal = maskText(trimmed, members.map((member) => member.displayName)).items.filter((item) => PERSONAL_TYPES.has(item.type));
    if (personal.length) {
      setError('질문에 이름·연락처·학번 같은 개인정보가 포함되어 있습니다. 개인정보를 지운 뒤 다시 질문해 주세요.');
      return;
    }
    if (usageCount >= settings.dailyAiQuota) {
      setError('오늘 AI 사용량을 모두 썼습니다. 내일 다시 시도해 주세요.');
      return;
    }
    setQuestion(trimmed);
    setParams({ q: trimmed }, { replace: true });
    setLoading(true);
    setError('');
    setResult(null);
    try {
      await wait(400);
      const evidence = buildEvidence(trimmed, chunks, sources, 6);
      const status = await getAiStatus();
      const remoteAvailable =
        (settings.aiProvider ?? 'auto') !== 'local' &&
        status.configured &&
        evidence.length > 0;
      let answer: PolicyAnswer | null = null;
      let provider: 'local' | 'remote' | 'guard' = 'local';
      let model = 'local-rule-v1';
      let tokensIn = 0;
      let tokensOut = 0;
      let fallbackUsed = false;

      if (remoteAvailable) {
        try {
          const remote = await askPolicyRemote({ question: trimmed, evidence });
          answer = remote.data;
          provider = remote.provider === 'guard' ? 'guard' : 'remote';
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
            message: '로컬 규칙 엔진으로 근거를 다시 확인했습니다.',
          });
        }
      }

      if (!answer) {
        answer = askPolicy(trimmed, chunks, sources);
        provider = 'local';
        tokensIn = Math.max(600, Math.round((trimmed.length + 900) / 2.1));
        tokensOut = Math.max(180, Math.round(answer.answer.length / 2.1));
      }

      const newId = addPolicyQuery({
        question: trimmed,
        answer: answer.answer,
        citations: answer.citations,
        conditions: answer.conditions,
        exceptions: answer.exceptions,
        confidence: answer.confidence,
        needsHumanCheck: answer.needsHumanCheck,
        provider,
        model,
      });
      recordAiCall({
        action: 'ai.ask',
        operation: 'policyAsk',
        targetType: 'policy',
        targetId: newId,
        targetTitle: '규정 질문',
        tokensIn,
        tokensOut,
        costUsd: 0.002,
        model,
        detail: `출처 ${answer.citations.length}건 · 신뢰도 ${answer.confidence}${fallbackUsed ? ' · 원격 실패 후 로컬 폴백' : ''}`,
      });
      setQueryId(newId);
      setResult(answer);
      setTimeout(() => answerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
    } catch (err) {
      setError(
        err instanceof RemoteAiError && err.code === 'AI_SENSITIVITY_BLOCKED'
          ? '개인정보가 포함된 질문은 AI에 보낼 수 없습니다.'
          : '답변을 만들지 못했습니다. 잠시 후 다시 시도해 주세요.',
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialQuestion && !autoAsked.current) {
      autoAsked.current = true;
      void ask(initialQuestion);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const copyAnswer = async () => {
    if (!result) return;
    const text = [
      result.answer,
      ...result.citations.map((citation) => `- ${citation.title}${citation.clause ? ` ${citation.clause}` : ''}${citation.page ? ` (p.${citation.page})` : ''}: "${citation.quote}"`),
    ].join('\n\n');
    try {
      await navigator.clipboard.writeText(text);
      showToast({ tone: 'success', title: '답변을 복사했습니다', message: '출처 인용문도 함께 복사됩니다.' });
    } catch {
      showToast({ tone: 'warn', title: '복사하지 못했습니다', message: '브라우저 권한을 확인해 주세요.' });
    }
  };

  const reset = () => {
    setResult(null);
    setQuestion('');
    setQueryId('');
    setError('');
    setParams({}, { replace: true });
  };

  return (
    <div className="policy-ask-page">
      <PageHeader
        eyebrow="규정 레이더 · 질문"
        title="근거가 있는 답만 남깁니다"
        description="등록된 규정·지침 조항을 검색해 답을 만들고, 모든 답변에 출처·조항·페이지·원문을 붙입니다."
        actions={<Link to="/policy" className="btn btn-ghost"><ArrowLeft aria-hidden /> 규정 레이더</Link>}
      />

      <div className="ask-box">
        <div className="ask-box-head">
          <span className="ask-icon"><Scale aria-hidden /></span>
          <div>
            <h2>무엇이 궁금하신가요?</h2>
            <p>대상·상황·기한을 함께 적으면 더 정확한 조항을 찾습니다.</p>
          </div>
          <Badge tone={aiStatus.configured && (settings.aiProvider ?? 'auto') !== 'local' ? 'navy' : 'teal'}>
            {aiStatus.configured && (settings.aiProvider ?? 'auto') !== 'local' ? 'AI + 조항 검색' : '로컬 규칙 검색'}
          </Badge>
        </div>
        <Textarea
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
          rows={3}
          placeholder="예: 현장체험학습 학부모 동의서는 언제까지 받아야 하나요?"
          aria-label="규정 질문"
          onKeyDown={(event) => {
            if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') void ask(question);
          }}
        />
        <div className="ask-box-foot">
          <span className="muted small"><ShieldAlert aria-hidden /> 질문에 학생 이름·연락처를 넣지 마세요.</span>
          <Button variant="primary" className="btn-pulse" onClick={() => ask(question)} loading={loading} disabled={!question.trim()}>
            <Search aria-hidden /> 규정에 묻기
          </Button>
        </div>
        <div className="ask-suggestions">
          {POLICY_SUGGESTIONS.slice(0, 4).map((suggestion) => (
            <button key={suggestion} type="button" onClick={() => void ask(suggestion)}>{suggestion}</button>
          ))}
        </div>
      </div>

      {error && (
        <div className="form-error" role="alert">
          <AlertTriangle aria-hidden />
          <p>{error}</p>
        </div>
      )}

      {loading && (
        <div className="answer-loading">
          <LoadingBlock label="규정 조항을 찾고 답변을 정리하고 있습니다" hint="관련 조항을 검색하고, 출처와 적용 조건을 확인하는 중입니다." />
          <div className="answer-skeleton">
            <span /><span /><span /><span />
          </div>
        </div>
      )}

      {!loading && !result && (
        <div className="ask-empty-grid">
          <Panel title="답변은 이렇게 만들어집니다">
            <ol className="answer-steps">
              <li><span>1</span><div><strong>조항 검색</strong><p>질문의 핵심어와 조항 제목을 비교해 관련 조항을 찾습니다.</p></div></li>
              <li><span>2</span><div><strong>답변 구성</strong><p>찾은 조항의 내용만으로 답을 만들고, 조건과 예외를 붙입니다.</p></div></li>
              <li><span>3</span><div><strong>출처 확인</strong><p>문서명·조항·페이지·원문 인용을 함께 보여줍니다.</p></div></li>
              <li><span>4</span><div><strong>문서에 인용</strong><p>초안의 인용 패널로 보내 근거를 남깁니다.</p></div></li>
            </ol>
            <div className="no-answer-rule">
              <UserRoundX aria-hidden />
              <p><strong>자료에 없으면 답하지 않습니다.</strong> 법률 해석, 인사·징계 판단, 예산 집행의 최종 결정은 담당 부서로 안내합니다.</p>
            </div>
          </Panel>

          <Panel title="최근 질문" subtitle="이전 답변을 다시 열 수 있습니다.">
            {visibleQueries.length ? (
              <div className="recent-question-list">
                {visibleQueries.map((query) => (
                  <button key={query.id} type="button" onClick={() => void ask(query.question)} className="recent-question">
                    <Scale aria-hidden />
                    <div>
                      <strong>{truncate(query.question, 60)}</strong>
                      <span>{formatShortKorean(query.createdAt.slice(0, 10))} · 출처 {query.citations.length}개</span>
                    </div>
                    <ConfidenceBadge confidence={query.confidence} />
                  </button>
                ))}
              </div>
            ) : (
              <EmptyState icon={<Search />} title="질문 기록이 없습니다" description="자주 쓰는 질문을 골라 시작해 보세요." />
            )}
          </Panel>
        </div>
      )}

      {!loading && result && (
        <div className="answer-grid" ref={answerRef}>
          <div className="answer-main">
            <Panel className={`answer-panel answer-${result.confidence}`}>
              <div className="answer-head">
                <div>
                  <div className="eyebrow">질문</div>
                  <h2>{question}</h2>
                </div>
                <ConfidenceBadge confidence={result.confidence} />
              </div>

              {result.confidence === 'none' && !result.citations.length ? (
                <div className="no-answer">
                  <UserRoundX aria-hidden />
                  <div>
                    <h3>자료에서 근거를 찾지 못했습니다</h3>
                    <p>{result.answer}</p>
                    <div className="no-answer-actions">
                      <Link to="/policy/sources" className="btn btn-secondary btn-sm">규정 문서함 보기</Link>
                      <button type="button" className="btn btn-ghost btn-sm" onClick={reset}>질문 바꾸기</button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="answer-body">
                  <div className="answer-text">
                    <Quote aria-hidden />
                    <p>{result.answer}</p>
                  </div>

                  {(result.conditions.length > 0 || result.exceptions.length > 0) && (
                    <div className="answer-conditions">
                      {result.conditions.length > 0 && (
                        <div>
                          <h3>적용 조건</h3>
                          <ul>{result.conditions.map((condition) => <li key={condition}><CheckCircle2 aria-hidden /> {condition}</li>)}</ul>
                        </div>
                      )}
                      {result.exceptions.length > 0 && (
                        <div>
                          <h3>예외</h3>
                          <ul>{result.exceptions.map((exception) => <li key={exception}><AlertTriangle aria-hidden /> {exception}</li>)}</ul>
                        </div>
                      )}
                    </div>
                  )}

                  {result.needsHumanCheck && (
                    <div className="human-check-note">
                      <AlertTriangle aria-hidden />
                      <p><strong>담당자 확인이 필요합니다.</strong> 답변의 적용 조건과 최신 시행일을 확인한 뒤 사용하세요.</p>
                    </div>
                  )}
                </div>
              )}

              <div className="answer-actions">
                <Button variant="secondary" size="sm" onClick={copyAnswer} icon={<Copy aria-hidden />}>답변 복사</Button>
                {storedQuery && (
                  <>
                    <button type="button" className={storedQuery.feedback === 'helpful' ? 'feedback-btn is-active' : 'feedback-btn'} onClick={() => giveFeedback(storedQuery.id, 'helpful')}>
                      <ThumbsUp aria-hidden /> 도움됨
                    </button>
                    <button type="button" className={storedQuery.feedback === 'not_helpful' ? 'feedback-btn is-active' : 'feedback-btn'} onClick={() => giveFeedback(storedQuery.id, 'not_helpful')}>
                      <ThumbsDown aria-hidden /> 아님
                    </button>
                  </>
                )}
                <button type="button" className="text-link answer-reset" onClick={reset}>새 질문</button>
              </div>
            </Panel>

            {result.citations.length > 0 && (
              <Panel title={`출처 ${result.citations.length}건`} subtitle="답변에 사용한 원문입니다. 인용 버튼으로 초안에 넣을 수 있습니다.">
                <div className="citation-list">
                  {result.citations.map((citation, index) => (
                    <article key={`${citation.sourceId}-${citation.clause}-${index}`} className="citation-card">
                      <div className="citation-card-head">
                        <span className="citation-number">{index + 1}</span>
                        <div>
                          <Link to={`/policy/sources/${citation.sourceId}`} className="citation-title">
                            {citation.title}
                          </Link>
                          <span className="citation-meta">
                            {citation.clause ?? '조항 미표기'}
                            {citation.page ? ` · p.${citation.page}` : ''}
                          </span>
                        </div>
                        <Button
                          variant="secondary"
                          size="sm"
                          pulse={index === 0}
                          onClick={() => setCitationTarget(citation)}
                        >
                          <Quote aria-hidden /> 문서에 인용
                        </Button>
                      </div>
                      <blockquote>{citation.quote}</blockquote>
                      <Link to={`/policy/sources/${citation.sourceId}`} className="text-link citation-source-link">
                        원문 보기 <ChevronRight aria-hidden />
                      </Link>
                    </article>
                  ))}
                </div>
              </Panel>
            )}
          </div>

          <aside className="answer-side">
            <Panel title="이 답변의 상태">
              <div className="answer-meta">
                <div><span>신뢰도</span><ConfidenceBadge confidence={result.confidence} /></div>
                <div><span>출처</span><strong>{result.citations.length}건</strong></div>
                <div><span>담당자 확인</span><strong>{result.needsHumanCheck ? '필요' : '불필요'}</strong></div>
                <div><span>검색 방식</span><strong>BM25식 조항 검색</strong></div>
              </div>
              <div className="answer-model-note">
                <Sparkles aria-hidden />
                <p>
                  {storedQuery?.provider === 'remote'
                    ? `원격 AI(${storedQuery.model ?? 'OpenCode'})가 등록된 조항만으로 답했고, 가짜 인용은 서버에서 제거했습니다.`
                    : storedQuery?.provider === 'guard'
                      ? '서버 안전 가드가 질문 유형을 확인해 답변을 제한했습니다.'
                      : '로컬 규칙 엔진이 등록된 조항만으로 답했습니다. 생성형 AI 연결 시에도 같은 출처 계약을 사용합니다.'}
                </p>
              </div>
            </Panel>

            <Panel title="관련 자료" subtitle="답변에 사용된 규정 문서입니다.">
              <div className="used-source-list">
                {[...new Set(result.citations.map((citation) => citation.sourceId))].map((sourceId) => {
                  const source = sources.find((item) => item.id === sourceId);
                  if (!source) return null;
                  return (
                    <Link key={sourceId} to={`/policy/sources/${sourceId}`} className="used-source">
                      <BookOpen aria-hidden />
                      <div>
                        <strong>{source.title}</strong>
                        <span>{source.publisher}{source.effectiveDate ? ` · 시행 ${source.effectiveDate}` : ''}</span>
                      </div>
                      <SensitivityBadge level={source.sensitivity} compact />
                    </Link>
                  );
                })}
              </div>
            </Panel>

            <div className="ask-side-note">
              <Quote aria-hidden />
              <p>출처가 없거나 오래된 자료만 있으면 “담당자 확인”으로 안내합니다. 규정 레이더는 결재를 대신하지 않습니다.</p>
            </div>
          </aside>
        </div>
      )}

      <CitationTargetModal open={Boolean(citationTarget)} onClose={() => setCitationTarget(null)} citation={citationTarget} />
    </div>
  );
}

import {
  ArrowRight,
  BookMarked,
  CheckCircle2,
  ChevronRight,
  FileSearch,
  Quote,
  Scale,
  Search,
  ShieldCheck,
  ThumbsDown,
  ThumbsUp,
} from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Badge,
  Button,
  ConfidenceBadge,
  EmptyState,
  PageHeader,
  Panel,
  SensitivityBadge,
  Textarea,
} from '../../components/ui';
import { CONFIDENCE_META, SOURCE_TYPE_META } from '../../lib/constants';
import { formatShortKorean } from '../../lib/dates';
import { truncate } from '../../lib/utils';
import { POLICY_SUGGESTIONS } from '../../lib/ai/localPolicy';
import { useAppStore } from '../../store/useAppStore';

export default function PolicyHome() {
  const navigate = useNavigate();
  const session = useAppStore((state) => state.session)!;
  const sources = useAppStore((state) => state.sources);
  const chunks = useAppStore((state) => state.chunks);
  const queries = useAppStore((state) => state.policyQueries);
  const giveFeedback = useAppStore((state) => state.givePolicyFeedback);
  const [question, setQuestion] = useState('');

  const visibleQueries = (session.role === 'teacher' ? queries.filter((query) => query.uid === session.uid) : queries)
    .slice()
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const citedAnswers = visibleQueries.filter((query) => query.citations.length > 0).length;
  const highConfidence = visibleQueries.filter((query) => query.confidence === 'high').length;

  const submit = () => {
    if (!question.trim()) return;
    navigate(`/policy/ask?q=${encodeURIComponent(question.trim())}`);
  };

  return (
    <div className="policy-home">
      <PageHeader
        eyebrow="규정 레이더 · 확인하는 일"
        title="규정을 찾고, 근거를 확인하고, 문서에 인용"
        description="학교 규정과 교육청 지침에서 관련 조항을 찾아 출처·페이지·원문과 함께 답합니다. 자료에 없으면 답하지 않습니다."
        actions={
          <Link to="/policy/sources" className="btn btn-secondary">
            <BookMarked aria-hidden /> 규정 문서함
          </Link>
        }
      />

      <section className="policy-ask-hero">
        <div className="policy-ask-copy">
          <div className="eyebrow eyebrow-on-dark">규정에 묻기</div>
          <h2>궁금한 규정을<br />문장으로 물어보세요.</h2>
          <p>답변마다 조항과 원문 인용을 붙입니다. 담당자 확인이 필요하면 그 사실을 함께 표시합니다.</p>
          <div className="policy-ask-trust">
            <span><ShieldCheck aria-hidden /> 자료에 없으면 “찾지 못함”</span>
            <span><Quote aria-hidden /> 모든 답변에 출처</span>
          </div>
        </div>
        <div className="policy-ask-form">
          <label htmlFor="policy-question">질문</label>
          <Textarea
            id="policy-question"
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
            rows={4}
            placeholder="예: 현장체험학습 학부모 동의서는 언제까지 받아야 하나요?"
          />
          <div className="policy-ask-actions">
            <span className="muted small">개인정보가 담긴 질문은 입력하지 마세요.</span>
            <Button variant="primary" className="btn-pulse" onClick={submit} disabled={!question.trim()}>
              <Scale aria-hidden /> 규정에 묻기
            </Button>
          </div>
          <div className="policy-suggestions">
            {POLICY_SUGGESTIONS.slice(0, 3).map((suggestion) => (
              <button key={suggestion} type="button" onClick={() => setQuestion(suggestion)}>
                {suggestion}
              </button>
            ))}
          </div>
        </div>
      </section>

      <div className="stat-strip policy-stats">
        <div className="stat-item"><span>등록 자료</span><strong>{sources.length}</strong><small>규정·지침·매뉴얼</small></div>
        <div className="stat-item"><span>검색 조항</span><strong>{chunks.length}</strong><small>조항 단위 색인</small></div>
        <div className="stat-item"><span>최근 질문</span><strong>{visibleQueries.length}</strong><small>출처 포함 {citedAnswers}건</small></div>
        <div className="stat-item"><span>신뢰도 높음</span><strong>{highConfidence}</strong><small>교사 확인 권장 {visibleQueries.length - highConfidence}건</small></div>
      </div>

      <div className="policy-home-grid">
        <div className="policy-home-main">
          <Panel
            title="최근 질문"
            subtitle="답변과 출처를 다시 확인할 수 있습니다."
            actions={<Link to="/policy/ask" className="text-link">새 질문 <ArrowRight aria-hidden /></Link>}
          >
            {visibleQueries.length ? (
              <div className="policy-query-list">
                {visibleQueries.slice(0, 4).map((query) => (
                  <article key={query.id} className="policy-query-card">
                    <div className="policy-query-head">
                      <Scale aria-hidden />
                      <div>
                        <h3>{query.question}</h3>
                        <span className="muted small">{formatShortKorean(query.createdAt.slice(0, 10))} · 출처 {query.citations.length}개</span>
                      </div>
                      <ConfidenceBadge confidence={query.confidence} />
                    </div>
                    <p>{truncate(query.answer, 190)}</p>
                    {query.citations[0] && (
                      <div className="policy-query-citation">
                        <Quote aria-hidden />
                        <span>{query.citations[0].title} {query.citations[0].clause ?? ''}</span>
                      </div>
                    )}
                    <div className="policy-query-foot">
                      <button
                        type="button"
                        className={query.feedback === 'helpful' ? 'feedback-btn is-active' : 'feedback-btn'}
                        onClick={() => giveFeedback(query.id, 'helpful')}
                      >
                        <ThumbsUp aria-hidden /> 도움됨
                      </button>
                      <button
                        type="button"
                        className={query.feedback === 'not_helpful' ? 'feedback-btn is-active' : 'feedback-btn'}
                        onClick={() => giveFeedback(query.id, 'not_helpful')}
                      >
                        <ThumbsDown aria-hidden /> 아님
                      </button>
                      <Link to={`/policy/ask?q=${encodeURIComponent(query.question)}`} className="text-link">
                        다시 묻기 <ChevronRight aria-hidden />
                      </Link>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <EmptyState
                icon={<Search />}
                title="아직 규정에 질문하지 않았습니다"
                description="동의서 기한, 안전 요원 수, 공문서 서식처럼 자주 찾는 내용부터 물어보세요."
                action={<Link to="/policy/ask" className="btn btn-primary btn-sm">규정에 묻기</Link>}
              />
            )}
          </Panel>

          <Panel title="규정 문서함" subtitle="같은 학교 멤버만 열람할 수 있는 자료입니다." actions={<Link to="/policy/sources" className="text-link">전체 보기 <ArrowRight aria-hidden /></Link>}>
            <div className="source-preview-list">
              {sources.slice(0, 4).map((source) => (
                <Link key={source.id} to={`/policy/sources/${source.id}`} className="source-preview">
                  <span className={`source-icon source-${source.type}`}><FileSearch aria-hidden /></span>
                  <span className="source-preview-copy">
                    <strong>{source.title}</strong>
                    <span>{source.publisher} · {SOURCE_TYPE_META[source.type].label} · 조항 {source.chunkCount}개</span>
                  </span>
                  <Badge tone="muted">{source.effectiveDate?.slice(0, 4) ?? '연도 미상'}</Badge>
                  <ChevronRight aria-hidden />
                </Link>
              ))}
            </div>
          </Panel>
        </div>

        <aside className="policy-home-side">
          <Panel title="신뢰도 기준" subtitle="표시를 보고 담당자 확인 여부를 판단하세요.">
            <div className="confidence-guide">
              {Object.entries(CONFIDENCE_META).map(([key, meta]) => (
                <div key={key} className={`confidence-item confidence-${key}`}>
                  <span className="confidence-dot" aria-hidden />
                  <div>
                    <strong>{meta.label}</strong>
                    <p>
                      {key === 'high' && '조항이 직접 일치하고 최신 버전입니다.'}
                      {key === 'medium' && '관련 조항이 2개 이상이거나 일부 해석이 필요합니다.'}
                      {key === 'low' && '간접 근거만 있어 담당자 확인이 필요합니다.'}
                      {key === 'none' && '자료에서 근거를 찾지 못했습니다.'}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </Panel>

          <Panel title="자주 찾는 질문">
            <div className="suggestion-list">
              {POLICY_SUGGESTIONS.map((suggestion) => (
                <Link key={suggestion} to={`/policy/ask?q=${encodeURIComponent(suggestion)}`} className="suggestion-link">
                  <span>{suggestion}</span>
                  <ArrowRight aria-hidden />
                </Link>
              ))}
            </div>
          </Panel>

          <div className="policy-principle">
            <Quote aria-hidden />
            <blockquote>자료에 없으면<br />답하지 않습니다.</blockquote>
            <p>일반 상식이나 추측으로 규정을 단정하지 않습니다. 법률 해석·인사·징계 판단은 담당 부서로 안내합니다.</p>
          </div>

          <Panel title="문서함 상태">
            <div className="source-status">
              <div><span>규정</span><strong>{sources.filter((source) => source.type === 'regulation').length}</strong></div>
              <div><span>지침</span><strong>{sources.filter((source) => source.type === 'guideline').length}</strong></div>
              <div><span>매뉴얼</span><strong>{sources.filter((source) => source.type === 'manual').length}</strong></div>
              <div><span>교육과정</span><strong>{sources.filter((source) => source.type === 'curriculum').length}</strong></div>
            </div>
            <Link to="/policy/sources" className="btn btn-secondary full-width btn-sm">
              <BookMarked aria-hidden /> 자료 관리
            </Link>
          </Panel>
        </aside>
      </div>
    </div>
  );
}

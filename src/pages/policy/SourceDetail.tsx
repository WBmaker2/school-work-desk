import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  CalendarClock,
  ChevronRight,
  Copy,
  FileSearch,
  Quote,
  Scale,
  Search,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { CitationTargetModal } from '../../components/CitationTargetModal';
import {
  Badge,
  Button,
  EmptyState,
  Input,
  Modal,
  PageHeader,
  Panel,
  SensitivityBadge,
} from '../../components/ui';
import { SOURCE_TYPE_META } from '../../lib/constants';
import { formatShortKorean, todayISO } from '../../lib/dates';
import { truncate } from '../../lib/utils';
import { useAppStore } from '../../store/useAppStore';
import type { Citation } from '../../types';

export default function SourceDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const session = useAppStore((state) => state.session)!;
  const source = useAppStore((state) => state.sources.find((item) => item.id === id));
  const allChunks = useAppStore((state) => state.chunks);
  const chunks = useMemo(() => allChunks.filter((chunk) => chunk.sourceId === id), [allChunks, id]);
  const queries = useAppStore((state) => state.policyQueries);
  const deleteSource = useAppStore((state) => state.deleteSource);
  const showToast = useAppStore((state) => state.showToast);
  const [search, setSearch] = useState('');
  const [citation, setCitation] = useState<Citation | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const filteredChunks = useMemo(() => {
    const query = search.trim().toLowerCase();
    return chunks.filter((chunk) => !query || `${chunk.heading} ${chunk.clause ?? ''} ${chunk.text}`.toLowerCase().includes(query));
  }, [chunks, search]);

  const relatedQueries = queries.filter((query) => query.citations.some((item) => item.sourceId === id)).slice(0, 4);
  const expired = source?.expiresDate ? source.expiresDate < todayISO() : false;

  if (!source) {
    return (
      <div className="not-found-inline">
        <EmptyState
          icon={<FileSearch />}
          title="자료를 찾을 수 없습니다"
          description="삭제되었거나 다른 학교의 자료입니다."
          action={<Link to="/policy/sources" className="btn btn-primary">규정 문서함으로</Link>}
        />
      </div>
    );
  }

  const makeCitation = (chunk: (typeof chunks)[number]): Citation => ({
    sourceId: source.id,
    title: source.title,
    clause: chunk.clause,
    page: chunk.page,
    quote: truncate(chunk.text, 190),
  });

  const copyChunk = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      showToast({ tone: 'success', title: '조항 원문을 복사했습니다' });
    } catch {
      showToast({ tone: 'warn', title: '복사하지 못했습니다' });
    }
  };

  return (
    <div className="source-detail-page">
      <div className="wizard-back">
        <Link to="/policy/sources" className="back-link"><ArrowLeft aria-hidden /> 규정 문서함</Link>
      </div>
      <PageHeader
        eyebrow={`규정 레이더 · ${SOURCE_TYPE_META[source.type].label}`}
        title={source.title}
        description={source.summary ?? `${source.publisher}에서 발행한 ${SOURCE_TYPE_META[source.type].label}입니다.`}
        actions={
          <>
            <Link to={`/policy/ask?q=${encodeURIComponent(`${source.title} 관련 기준은 무엇인가요?`)}`} className="btn btn-primary btn-pulse">
              <Scale aria-hidden /> 이 자료로 질문
            </Link>
            {session.role === 'admin' && (
              <Button variant="danger" size="md" onClick={() => setDeleteOpen(true)} icon={<Trash2 aria-hidden />}>자료 삭제</Button>
            )}
          </>
        }
      />

      <div className="source-detail-layout">
        <div className="source-detail-main">
          <Panel title="자료 정보">
            <dl className="source-info-grid">
              <div><dt>발행처</dt><dd>{source.publisher}</dd></div>
              <div><dt>문서번호</dt><dd className="mono">{source.documentNumber ?? '-'}</dd></div>
              <div><dt>시행일</dt><dd className="mono">{source.effectiveDate ?? '-'}</dd></div>
              <div><dt>폐기일</dt><dd className="mono">{source.expiresDate ?? '-'}</dd></div>
              <div><dt>담당 부서</dt><dd>{source.department ?? '-'}</dd></div>
              <div><dt>페이지</dt><dd>{source.pageCount ? `${source.pageCount}p` : '-'}</dd></div>
              <div><dt>검색 조항</dt><dd>{source.chunkCount}개</dd></div>
              <div><dt>최근 갱신</dt><dd>{formatShortKorean(source.updatedAt.slice(0, 10))}</dd></div>
            </dl>
            {(expired || !source.effectiveDate) && (
              <div className="source-date-warning">
                <AlertTriangle aria-hidden />
                <p>
                  {expired
                    ? '폐기일이 지난 자료입니다. 최신 지침을 확인한 뒤 인용하세요.'
                    : '시행일이 등록되어 있지 않습니다. 답변의 적용 시점을 담당자에게 확인하세요.'}
                </p>
              </div>
            )}
          </Panel>

          <Panel
            title={`조항 ${chunks.length}개`}
            subtitle="원문을 그대로 보여줍니다. 초안에 인용하거나 조항을 복사할 수 있습니다."
            actions={
              <div className="list-search source-detail-search">
                <Search aria-hidden />
                <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="조항 검색" aria-label="조항 검색" />
              </div>
            }
          >
            {filteredChunks.length ? (
              <div className="chunk-list">
                {filteredChunks.map((chunk, index) => (
                  <article key={chunk.id} className="chunk-card" id={chunk.id}>
                    <div className="chunk-head">
                      <span className="chunk-number">{index + 1}</span>
                      <div>
                        <h3>{chunk.heading}</h3>
                        <span className="chunk-meta">
                          {chunk.clause && <Badge tone="teal">{chunk.clause}</Badge>}
                          {chunk.page && <span className="mono">p.{chunk.page}</span>}
                        </span>
                      </div>
                      <div className="chunk-actions">
                        <button type="button" className="icon-btn" aria-label="조항 복사" title="조항 복사" onClick={() => copyChunk(chunk.text)}>
                          <Copy />
                        </button>
                        <Button variant="secondary" size="sm" onClick={() => setCitation(makeCitation(chunk))}>
                          <Quote aria-hidden /> 초안에 인용
                        </Button>
                      </div>
                    </div>
                    <p className="chunk-text">{chunk.text}</p>
                    {(chunk.conditions?.length || chunk.exceptions?.length) && (
                      <div className="chunk-notes">
                        {chunk.conditions?.length ? (
                          <div><strong>적용 조건</strong><ul>{chunk.conditions.map((condition) => <li key={condition}>{condition}</li>)}</ul></div>
                        ) : null}
                        {chunk.exceptions?.length ? (
                          <div><strong>예외</strong><ul>{chunk.exceptions.map((exception) => <li key={exception}>{exception}</li>)}</ul></div>
                        ) : null}
                      </div>
                    )}
                    <div className="chunk-foot">
                      <span className="muted small"><BookOpen aria-hidden /> {source.title}</span>
                      <Link
                        to={`/policy/ask?q=${encodeURIComponent(`${source.title} ${chunk.clause ?? chunk.heading}의 기준은 무엇인가요?`)}`}
                        className="text-link"
                      >
                        이 조항으로 질문 <ChevronRight aria-hidden />
                      </Link>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <EmptyState icon={<Search />} title="검색된 조항이 없습니다" description="다른 검색어로 찾아보세요." />
            )}
          </Panel>
        </div>

        <aside className="source-detail-side">
          <Panel title="이 자료의 상태">
            <div className="source-status-list">
              <div><span>유형</span><Badge tone="teal">{SOURCE_TYPE_META[source.type].label}</Badge></div>
              <div><span>민감도</span><SensitivityBadge level={source.sensitivity} compact /></div>
              <div><span>시행 상태</span><Badge tone={expired ? 'danger' : 'success'}>{expired ? '폐기' : '시행 중'}</Badge></div>
              <div><span>검색 조항</span><strong>{source.chunkCount}개</strong></div>
            </div>
            <div className="source-side-note">
              <ShieldCheck aria-hidden />
              <p>같은 학교 멤버만 이 자료를 읽을 수 있습니다. 원문은 Storage, 검색 조항은 Firestore에 두는 구조입니다.</p>
            </div>
          </Panel>

          <Panel title="이 자료를 인용한 질문" subtitle="답변의 근거로 사용된 기록입니다.">
            {relatedQueries.length ? (
              <div className="related-queries">
                {relatedQueries.map((query) => (
                  <Link key={query.id} to={`/policy/ask?q=${encodeURIComponent(query.question)}`} className="related-query">
                    <Scale aria-hidden />
                    <div>
                      <strong>{truncate(query.question, 55)}</strong>
                      <span>{formatShortKorean(query.createdAt.slice(0, 10))} · 출처 {query.citations.length}</span>
                    </div>
                    <ChevronRight aria-hidden />
                  </Link>
                ))}
              </div>
            ) : (
              <p className="muted small">아직 이 자료를 인용한 질문이 없습니다.</p>
            )}
          </Panel>

          <div className="side-note">
            <CalendarClock aria-hidden />
            <div>
              <strong>시행일을 꼭 확인하세요</strong>
              <p>오래된 지침이 최신 지침과 함께 검색될 수 있습니다. 답변의 시행일과 적용 조건을 확인하세요.</p>
            </div>
          </div>
        </aside>
      </div>

      <CitationTargetModal open={Boolean(citation)} onClose={() => setCitation(null)} citation={citation} />

      <Modal
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        title="자료를 삭제할까요?"
        description="이 자료의 검색 조항도 함께 삭제됩니다. 이미 만든 답변과 문서 인용은 남습니다."
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setDeleteOpen(false)}>취소</Button>
            <Button variant="danger" onClick={() => { deleteSource(source.id); navigate('/policy/sources'); }}>삭제</Button>
          </>
        }
      >
        <p><strong>{source.title}</strong></p>
      </Modal>
    </div>
  );
}

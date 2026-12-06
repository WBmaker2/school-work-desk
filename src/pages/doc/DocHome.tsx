import {
  ArrowRight,
  CheckCircle2,
  ChevronRight,
  FileDown,
  FileText,
  Filter,
  FolderOpen,
  Plus,
  Search,
  Sparkles,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Badge,
  EmptyState,
  Input,
  PageHeader,
  Panel,
  ProgressBar,
  Select,
  SensitivityBadge,
} from '../../components/ui';
import { DOC_STATUS_META, DOC_TYPE_META } from '../../lib/constants';
import { formatShortKorean, todayISO } from '../../lib/dates';
import { useAppStore } from '../../store/useAppStore';
import type { DocType, DraftStatus } from '../../types';

function updatedLabel(iso: string): string {
  const date = iso.slice(0, 10);
  if (date === todayISO()) return '오늘';
  return formatShortKorean(date);
}

export default function DocHome() {
  const session = useAppStore((state) => state.session)!;
  const drafts = useAppStore((state) => state.drafts);
  const templates = useAppStore((state) => state.templates);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<DocType | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<DraftStatus | 'all'>('all');
  const [sort, setSort] = useState<'updated' | 'title' | 'created'>('updated');

  const canSeeAll = session.role !== 'teacher';
  const visible = canSeeAll ? drafts : drafts.filter((draft) => draft.authorUid === session.uid);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return visible
      .filter((draft) => typeFilter === 'all' || draft.type === typeFilter)
      .filter((draft) => statusFilter === 'all' || draft.status === statusFilter)
      .filter((draft) => !query || `${draft.title} ${draft.topic} ${draft.memo ?? ''}`.toLowerCase().includes(query))
      .sort((a, b) => {
        if (sort === 'title') return a.title.localeCompare(b.title, 'ko');
        if (sort === 'created') return b.createdAt.localeCompare(a.createdAt);
        return b.updatedAt.localeCompare(a.updatedAt);
      });
  }, [visible, search, typeFilter, statusFilter, sort]);

  const stats = {
    total: visible.length,
    active: visible.filter((draft) => draft.status === 'draft' || draft.status === 'review').length,
    exported: visible.filter((draft) => draft.status === 'exported').length,
    needsCheck: visible.filter(
      (draft) => (draft.status === 'draft' || draft.status === 'review') && draft.checklist.some((item) => item.required && !item.checked),
    ).length,
  };

  const quickTemplates = templates.filter((template) =>
    ['tpl-plan-fieldtrip', 'tpl-report-result', 'tpl-letter-family'].includes(template.id),
  );

  return (
    <div className="doc-home">
      <PageHeader
        eyebrow="문서실 · 쓰는 일"
        title="문서를 쓰고, 서식을 확인하고, HWPX로"
        description="AI는 제목과 목차, 문안 초안을 만듭니다. 금액 계산과 HWPX 서식은 코드가 처리하고, 최종 확인은 선생님이 합니다."
        actions={
          <>
            <Link to="/doc/templates" className="btn btn-secondary">
              <FolderOpen aria-hidden /> 템플릿
            </Link>
            <Link to="/doc/new" className="btn btn-primary btn-pulse">
              <Plus aria-hidden /> 새 문서 만들기
            </Link>
          </>
        }
      />

      <div className="stat-strip">
        <div className="stat-item">
          <span>전체 문서</span>
          <strong>{stats.total}</strong>
          <small>내가 볼 수 있는 문서</small>
        </div>
        <div className="stat-item">
          <span>작성·검토 중</span>
          <strong>{stats.active}</strong>
          <small>초안과 검토 단계</small>
        </div>
        <div className="stat-item">
          <span>확인 필요</span>
          <strong className={stats.needsCheck ? 'text-warn' : ''}>{stats.needsCheck}</strong>
          <small>필수 체크 미완료</small>
        </div>
        <div className="stat-item">
          <span>내보낸 문서</span>
          <strong>{stats.exported}</strong>
          <small>HWPX 버전 포함</small>
        </div>
      </div>

      <div className="doc-home-grid">
        <Panel className="doc-list-panel" bodyClassName="doc-list-body">
          <div className="list-toolbar">
            <div className="list-search">
              <Search aria-hidden />
              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="제목, 주제, 메모로 검색"
                aria-label="문서 검색"
              />
            </div>
            <div className="list-filters">
              <Select value={typeFilter} onChange={(event) => setTypeFilter(event.target.value as DocType | 'all')} aria-label="문서 유형 필터">
                <option value="all">모든 유형</option>
                {Object.entries(DOC_TYPE_META).map(([key, meta]) => (
                  <option key={key} value={key}>{meta.label}</option>
                ))}
              </Select>
              <Select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as DraftStatus | 'all')} aria-label="문서 상태 필터">
                <option value="all">모든 상태</option>
                {Object.entries(DOC_STATUS_META).map(([key, meta]) => (
                  <option key={key} value={key}>{meta.label}</option>
                ))}
              </Select>
              <Select value={sort} onChange={(event) => setSort(event.target.value as typeof sort)} aria-label="정렬">
                <option value="updated">최근 수정순</option>
                <option value="created">최근 생성순</option>
                <option value="title">제목순</option>
              </Select>
            </div>
          </div>

          <div className="doc-list">
            {filtered.map((draft) => {
              const required = draft.checklist.filter((item) => item.required);
              const checked = required.filter((item) => item.checked).length;
              return (
                <Link key={draft.id} to={`/doc/${draft.id}`} className="doc-row">
                  <span className={`doc-row-icon doc-row-icon-${DOC_TYPE_META[draft.type].accent}`}>
                    <FileText aria-hidden />
                  </span>
                  <span className="doc-row-main">
                    <span className="doc-row-title">
                      {draft.title}
                      {draft.aiGenerated && <Badge tone="teal" className="ai-tag"><Sparkles aria-hidden /> AI 초안</Badge>}
                    </span>
                    <span className="doc-row-meta">
                      <Badge tone="navy">{DOC_TYPE_META[draft.type].label}</Badge>
                      <span>{formatShortKorean(draft.updatedAt.slice(0, 10))} 수정</span>
                      <span>인용 {draft.citations.length}</span>
                      <span>버전 {draft.versions.length}</span>
                    </span>
                  </span>
                  <span className="doc-row-sensitivity">
                    <SensitivityBadge level={draft.sensitivity} compact />
                  </span>
                  <span className="doc-row-status">
                    <Badge tone={DOC_STATUS_META[draft.status].tone as 'info'}>{DOC_STATUS_META[draft.status].label}</Badge>
                    <span className="doc-row-progress">
                      <ProgressBar value={checked} max={required.length || 1} tone={checked === required.length ? 'success' : 'warn'} />
                      <small>{checked}/{required.length} 확인</small>
                    </span>
                  </span>
                  <ChevronRight aria-hidden className="doc-row-chevron" />
                </Link>
              );
            })}
            {filtered.length === 0 && (
              <EmptyState
                icon={<FileText />}
                title="조건에 맞는 문서가 없습니다"
                description="검색어나 필터를 바꾸거나 새 문서를 만들어 보세요."
                action={<Link to="/doc/new" className="btn btn-primary btn-sm">새 문서 만들기</Link>}
              />
            )}
          </div>
          <div className="list-footer">
            <span><Filter aria-hidden /> {filtered.length}개 문서</span>
            <span>교사는 자기 문서만, 부장·행정은 학교 전체 문서를 봅니다.</span>
          </div>
        </Panel>

        <aside className="doc-home-side">
          <Panel title="빠른 시작" subtitle="자주 쓰는 템플릿으로 바로 시작합니다.">
            <div className="quick-template-list">
              {quickTemplates.map((template) => (
                <Link key={template.id} to={`/doc/new?template=${template.id}`} className="quick-template">
                  <span className={`quick-template-icon quick-template-${DOC_TYPE_META[template.type].accent}`}>
                    <FileText aria-hidden />
                  </span>
                  <span>
                    <strong>{template.title}</strong>
                    <small>{template.requiredSections.length}개 필수 항목 · {DOC_TYPE_META[template.type].label}</small>
                  </span>
                  <Plus aria-hidden />
                </Link>
              ))}
            </div>
            <Link to="/doc/templates" className="text-link side-link">
              전체 템플릿 보기 <ArrowRight aria-hidden />
            </Link>
          </Panel>

          <Panel title="내보낸 문서" subtitle="최근 HWPX 버전입니다.">
            <div className="version-mini-list">
              {visible
                .flatMap((draft) => draft.versions.map((version) => ({ draft, version })))
                .sort((a, b) => b.version.createdAt.localeCompare(a.version.createdAt))
                .slice(0, 4)
                .map(({ draft, version }) => (
                  <Link key={version.id} to={`/doc/${draft.id}`} className="version-mini">
                    <FileDown aria-hidden />
                    <div>
                      <strong>{draft.title}</strong>
                      <span>{version.label} · {formatShortKorean(version.createdAt.slice(0, 10))}</span>
                    </div>
                    <Badge tone={version.validation === 'pass' ? 'success' : 'warn'}>
                      <CheckCircle2 aria-hidden /> {version.validation === 'pass' ? '검증' : '경고'}
                    </Badge>
                  </Link>
                ))}
              {!visible.some((draft) => draft.versions.length) && (
                <p className="muted small">아직 내보낸 버전이 없습니다.</p>
              )}
            </div>
          </Panel>

          <div className="side-note">
            <Sparkles aria-hidden />
            <div>
              <strong>문서실의 약속</strong>
              <p>AI가 만든 금액 합계와 날짜는 그대로 확정하지 않습니다. 초안을 연 뒤 반드시 원문과 대조하세요.</p>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

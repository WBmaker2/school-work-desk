import {
  ArrowLeft,
  CheckCircle2,
  Download,
  FileDown,
  GitCompare,
  Info,
  Printer,
  Save,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Badge,
  Button,
  EmptyState,
  PageHeader,
  Panel,
  Select,
  Textarea,
} from '../../components/ui';
import { DOC_TYPE_META } from '../../lib/constants';
import { buildComparisonMarkdown, buildComparisonRows, diffLines, significantChanges } from '../../lib/diff';
import { downloadHwpx } from '../../lib/hwpx';
import { openPrintPreview } from '../../lib/print';
import { downloadBlob, safeFilename } from '../../lib/utils';
import { useAppStore } from '../../store/useAppStore';
import type { DocumentDraft } from '../../types';

export default function DocCompare() {
  const { id } = useParams();
  const draft = useAppStore((state) => state.drafts.find((item) => item.id === id));
  const drafts = useAppStore((state) => state.drafts);
  const updateDraft = useAppStore((state) => state.updateDraft);
  const addAudit = useAppStore((state) => state.addAudit);
  const showToast = useAppStore((state) => state.showToast);
  const [baselineId, setBaselineId] = useState<string>('');
  const [notes, setNotes] = useState(draft?.compareNotes ?? '');
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState('');

  const candidates = useMemo(() => {
    if (!draft) return [];
    const sameType = drafts.filter((item) => item.id !== draft.id && item.type === draft.type);
    return sameType.sort((a, b) => {
      if (a.status === 'archived' && b.status !== 'archived') return -1;
      if (b.status === 'archived' && a.status !== 'archived') return 1;
      return b.updatedAt.localeCompare(a.updatedAt);
    });
  }, [draft, drafts]);

  const baseline = candidates.find((item) => item.id === baselineId) ?? candidates[0];

  useEffect(() => {
    if (!baselineId && candidates.length) setBaselineId(candidates[0].id);
  }, [baselineId, candidates]);

  useEffect(() => {
    setNotes(draft?.compareNotes ?? '');
  }, [draft?.id]);

  const diff = useMemo(() => {
    if (!draft || !baseline) return null;
    return diffLines(baseline.contentMarkdown, draft.contentMarkdown);
  }, [draft, baseline]);

  if (!draft) {
    return (
      <div className="not-found-inline">
        <EmptyState icon={<GitCompare />} title="문서를 찾을 수 없습니다" action={<Link to="/doc" className="btn btn-primary">문서실로</Link>} />
      </div>
    );
  }

  const rows = diff ? buildComparisonRows(diff) : [];
  const changedHeadings = diff ? significantChanges(diff) : [];

  const saveNotes = () => {
    updateDraft(draft.id, { compareNotes: notes });
    showToast({ tone: 'success', title: '검토 의견을 저장했습니다' });
  };

  const comparisonMarkdown = diff && baseline ? buildComparisonMarkdown(baseline.title, draft.title, diff, notes) : '';

  const exportComparison = async () => {
    if (!diff || !baseline) return;
    setExporting(true);
    setError('');
    try {
      const filename = safeFilename(`신구대조표_${draft.title}.hwpx`);
      const result = await downloadHwpx(comparisonMarkdown, '보고서', filename);
      downloadBlob(filename, result.blob);
      addAudit({
        action: 'doc.export',
        targetType: 'draft',
        targetId: draft.id,
        targetTitle: `신구대조표 · ${draft.title}`,
        detail: `기준: ${baseline.title} · ${rows.length}개 변경`,
      });
      showToast({ tone: 'success', title: '신구대조표 HWPX를 내보냈습니다', message: filename });
    } catch (err) {
      setError(err instanceof Error ? err.message : '신구대조표를 내보내지 못했습니다.');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="doc-compare-page">
      <div className="wizard-back">
        <Link to={`/doc/${draft.id}`} className="back-link"><ArrowLeft aria-hidden /> 문서 편집기로</Link>
      </div>
      <PageHeader
        eyebrow={`문서실 · 신구대조표 · ${DOC_TYPE_META[draft.type].label}`}
        title="작년 문서와 올해 초안을 나란히"
        description="문단 단위로 달라진 내용을 표로 정리합니다. 왜 바뀌었는지 검토 의견을 붙여 HWPX로 함께 내보낼 수 있습니다."
        actions={
          <>
            <Button variant="ghost" onClick={() => openPrintPreview(`신구대조표 - ${draft.title}`, comparisonMarkdown)} icon={<Printer aria-hidden />}>인쇄</Button>
            <Button variant="primary" pulse onClick={exportComparison} loading={exporting} disabled={!diff} icon={<Download aria-hidden />}>
              대조표 HWPX 내보내기
            </Button>
          </>
        }
      />

      <div className="compare-selector">
        <div className="compare-select-block">
          <span className="compare-role">기존 문서</span>
          <Select value={baseline?.id ?? ''} onChange={(event) => setBaselineId(event.target.value)} aria-label="기존 문서 선택">
            {candidates.map((item) => (
              <option key={item.id} value={item.id}>{item.title} · {item.status === 'archived' ? '보관' : '현재'}</option>
            ))}
          </Select>
          {baseline && <small>{DOC_TYPE_META[baseline.type].label} · 최근 수정 {baseline.updatedAt.slice(0, 10)}</small>}
        </div>
        <GitCompare aria-hidden className="compare-icon" />
        <div className="compare-select-block">
          <span className="compare-role">새 문서</span>
          <div className="compare-current-title">{draft.title}</div>
          <small>{DOC_TYPE_META[draft.type].label} · 최근 수정 {draft.updatedAt.slice(0, 10)}</small>
        </div>
      </div>

      {!baseline ? (
        <EmptyState
          icon={<GitCompare />}
          title="비교할 문서가 없습니다"
          description="같은 유형의 작년 문서나 이전 초안이 있으면 자동으로 비교할 수 있습니다."
          action={<Link to="/doc" className="btn btn-secondary">문서실로 돌아가기</Link>}
        />
      ) : (
        <>
          <div className="diff-stats">
            <div><span>추가</span><strong className="text-success">+{diff?.added ?? 0}</strong></div>
            <div><span>삭제</span><strong className="text-danger">-{diff?.removed ?? 0}</strong></div>
            <div><span>변경 비율</span><strong>{diff?.changedRatio ?? 0}%</strong></div>
            <div><span>대조 항목</span><strong>{rows.length}</strong></div>
            <div className="diff-stats-note"><Info aria-hidden /> 표는 문단 단위입니다. 표 안의 셀 변경은 행 전체로 표시됩니다.</div>
          </div>

          {changedHeadings.length > 0 && (
            <div className="changed-headings">
              <span>바뀐 제목</span>
              {changedHeadings.map((heading) => <Badge key={heading} tone="info">{heading}</Badge>)}
            </div>
          )}

          <div className="compare-layout">
            <Panel title="신구대조표" subtitle={`${baseline.title} → ${draft.title}`} className="compare-table-panel">
              {rows.length ? (
                <div className="compare-table-wrap" role="region" aria-label="신구대조표 표" tabIndex={0}>
                  <table className="compare-table">
                    <thead>
                      <tr>
                        <th scope="col">구분</th>
                        <th scope="col">기존 문서</th>
                        <th scope="col">새 문서</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((row, index) => (
                        <tr key={index} className={`diff-row diff-${row.kind}`}>
                          <td>
                            <Badge tone={row.kind === 'added' ? 'success' : row.kind === 'removed' ? 'danger' : 'warn'}>
                              {row.kind === 'added' ? '추가' : row.kind === 'removed' ? '삭제' : '변경'}
                            </Badge>
                          </td>
                          <td>{row.oldText || <span className="muted">—</span>}</td>
                          <td>{row.newText || <span className="muted">—</span>}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <EmptyState icon={<CheckCircle2 />} title="달라진 문단이 없습니다" description="두 문서의 본문이 같습니다." />
              )}
            </Panel>

            <aside className="compare-side">
              <Panel title="검토 의견" subtitle="왜 바뀌었는지 적어 두면 결재와 감사에 도움이 됩니다.">
                <Textarea
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                  rows={8}
                  placeholder="예: 2026학년도 지침에 따라 학부모 동의서 제출 기한을 체험일 7일 전으로 변경함. 안전 요원 2명 배치 및 보험 증빙 추가."
                />
                <Button variant="secondary" className="full-width" onClick={saveNotes} icon={<Save aria-hidden />}>검토 의견 저장</Button>
              </Panel>

              <Panel title="근거 확인" subtitle="변경 항목과 연결된 규정입니다.">
                {draft.citations.length ? (
                  <div className="compare-citations">
                    {draft.citations.map((citation) => (
                      <Link key={`${citation.sourceId}-${citation.clause}`} to={`/policy/sources/${citation.sourceId}`} className="compare-citation">
                        <strong>{citation.title}</strong>
                        <span>{citation.clause ?? '조항 미표기'}{citation.page ? ` · p.${citation.page}` : ''}</span>
                        <p>{citation.quote}</p>
                      </Link>
                    ))}
                  </div>
                ) : (
                  <p className="muted small">인용된 근거가 없습니다. 규정 레이더에서 근거를 찾아 문서에 넣어 주세요.</p>
                )}
              </Panel>

              <div className="side-note">
                <FileDown aria-hidden />
                <div>
                  <strong>HWPX 표로 내보냅니다</strong>
                  <p>대조표는 `보고서` 프리셋으로 생성됩니다. 실제 제출 전에 표의 행·열이 깨지지 않았는지 미리보기로 확인하세요.</p>
                </div>
              </div>
              {error && <div className="form-error" role="alert"><Info aria-hidden /><p>{error}</p></div>}
            </aside>
          </div>
        </>
      )}
    </div>
  );
}

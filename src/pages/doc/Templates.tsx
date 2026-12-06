import { ArrowRight, FileCheck2, FileText, FolderOpen, Plus, WandSparkles } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { HwpxFillDialog } from '../../components/HwpxFillDialog';
import { Badge, PageHeader, SensitivityBadge } from '../../components/ui';
import { DOC_TYPE_META } from '../../lib/constants';
import { useAppStore } from '../../store/useAppStore';
import type { DocType } from '../../types';

export default function Templates() {
  const templates = useAppStore((state) => state.templates);
  const formTemplates = useAppStore((state) => state.formTemplates);
  const [params] = useSearchParams();
  const [filter, setFilter] = useState<DocType | 'all'>('all');
  const [fillOpen, setFillOpen] = useState(false);
  const [fillDraftId, setFillDraftId] = useState('');
  const filtered = useMemo(
    () => templates.filter((template) => filter === 'all' || template.type === filter),
    [templates, filter],
  );

  useEffect(() => {
    if (params.get('fill') !== '1') return;
    setFillDraftId(params.get('draft') ?? '');
    setFillOpen(true);
  }, [params]);

  return (
    <div className="templates-page">
      <PageHeader
        eyebrow="문서실 · 템플릿 라이브러리"
        title="학교 서식에 맞춰 시작하세요"
        description="템플릿은 필수 항목과 기본 민감도, HWPX 프리셋을 함께 정의합니다. 학교별 서식은 파일럿에서 추가합니다."
        actions={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setFillOpen(true)}>
              <WandSparkles aria-hidden /> HWPX 양식 채우기
            </button>
            <Link to="/doc/new" className="btn btn-primary btn-pulse">
              <Plus aria-hidden /> 새 문서 만들기
            </Link>
          </>
        }
      />

      <section className="fill-entry-panel">
        <div className="fill-entry-icon"><FileCheck2 aria-hidden /></div>
        <div className="fill-entry-copy">
          <div className="eyebrow">HWPX 서식 채우기</div>
          <h2>작년에 쓰던 학교 양식, 그대로 채우세요.</h2>
          <p>
            HWPX 양식의 라벨을 찾아 빈칸만 채웁니다. 원본 글꼴·표·여백은 유지되고, 문서 초안에서 학교명·일시·대상·예산을
            제안할 수 있습니다.
          </p>
          <div className="fill-entry-meta">
            <Badge tone="teal">원본 서식 보존</Badge>
            <Badge tone="navy">kordoc fill</Badge>
            <Badge tone="muted">저장된 양식 {formTemplates.length}개</Badge>
          </div>
        </div>
        <div className="fill-entry-actions">
          <button type="button" className="btn btn-primary" onClick={() => setFillOpen(true)}>
            <WandSparkles aria-hidden /> 양식 채우기
          </button>
          <span>예시 양식으로 바로 체험할 수 있습니다.</span>
        </div>
      </section>

      <div className="filter-chips" role="group" aria-label="템플릿 유형 필터">
        <button type="button" className={filter === 'all' ? 'is-active' : ''} onClick={() => setFilter('all')}>
          전체 <span>{templates.length}</span>
        </button>
        {Object.entries(DOC_TYPE_META).map(([key, meta]) => {
          const count = templates.filter((template) => template.type === key).length;
          return (
            <button key={key} type="button" className={filter === key ? 'is-active' : ''} onClick={() => setFilter(key as DocType)}>
              {meta.label} <span>{count}</span>
            </button>
          );
        })}
      </div>

      <div className="template-grid">
        {filtered.map((template) => (
          <article key={template.id} className={`template-card template-${DOC_TYPE_META[template.type].accent}`}>
            <div className="template-head">
              <span className="template-icon"><FolderOpen aria-hidden /></span>
              <div className="template-head-meta">
                <Badge tone="navy">{DOC_TYPE_META[template.type].label}</Badge>
                <SensitivityBadge level={template.sensitivity} compact />
              </div>
            </div>
            <h2>{template.title}</h2>
            <p>{template.description}</p>
            <div className="template-sections">
              <h3>필수 항목</h3>
              <ol>
                {template.requiredSections.map((section) => (
                  <li key={section}><FileText aria-hidden /> {section}</li>
                ))}
              </ol>
            </div>
            <div className="template-foot">
              <span className="mono">HWPX preset · {template.hwpxPreset}</span>
              <Link to={`/doc/new?template=${template.id}`} className="btn btn-secondary btn-sm">
                이 서식으로 시작 <ArrowRight aria-hidden />
              </Link>
            </div>
          </article>
        ))}
      </div>

      <div className="template-note">
        <strong>파일럿 학교 서식은 실제 파일로 검증합니다.</strong>
        <p>
          위 템플릿은 공문서 프리셋 기준입니다. 학교에서 쓰는 HWPX 양식은 <strong>HWPX 양식 채우기</strong>로 올려
          “라벨 + 빈칸”을 그대로 채울 수 있습니다. 실제 양식 2~3종은 파일럿 학교 파일로 최종 검증합니다.
        </p>
      </div>

      <HwpxFillDialog open={fillOpen} onClose={() => setFillOpen(false)} initialDraftId={fillDraftId} />
    </div>
  );
}

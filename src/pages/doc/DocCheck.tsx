import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  CircleAlert,
  FileDown,
  GitCompare,
  Info,
  ListChecks,
  Printer,
  RefreshCw,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ExportDialog } from '../../components/ExportDialog';
import {
  Badge,
  Button,
  EmptyState,
  PageHeader,
  Panel,
  ProgressBar,
  SensitivityBadge,
} from '../../components/ui';
import { DOC_TYPE_META, SENSITIVITY_META } from '../../lib/constants';
import { checkDraftFormat, formatCheckSummary } from '../../lib/formatCheck';
import { openPrintPreview } from '../../lib/print';
import { useAppStore } from '../../store/useAppStore';

const SEVERITY_META = {
  major: { label: '고칠 항목', tone: 'danger' as const, icon: <CircleAlert aria-hidden /> },
  minor: { label: '확인 권장', tone: 'warn' as const, icon: <AlertTriangle aria-hidden /> },
  info: { label: '참고', tone: 'muted' as const, icon: <Info aria-hidden /> },
};

const RULE_LABELS: Record<string, string> = {
  numbering: '항목부호·필수 항목',
  margins: '여백',
  font: '글꼴',
  date: '날짜 표기',
  attachments: '붙임',
};

export default function DocCheck() {
  const { id } = useParams();
  const draft = useAppStore((state) => state.drafts.find((item) => item.id === id));
  const templates = useAppStore((state) => state.templates);
  const saveFormatCheck = useAppStore((state) => state.saveFormatCheck);
  const updateDraft = useAppStore((state) => state.updateDraft);
  const toggleChecklist = useAppStore((state) => state.toggleChecklist);
  const [exportOpen, setExportOpen] = useState(false);
  const template = templates.find((item) => item.id === draft?.templateId);
  const checklistKey = draft?.checklist.map((item) => `${item.id}:${item.checked}`).join('|') ?? '';
  const requiredSections = template?.requiredSections ?? [];

  const check = useMemo(() => {
    if (!draft) return null;
    return checkDraftFormat(draft, {
      requiredSections,
      preset: template?.hwpxPreset ?? DOC_TYPE_META[draft.type].preset,
    });
  }, [draft, requiredSections, template?.hwpxPreset]);

  useEffect(() => {
    if (!draft || !check) return;
    saveFormatCheck(draft.id, check);
    // The check object is recomputed from these inputs; persisting it keeps the dashboard/export in sync.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft?.id, draft?.contentMarkdown, checklistKey, requiredSections.join('|')]);

  if (!draft || !check) {
    return (
      <div className="not-found-inline">
        <EmptyState
          icon={<ListChecks />}
          title="문서를 찾을 수 없습니다"
          description="삭제되었거나 다른 학교의 문서입니다."
          action={<Link to="/doc" className="btn btn-primary">문서실로</Link>}
        />
      </div>
    );
  }

  const major = check.issues.filter((issue) => issue.severity === 'major').length;
  const minor = check.issues.filter((issue) => issue.severity === 'minor').length;
  const required = draft.checklist.filter((item) => item.required);
  const checked = required.filter((item) => item.checked).length;
  const scoreColor = check.score >= 85 ? 'var(--success)' : check.score >= 65 ? 'var(--amber)' : 'var(--red)';

  return (
    <div className="doc-check-page">
      <div className="wizard-back">
        <Link to={`/doc/${draft.id}`} className="back-link"><ArrowLeft aria-hidden /> 문서 편집기로</Link>
      </div>
      <PageHeader
        eyebrow={`문서실 · 서식 체크 · ${DOC_TYPE_META[draft.type].label}`}
        title="누락과 서식을 확인합니다"
        description="본문 구조는 코드가 검사하고, 실제 여백·글꼴·HWPX 구조는 내보내기 단계에서 kordoc이 검증합니다."
        actions={
          <>
            <Button variant="ghost" onClick={() => openPrintPreview(draft.title, draft.contentMarkdown)} icon={<Printer aria-hidden />}>인쇄 미리보기</Button>
            <Link to={`/doc/${draft.id}/compare`} className="btn btn-secondary"><GitCompare aria-hidden /> 신구대조표</Link>
            <Button variant="primary" pulse onClick={() => setExportOpen(true)} icon={<FileDown aria-hidden />}>HWPX 내보내기</Button>
          </>
        }
      />

      <div className="check-hero">
        <div className="score-ring" style={{ background: `conic-gradient(${scoreColor} ${check.score * 3.6}deg, var(--paper-2) 0deg)` }}>
          <div className="score-inner">
            <strong>{check.score}</strong>
            <span>점</span>
          </div>
        </div>
        <div className="check-hero-copy">
          <div className="check-hero-meta">
            <Badge tone={major ? 'danger' : minor ? 'warn' : 'success'}>
              {major ? `고칠 항목 ${major}` : minor ? `확인 권장 ${minor}` : '형식 문제 없음'}
            </Badge>
            <SensitivityBadge level={draft.sensitivity} compact />
            <span className="muted">{formatCheckSummary(check)}</span>
          </div>
          <h2>{draft.title}</h2>
          <p>{SENSITIVITY_META[draft.sensitivity].ai} · 마지막 검사 {check.checkedAt.slice(11, 16)}</p>
          <div className="check-hero-tags">
            <span>인용 {draft.citations.length}</span>
            <span>붙임 {draft.attachments.length}</span>
            <span>버전 {draft.versions.length}</span>
            <span>필수 확인 {checked}/{required.length}</span>
          </div>
        </div>
      </div>

      <div className="check-layout">
        <div className="check-main">
          <Panel title="항목별 결과" subtitle="HWPX 생성 프리셋과 본문을 함께 검사했습니다.">
            <div className="rule-grid">
              {Object.entries(check.rules).map(([key, value]) => (
                <div key={key} className={`rule-card rule-${value}`}>
                  <div className="rule-head">
                    {value === 'pass' ? <CheckCircle2 aria-hidden /> : value === 'warn' ? <AlertTriangle aria-hidden /> : <CircleAlert aria-hidden />}
                    <strong>{RULE_LABELS[key] ?? key}</strong>
                    <Badge tone={value === 'pass' ? 'success' : value === 'warn' ? 'warn' : 'danger'}>
                      {value === 'pass' ? '통과' : value === 'warn' ? '확인' : '실패'}
                    </Badge>
                  </div>
                  <p>
                    {key === 'numbering' && '상위 항목 번호와 템플릿 필수 항목을 확인합니다.'}
                    {key === 'margins' && 'kordoc 프리셋이 위 20mm · 아래 10mm · 좌우 20mm를 적용합니다.'}
                    {key === 'font' && '본문 명조 15pt는 HWPX 생성 시 적용됩니다.'}
                    {key === 'date' && '본문 날짜 표기가 공문서 형식인지 확인합니다.'}
                    {key === 'attachments' && '붙임 목록과 본문의 첨부 목록이 일치하는지 확인합니다.'}
                  </p>
                </div>
              ))}
            </div>
          </Panel>

          <Panel title="고칠 항목" subtitle="심각한 항목부터 순서대로 고치세요.">
            {check.issues.length ? (
              <div className="issue-list">
                {check.issues.map((issue, index) => {
                  const meta = SEVERITY_META[issue.severity];
                  return (
                    <div key={`${issue.field}-${index}`} className={`issue issue-${issue.severity}`}>
                      <span className="issue-icon">{meta.icon}</span>
                      <div className="issue-copy">
                        <div className="issue-head">
                          <Badge tone={meta.tone}>{meta.label}</Badge>
                          <span className="mono muted">{issue.field}</span>
                        </div>
                        <strong>{issue.message}</strong>
                        {issue.fix && <p><span>고치는 법</span>{issue.fix}</p>}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <EmptyState
                icon={<CheckCircle2 />}
                title="형식상 문제를 찾지 못했습니다"
                description="그래도 날짜·금액·붙임 내용은 원문과 한 번 더 대조하세요."
              />
            )}
          </Panel>

          <Panel title="HWPX 검증 안내" subtitle="내보내기 단계에서 실제 파일을 다시 검사합니다.">
            <div className="check-pipeline">
              <div><span>1</span><strong>본문 구조 검사</strong><small>현재 화면</small></div>
              <div><span>2</span><strong>kordoc HWPX 생성</strong><small>서식 프리셋 적용</small></div>
              <div><span>3</span><strong>ZIP·XML 구조 검증</strong><small>필수 파트 확인</small></div>
              <div><span>4</span><strong>조판 SVG 미리보기</strong><small>내려받기 전 확인</small></div>
            </div>
            <p className="panel-footnote"><Info aria-hidden /> 구조 검증을 통과하지 못하면 파일을 내려받을 수 없습니다.</p>
          </Panel>
        </div>

        <aside className="check-side">
          <Panel title="필수 확인" subtitle="교사가 직접 체크하는 항목입니다.">
            <ProgressBar value={checked} max={required.length || 1} tone={checked === required.length ? 'success' : 'warn'} label={`${checked}/${required.length}`} />
            <div className="check-checklist">
              {draft.checklist.map((item) => (
                <label key={item.id} className={`check-line ${item.checked ? 'is-checked' : ''}`}>
                  <input
                    type="checkbox"
                    checked={item.checked}
                    onChange={() => toggleChecklist(draft.id, item.id)}
                  />
                  <span className="check-line-box" aria-hidden>{item.checked && <CheckCircle2 />}</span>
                  <span>{item.label}</span>
                  {item.required && <Badge tone="muted">필수</Badge>}
                </label>
              ))}
            </div>
          </Panel>

          <Panel title="문서 정보">
            <dl className="info-dl">
              <div><dt>유형</dt><dd>{DOC_TYPE_META[draft.type].label}</dd></div>
              <div><dt>템플릿</dt><dd>{template?.title ?? '직접 작성'}</dd></div>
              <div><dt>민감도</dt><dd><SensitivityBadge level={draft.sensitivity} compact /></dd></div>
              <div><dt>인용</dt><dd>{draft.citations.length}개</dd></div>
              <div><dt>버전</dt><dd>{draft.versions.length}개</dd></div>
            </dl>
            <div className="check-side-actions">
              <Link to={`/doc/${draft.id}`} className="btn btn-secondary btn-sm">편집기로 돌아가기</Link>
              <Button variant="primary" size="sm" onClick={() => setExportOpen(true)}>내보내기</Button>
            </div>
          </Panel>

          <div className="side-note">
            <RefreshCw aria-hidden />
            <div>
              <strong>수정하면 다시 검사합니다</strong>
              <p>편집기에서 내용을 저장한 뒤 이 화면을 다시 열면 점수와 항목이 갱신됩니다.</p>
            </div>
          </div>
        </aside>
      </div>

      <ExportDialog draft={draft} open={exportOpen} onClose={() => setExportOpen(false)} />
    </div>
  );
}

import DOMPurify from 'dompurify';
import { CloudOff, Download, Eye, FileCheck2, FileDown, Loader2, Printer, ShieldCheck } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Badge, Button, Field, Input, Modal, Select } from './ui';
import { DOC_TYPE_META } from '../lib/constants';
import { REPO_URL, STATIC_DEMO } from '../lib/deployment';
import { downloadHwpx, HWPX_PRESETS, previewHwpx, type HwpxPreviewResult } from '../lib/hwpx';
import { openPrintPreview } from '../lib/print';
import { downloadBlob, safeFilename } from '../lib/utils';
import { formatCheckSummary } from '../lib/formatCheck';
import { useAppStore } from '../store/useAppStore';
import type { DocumentDraft } from '../types';

export function ExportDialog({
  draft,
  open,
  onClose,
}: {
  draft: DocumentDraft;
  open: boolean;
  onClose: () => void;
}) {
  const markExported = useAppStore((state) => state.markExported);
  const showToast = useAppStore((state) => state.showToast);
  const [preset, setPreset] = useState(DOC_TYPE_META[draft.type].preset);
  const [filename, setFilename] = useState(`${safeFilename(draft.title)}.hwpx`);
  const [preview, setPreview] = useState<HwpxPreviewResult | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [loadingDownload, setLoadingDownload] = useState(false);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<'file' | 'preview'>('file');

  useEffect(() => {
    if (open) {
      setFilename(`${safeFilename(draft.title)}.hwpx`);
      setPreset(DOC_TYPE_META[draft.type].preset);
      setError('');
      setPreview(null);
      setTab('file');
    }
  }, [open, draft.title, draft.type]);

  const unchecked = draft.checklist.filter((item) => item.required && !item.checked);
  const sanitizedSvg = useMemo(() => {
    if (!preview?.svg) return '';
    return DOMPurify.sanitize(preview.svg, {
      USE_PROFILES: { svg: true, svgFilters: true },
      ADD_TAGS: ['style'],
    });
  }, [preview]);

  const handlePreview = async () => {
    setError('');
    setLoadingPreview(true);
    setTab('preview');
    try {
      const result = await previewHwpx(draft.contentMarkdown, preset);
      setPreview(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : '미리보기를 만들지 못했습니다.');
      setTab('file');
    } finally {
      setLoadingPreview(false);
    }
  };

  const handleDownload = async () => {
    setError('');
    setLoadingDownload(true);
    try {
      const finalName = filename.endsWith('.hwpx') ? filename : `${filename}.hwpx`;
      const result = await downloadHwpx(draft.contentMarkdown, preset, finalName);
      downloadBlob(finalName, result.blob);
      const versionNumber = draft.versions.length + 1;
      markExported(draft.id, {
        label: `v${versionNumber} · HWPX`,
        filename: finalName,
        format: 'hwpx',
        validation: result.validation.pass ? 'pass' : 'warn',
      });
      showToast({
        tone: 'success',
        title: 'HWPX를 내보냈습니다',
        message: `${finalName} · kordoc 구조 검증 통과`,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'HWPX 파일을 만들지 못했습니다.');
    } finally {
      setLoadingDownload(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="HWPX로 내보내기"
      description="kordoc이 공문서 서식으로 변환하고, 내려받기 전에 구조 검증과 조판 미리보기를 실행합니다."
      size="xl"
      footer={
        <>
          <Button variant="ghost" onClick={() => openPrintPreview(draft.title, draft.contentMarkdown)} icon={<Printer aria-hidden />}>
            인쇄 / PDF
          </Button>
          <div className="modal-footer-spacer" />
          <Button variant="secondary" onClick={onClose}>닫기</Button>
          <Button
            variant="secondary"
            onClick={handlePreview}
            loading={loadingPreview}
            disabled={STATIC_DEMO}
            title={STATIC_DEMO ? '로컬 실행에서 사용할 수 있습니다' : undefined}
            icon={<Eye aria-hidden />}
          >
            서식 미리보기
          </Button>
          <Button
            variant="primary"
            onClick={handleDownload}
            loading={loadingDownload}
            disabled={STATIC_DEMO}
            title={STATIC_DEMO ? '로컬 실행에서 사용할 수 있습니다' : undefined}
            pulse={!STATIC_DEMO}
            icon={<Download aria-hidden />}
          >
            HWPX 내려받기
          </Button>
        </>
      }
    >
      {STATIC_DEMO && (
        <div className="static-demo-notice" role="note">
          <CloudOff aria-hidden />
          <div>
            <strong>정적 데모에서는 HWPX를 만들 수 없습니다</strong>
            <p>
              HWPX 변환은 kordoc Node 서버가 필요합니다. 저장소를 내려받아 <code>npm run dev</code>로 실행하면
              생성·검증·미리보기·다운로드를 모두 사용할 수 있습니다.
            </p>
            <a href={REPO_URL} target="_blank" rel="noreferrer">로컬 실행 안내 보기</a>
          </div>
        </div>
      )}
      <div className="export-layout">
        <div className="export-info">
          <div className="export-doc-head">
            <span className="export-icon"><FileDown aria-hidden /></span>
            <div>
              <strong>{draft.title}</strong>
              <span>{DOC_TYPE_META[draft.type].label} · {draft.versions.length}회 내보냄</span>
            </div>
          </div>

          <Field label="서식 프리셋" htmlFor="hwpx-preset" hint="문서 유형에 맞는 kordoc 공문서 프리셋입니다.">
            <Select id="hwpx-preset" value={preset} onChange={(event) => setPreset(event.target.value)}>
              {HWPX_PRESETS.map((item) => <option key={item} value={item}>{item}</option>)}
            </Select>
          </Field>

          <Field label="파일 이름" htmlFor="hwpx-filename">
            <Input id="hwpx-filename" value={filename} onChange={(event) => setFilename(event.target.value)} />
          </Field>

          <div className="export-checklist">
            <h3>내보내기 전 확인</h3>
            <div className="export-check-row">
              <ShieldCheck aria-hidden />
              <span>민감도</span>
              <Badge tone={draft.sensitivity === 'green' ? 'success' : draft.sensitivity === 'yellow' ? 'warn' : 'danger'}>
                {draft.sensitivity === 'green' ? '초록 · 공개 가능' : draft.sensitivity === 'yellow' ? '노랑 · 내부용' : '빨강 · AI 차단'}
              </Badge>
            </div>
            <div className="export-check-row">
              <FileCheck2 aria-hidden />
              <span>서식 체크</span>
              <span>{draft.lastCheck ? formatCheckSummary(draft.lastCheck) : '아직 실행하지 않음'}</span>
            </div>
            <div className="export-check-row">
              <FileCheck2 aria-hidden />
              <span>필수 확인</span>
              <span className={unchecked.length ? 'text-warn' : 'text-success'}>
                {unchecked.length ? `${unchecked.length}개 남음` : '모두 확인'}
              </span>
            </div>
            {unchecked.length > 0 && (
              <div className="export-warning">
                <strong>확인하지 않은 필수 항목이 있습니다.</strong>
                <span>{unchecked.map((item) => item.label).join(' · ')}</span>
                <p>내보내기는 가능하지만, 제출 전에 확인하는 것을 권장합니다.</p>
              </div>
            )}
          </div>

          <div className="export-pipeline">
            <span>kordoc generate</span>
            <span aria-hidden>→</span>
            <span>validate</span>
            <span aria-hidden>→</span>
            <span>render SVG</span>
          </div>

          {error && (
            <div className="export-error" role="alert">
              <strong>변환하지 못했습니다</strong>
              <p>{error}</p>
              <small>`npm run dev`로 실행하면 로컬 kordoc 변환 서버가 함께 시작됩니다.</small>
            </div>
          )}
        </div>

        <div className="export-preview">
          <div className="export-preview-head">
            <div>
              <h3>한글 조판 미리보기</h3>
              <p>실제 생성된 HWPX를 다시 렌더한 결과입니다.</p>
            </div>
            <div className="segmented" role="group" aria-label="내보내기 화면 전환">
              <button type="button" className={tab === 'file' ? 'is-active' : ''} onClick={() => setTab('file')}>정보</button>
              <button type="button" className={tab === 'preview' ? 'is-active' : ''} onClick={() => setTab('preview')}>미리보기</button>
            </div>
          </div>
          {tab === 'preview' ? (
            loadingPreview ? (
              <div className="export-preview-loading">
                <Loader2 className="spin" aria-hidden />
                <strong>HWPX를 만들고 조판을 확인하고 있습니다</strong>
                <span>첫 변환은 잠시 걸릴 수 있습니다.</span>
              </div>
            ) : preview ? (
              <div className="hwpx-svg-wrap" role="region" aria-label="HWPX 조판 미리보기" tabIndex={0} dangerouslySetInnerHTML={{ __html: sanitizedSvg }} />
            ) : (
              <div className="export-preview-empty">
                <Eye aria-hidden />
                <strong>미리보기를 준비해 주세요</strong>
                <span>문서를 HWPX로 변환한 뒤 실제 조판을 SVG로 보여줍니다.</span>
                <Button variant="secondary" onClick={handlePreview}>서식 미리보기 실행</Button>
              </div>
            )
          ) : (
            <div className="export-preview-empty">
              <FileCheck2 aria-hidden />
              <strong>내려받기 전에 서식을 확인하세요</strong>
              <span>항목부호·여백·글꼴·표·페이지가 kordoc 프리셋으로 적용됩니다.</span>
              <ul className="export-rules">
                <li>항목부호 8단계</li>
                <li>위 20mm · 아래 10mm · 좌우 20mm</li>
                <li>본문 명조 15pt</li>
                <li>ZIP 구조·필수 파트 검증</li>
              </ul>
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}

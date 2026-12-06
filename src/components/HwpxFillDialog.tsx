import DOMPurify from 'dompurify';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  CloudOff,
  Download,
  Eye,
  FileCheck2,
  FilePlus2,
  FileUp,
  FolderOpen,
  Loader2,
  RefreshCw,
  Sparkles,
  Trash2,
  WandSparkles,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Badge,
  Button,
  Field,
  Input,
  Modal,
  Select,
  Textarea,
} from './ui';
import {
  downloadFilledTemplate,
  fetchSampleTemplate,
  fileToHwpxSource,
  filledFilename,
  inspectHwpxTemplate,
  isOpenField,
  previewFilledTemplate,
  storedToSource,
  suggestTemplateValues,
  uniqueFields,
  type HwpxFillPreviewResult,
  type HwpxSource,
  type HwpxTemplateField,
} from '../lib/hwpxFill';
import { useAppStore } from '../store/useAppStore';
import { downloadBlob } from '../lib/utils';
import { REPO_URL, STATIC_DEMO, STATIC_HWPX_MESSAGE } from '../lib/deployment';
import { formatShortKorean } from '../lib/dates';

type Phase = 'source' | 'fields' | 'preview';

function fieldId(label: string, index: number): string {
  return `fill-field-${index}-${label.replace(/\s+/g, '-')}`;
}

function isLongField(label: string): boolean {
  return /내용|계획|목적|활동|사유|비고|방법|의견|준비물|특이/.test(label);
}

export function HwpxFillDialog({
  open,
  onClose,
  initialDraftId,
}: {
  open: boolean;
  onClose: () => void;
  initialDraftId?: string;
}) {
  const session = useAppStore((state) => state.session)!;
  const school = useAppStore((state) => state.school);
  const members = useAppStore((state) => state.members);
  const drafts = useAppStore((state) => state.drafts);
  const formTemplates = useAppStore((state) => state.formTemplates);
  const addFormTemplate = useAppStore((state) => state.addFormTemplate);
  const deleteFormTemplate = useAppStore((state) => state.deleteFormTemplate);
  const markFormTemplateUsed = useAppStore((state) => state.markFormTemplateUsed);
  const addAudit = useAppStore((state) => state.addAudit);
  const showToast = useAppStore((state) => state.showToast);

  const member = members.find((item) => item.uid === session.uid);
  const autoValues = useRef<Record<string, string>>({});
  const [phase, setPhase] = useState<Phase>('source');
  const [source, setSource] = useState<HwpxSource | null>(null);
  const [sourceKind, setSourceKind] = useState<'sample' | 'upload' | 'saved' | null>(null);
  const [activeTemplateId, setActiveTemplateId] = useState<string>('');
  const [fields, setFields] = useState<HwpxTemplateField[]>([]);
  const [values, setValues] = useState<Record<string, string>>({});
  const [selectedDraftId, setSelectedDraftId] = useState(initialDraftId ?? '');
  const [saveToLibrary, setSaveToLibrary] = useState(true);
  const [inspecting, setInspecting] = useState(false);
  const [filling, setFilling] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<HwpxFillPreviewResult | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const visibleDrafts = useMemo(() => {
    const allowed = session.role === 'teacher' ? drafts.filter((draft) => draft.authorUid === session.uid) : drafts;
    return allowed.slice().sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }, [drafts, session]);
  const selectedDraft = visibleDrafts.find((draft) => draft.id === selectedDraftId);
  const draftAuthor = selectedDraft ? members.find((item) => item.uid === selectedDraft.authorUid) : undefined;
  const context = {
    schoolName: school.name,
    teacherName: draftAuthor?.displayName ?? session.name,
    department: draftAuthor?.department ?? member?.department ?? '',
    draft: selectedDraft,
  };
  const fillableFields = fields.filter((field) => isOpenField(field.value));
  const emptyCount = fillableFields.filter((field) => isOpenField(values[field.label] ?? '')).length;
  const filledValueCount = Object.values(values).filter((value) => value.trim()).length;
  const sanitizedSvg = useMemo(() => {
    if (!result?.svg) return '';
    return DOMPurify.sanitize(result.svg, {
      USE_PROFILES: { svg: true, svgFilters: true },
      ADD_TAGS: ['style'],
    });
  }, [result]);

  useEffect(() => {
    if (!open) return;
    setPhase('source');
    setSource(null);
    setSourceKind(null);
    setActiveTemplateId('');
    setFields([]);
    setValues({});
    setResult(null);
    setError('');
    setSelectedDraftId(initialDraftId ?? '');
    setSaveToLibrary(true);
    autoValues.current = {};
  }, [open, initialDraftId]);

  const inspect = async (nextSource: HwpxSource, kind: 'sample' | 'upload' | 'saved', templateId = '') => {
    if (STATIC_DEMO) {
      setError(STATIC_HWPX_MESSAGE);
      setPhase('source');
      return;
    }
    setInspecting(true);
    setError('');
    setSource(nextSource);
    setSourceKind(kind);
    setActiveTemplateId(templateId);
    try {
      const inspection = await inspectHwpxTemplate(nextSource);
      const nextFields = uniqueFields(inspection.fields ?? []);
      if (!nextFields.length) {
        setError('이 양식에서 채울 라벨을 찾지 못했습니다. “라벨 + 빈칸” 표 형식인지 확인해 주세요.');
        setPhase('source');
        return;
      }
      const initialDraft = visibleDrafts.find((draft) => draft.id === selectedDraftId);
      const initialAuthor = initialDraft ? members.find((item) => item.uid === initialDraft.authorUid) : undefined;
      const initialValues = suggestTemplateValues(
        nextFields.filter((field) => isOpenField(field.value)),
        {
          schoolName: school.name,
          teacherName: initialAuthor?.displayName ?? session.name,
          department: initialAuthor?.department ?? member?.department ?? '',
          draft: initialDraft,
        },
      );
      setFields(nextFields);
      autoValues.current = initialValues;
      setValues(initialValues);
      setPhase('fields');
      setResult(null);
      if (kind === 'upload' && saveToLibrary) {
        const id = addFormTemplate({
          name: nextSource.name,
          size: nextSource.size,
          base64: nextSource.base64,
          fields: nextFields.map((field) => field.label),
        });
        if (id) setActiveTemplateId(id);
      } else if (kind === 'saved' && templateId) {
        markFormTemplateUsed(templateId);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : '양식을 읽지 못했습니다.');
      setPhase('source');
    } finally {
      setInspecting(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const handleSample = async () => {
    if (STATIC_DEMO) {
      setError(STATIC_HWPX_MESSAGE);
      return;
    }
    setError('');
    setInspecting(true);
    try {
      const sample = await fetchSampleTemplate();
      await inspect(sample, 'sample');
    } catch (err) {
      setError(err instanceof Error ? err.message : '예시 양식을 불러오지 못했습니다.');
      setInspecting(false);
    }
  };

  const handleUpload = async (file?: File) => {
    if (STATIC_DEMO) {
      setError(STATIC_HWPX_MESSAGE);
      return;
    }
    if (!file) return;
    setError('');
    try {
      const nextSource = await fileToHwpxSource(file);
      await inspect(nextSource, 'upload');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'HWPX 양식을 읽지 못했습니다.');
    }
  };

  const applyDraftSuggestions = () => {
    const suggestions = suggestTemplateValues(fields.filter((field) => isOpenField(field.value)), context);
    setValues((current) => {
      const next = { ...current };
      for (const [label, value] of Object.entries(suggestions)) {
        const wasAuto = autoValues.current[label] && current[label] === autoValues.current[label];
        if (!current[label]?.trim() || wasAuto) {
          next[label] = value;
          autoValues.current[label] = value;
        }
      }
      return next;
    });
    if (!selectedDraft) {
      showToast({ tone: 'info', title: '기본 학교·담당 값만 채웠습니다', message: '문서 초안을 선택하면 일시·대상·예산도 제안합니다.' });
      return;
    }
    showToast({ tone: 'success', title: '초안에서 값을 제안했습니다', message: '제안된 값도 제출 전에 꼭 확인하세요.' });
  };

  const preview = async () => {
    if (!source) return;
    setFilling(true);
    setError('');
    try {
      const cleaned = Object.fromEntries(Object.entries(values).filter(([, value]) => value.trim()));
      const filled = await previewFilledTemplate(source, cleaned);
      setResult(filled);
      setPhase('preview');
    } catch (err) {
      setError(err instanceof Error ? err.message : '양식을 채우지 못했습니다.');
    } finally {
      setFilling(false);
    }
  };

  const download = async () => {
    if (!source) return;
    setDownloading(true);
    setError('');
    try {
      const cleaned = Object.fromEntries(Object.entries(values).filter(([, value]) => value.trim()));
      const filled = await downloadFilledTemplate(source, cleaned, source.name);
      downloadBlob(filled.filename || filledFilename(source.name), filled.blob);
      addAudit({
        action: 'doc.export',
        targetType: 'form-template',
        targetId: activeTemplateId || undefined,
        targetTitle: source.name,
        detail: `HWPX 서식 채우기 · 값 ${filledValueCount}개 · 구조 검증 통과`,
      });
      if (activeTemplateId) markFormTemplateUsed(activeTemplateId);
      showToast({
        tone: 'success',
        title: '채운 HWPX를 내려받았습니다',
        message: `${filled.filename} · 필드 ${filled.filledCount || filledValueCount}개`,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : '채운 HWPX를 내려받지 못했습니다.');
    } finally {
      setDownloading(false);
    }
  };

  const backToSource = () => {
    setPhase('source');
    setSource(null);
    setResult(null);
    setError('');
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="기존 HWPX 양식에 값 채우기"
      description="학교에서 쓰는 HWPX 양식의 라벨을 찾아 빈칸만 채웁니다. 원본 서식과 글꼴·표는 그대로 보존됩니다."
      size="xl"
      footer={
        <>
          {phase === 'fields' && (
            <>
              <Button variant="ghost" onClick={backToSource} icon={<ArrowLeft aria-hidden />}>양식 다시 선택</Button>
              <div className="modal-footer-spacer" />
              <Button variant="secondary" onClick={onClose}>취소</Button>
              <Button variant="primary" onClick={preview} loading={filling} pulse icon={<WandSparkles aria-hidden />}>
                양식 채우기 미리보기
              </Button>
            </>
          )}
          {phase === 'preview' && (
            <>
              <Button variant="ghost" onClick={() => setPhase('fields')} icon={<ArrowLeft aria-hidden />}>값 수정</Button>
              <div className="modal-footer-spacer" />
              <Button variant="secondary" onClick={onClose}>닫기</Button>
              <Button variant="primary" onClick={download} loading={downloading} pulse icon={<Download aria-hidden />}>
                채운 HWPX 내려받기
              </Button>
            </>
          )}
          {phase === 'source' && (
            <>
              <div className="modal-footer-spacer" />
              <Button variant="secondary" onClick={onClose}>닫기</Button>
            </>
          )}
        </>
      }
    >
      {error && (
        <div className="form-error" role="alert">
          <AlertTriangle aria-hidden />
          <p>{error}</p>
        </div>
      )}

      {phase === 'source' && (
        <div className="fill-source">
          <div className="fill-intro">
            <Sparkles aria-hidden />
            <div>
              <strong>처음 한 번만 양식을 올리면, 다음부터는 다시 올리지 않아도 됩니다.</strong>
              <p>실제 학교 양식은 “라벨 + 빈칸” 표 구조가 일반적입니다. 한글에서 HWPX로 저장한 파일을 사용하세요.</p>
            </div>
          </div>

          {STATIC_DEMO && (
            <div className="static-demo-notice" role="note">
              <CloudOff aria-hidden />
              <div>
                <strong>정적 데모에서는 양식 채우기를 사용할 수 없습니다</strong>
                <p>
                  HWPX 양식 탐지와 채우기는 kordoc Node 서버가 필요합니다. 저장소를 내려받아
                  <code> npm run dev</code>로 실행해 주세요.
                </p>
                <a href={REPO_URL} target="_blank" rel="noreferrer">로컬 실행 안내 보기</a>
              </div>
            </div>
          )}

          <div className="fill-source-cards">
            <button type="button" className="fill-source-card fill-source-sample" onClick={handleSample} disabled={inspecting || STATIC_DEMO} title={STATIC_DEMO ? '로컬 실행에서 사용할 수 있습니다' : undefined}>
              <span className="fill-source-icon"><FileCheck2 aria-hidden /></span>
              <span className="fill-source-copy">
                <Badge tone="success">예시 양식</Badge>
                <strong>현장체험학습 계획서</strong>
                <small>업로드 없이 바로 라벨 탐지와 채우기를 체험합니다.</small>
              </span>
              <span className="fill-source-action">예시 양식으로 시작</span>
            </button>

            <button type="button" className="fill-source-card" onClick={() => fileRef.current?.click()} disabled={inspecting || STATIC_DEMO} title={STATIC_DEMO ? '로컬 실행에서 사용할 수 있습니다' : undefined}>
              <span className="fill-source-icon fill-source-icon-amber"><FileUp aria-hidden /></span>
              <span className="fill-source-copy">
                <Badge tone="amber">내 양식</Badge>
                <strong>HWPX 양식 올리기</strong>
                <small>한글에서 저장한 .hwpx 파일 · 최대 8MB (저장은 2MB 이하)</small>
              </span>
              <span className="fill-source-action">파일 선택</span>
            </button>
            <input
              ref={fileRef}
              type="file"
              accept=".hwpx,application/vnd.hancom.hwpx"
              aria-label="HWPX 양식 파일 선택"
              className="sr-only"
              id="hwpx-form-file"
              disabled={STATIC_DEMO}
              onChange={(event) => void handleUpload(event.target.files?.[0])}
            />
          </div>

          <label className="fill-save-option">
            <input type="checkbox" checked={saveToLibrary} onChange={(event) => setSaveToLibrary(event.target.checked)} />
            <span>
              <strong>업로드한 양식을 이 브라우저에 저장</strong>
              <small>2MB 이하 양식만 이 브라우저에 보관됩니다. 큰 양식은 이번 세션에서만 채울 수 있습니다.</small>
            </span>
          </label>

          {inspecting && (
            <div className="fill-loading">
              <Loader2 className="spin" aria-hidden />
              <span>양식의 라벨과 빈칸을 읽고 있습니다</span>
            </div>
          )}

          <div className="fill-saved">
            <div className="fill-saved-head">
              <h3><FolderOpen aria-hidden /> 저장된 HWPX 양식</h3>
              <span>{formTemplates.length}개</span>
            </div>
            {formTemplates.length ? (
              <div className="fill-saved-list">
                {formTemplates.map((template) => (
                  <div key={template.id} className="fill-saved-item">
                    <span className="fill-saved-icon"><FilePlus2 aria-hidden /></span>
                    <div>
                      <strong>{template.name}</strong>
                      <span>필드 {template.fields.length}개 · {formatShortKorean(template.uploadedAt.slice(0, 10))} 저장</span>
                    </div>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => void inspect(storedToSource(template), 'saved', template.id)}
                      disabled={STATIC_DEMO}
                      title={STATIC_DEMO ? '로컬 실행에서 사용할 수 있습니다' : undefined}
                    >
                      사용
                    </Button>
                    <button
                      type="button"
                      className="icon-btn"
                      aria-label={`${template.name} 삭제`}
                      onClick={() => deleteFormTemplate(template.id)}
                    >
                      <Trash2 />
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="muted small">아직 저장된 양식이 없습니다. 예시 양식으로 먼저 확인해 보세요.</p>
            )}
          </div>

          <div className="fill-source-note">
            <AlertTriangle aria-hidden />
            <p>값을 채운 HWPX는 내려받기 전에 한글에서 한 번 더 열어 서식을 확인하세요. 학생 개인정보가 담긴 양식은 AI로 보내지 않습니다.</p>
          </div>
        </div>
      )}

      {phase === 'fields' && source && (
        <div className="fill-fields">
          <div className="fill-fields-head">
            <div className="fill-file-chip">
              <span className="fill-file-icon"><FileCheck2 aria-hidden /></span>
              <div>
                <strong>{source.name}</strong>
                <span>라벨 {fields.length}개 · 빈칸 {emptyCount}개 · {sourceKind === 'sample' ? '예시 양식' : sourceKind === 'saved' ? '저장된 양식' : '업로드한 양식'}</span>
              </div>
            </div>
            <div className="fill-progress">
              <strong>{filledValueCount}</strong>
              <span>개 값 입력됨</span>
            </div>
          </div>

          <div className="fill-fields-layout">
            <div className="fill-field-list">
              {fields.map((field, index) => {
                const id = fieldId(field.label, index);
                const value = values[field.label] ?? '';
                const openField = isOpenField(field.value);
                return (
                  <div key={`${field.label}-${index}`} className="fill-field-row">
                    <div className="fill-field-label">
                      <label htmlFor={id}>{field.label}</label>
                      <span>
                        {field.occurrences && field.occurrences > 1 ? `${field.occurrences}곳 반복 · ` : ''}
                        {openField ? '빈칸' : '기존 값'}
                      </span>
                    </div>
                    {isLongField(field.label) ? (
                      <Textarea
                        id={id}
                        rows={3}
                        value={value}
                        onChange={(event) => {
                          delete autoValues.current[field.label];
                          setValues((current) => ({ ...current, [field.label]: event.target.value }));
                        }}
                        placeholder={field.value ? `기존 값: ${field.value}` : '내용을 입력하세요'}
                      />
                    ) : (
                      <Input
                        id={id}
                        value={value}
                        onChange={(event) => {
                          delete autoValues.current[field.label];
                          setValues((current) => ({ ...current, [field.label]: event.target.value }));
                        }}
                        placeholder={field.value ? `기존 값: ${field.value}` : '값을 입력하세요'}
                      />
                    )}
                  </div>
                );
              })}
            </div>

            <aside className="fill-fields-side">
              <div className="fill-side-card">
                <div className="fill-side-icon"><WandSparkles aria-hidden /></div>
                <h3>초안에서 값 제안</h3>
                <p>문서 초안을 고르면 학교명·담당·일시·대상·예산처럼 구조화된 값만 제안합니다.</p>
                <Field label="문서 초안" htmlFor="fill-draft">
                  <Select id="fill-draft" value={selectedDraftId} onChange={(event) => setSelectedDraftId(event.target.value)}>
                    <option value="">선택하지 않음 (학교·담당 기본값)</option>
                    {visibleDrafts.map((draft) => (
                      <option key={draft.id} value={draft.id}>{draft.title}</option>
                    ))}
                  </Select>
                </Field>
                <Button variant="secondary" className="full-width" onClick={applyDraftSuggestions} icon={<Sparkles aria-hidden />}>
                  선택한 초안 값 자동 채우기
                </Button>
                <p className="fill-side-hint">이미 입력한 값은 덮어쓰지 않습니다. 제안 값도 제출 전에 확인하세요.</p>
              </div>

              <div className={`fill-side-card fill-side-status ${emptyCount ? 'is-warn' : 'is-ok'}`}>
                <h3>{emptyCount ? <AlertTriangle aria-hidden /> : <CheckCircle2 aria-hidden />} {emptyCount ? `${emptyCount}개 빈칸이 남았습니다` : '모든 필드에 값이 있습니다'}</h3>
                <p>빈칸이 있어도 채우기는 가능합니다. 양식에 원래 비어 있어야 하는 칸은 그대로 두세요.</p>
                <ul>
                  <li>일시와 금액은 초안/원문과 대조</li>
                  <li>개인정보가 담긴 양식은 외부 AI로 전송 금지</li>
                  <li>채운 뒤 한글에서 서식 확인</li>
                </ul>
              </div>

              <div className="fill-side-note">
                <Eye aria-hidden />
                <p>다음 단계에서 실제 조판을 SVG로 미리 보여 드립니다. 원본을 저장하지 않고 결과만 확인합니다.</p>
              </div>
            </aside>
          </div>
        </div>
      )}

      {phase === 'preview' && result && source && (
        <div className="fill-preview">
          <div className="fill-preview-head">
            <div>
              <div className="eyebrow">채우기 결과</div>
              <h3>한글 조판으로 확인하세요</h3>
              <p>{result.filename}</p>
            </div>
            <div className="fill-preview-stats">
              <Badge tone="success"><CheckCircle2 aria-hidden /> 구조 검증 통과</Badge>
              <Badge tone="muted">값 {result.filledCount || filledValueCount}개</Badge>
              <Badge tone={result.missingLabels.length ? 'warn' : 'success'}>
                {result.missingLabels.length ? `미매칭 ${result.missingLabels.length}개` : '미매칭 없음'}
              </Badge>
            </div>
          </div>

          {result.missingLabels.length > 0 && (
            <div className="fill-missing">
              <AlertTriangle aria-hidden />
              <div>
                <strong>양식에서 매칭하지 못한 라벨이 있습니다.</strong>
                <span>{result.missingLabels.join(', ')}</span>
                <p>라벨 표기가 다르거나 중복된 양식일 수 있습니다. 값 수정에서 라벨을 확인하세요.</p>
              </div>
            </div>
          )}

          <div className="fill-preview-layout">
            <div className="hwpx-svg-wrap fill-svg" role="region" aria-label="채운 HWPX 조판 미리보기" tabIndex={0}>
              <div dangerouslySetInnerHTML={{ __html: sanitizedSvg }} />
            </div>
            <aside className="fill-preview-side">
              <h4>검증 결과</h4>
              <div className="fill-validation-row"><CheckCircle2 aria-hidden /><span>HWPX 구조 검증</span><strong>통과</strong></div>
              <div className="fill-validation-row"><FileCheck2 aria-hidden /><span>채움 요청 값</span><strong>{filledValueCount}개</strong></div>
              <div className="fill-validation-row"><RefreshCw aria-hidden /><span>미매칭 라벨</span><strong>{result.missingLabels.length}개</strong></div>
              <div className="fill-validation-messages">
                {result.validation.messages?.filter(Boolean).map((message) => <span key={message}>{message}</span>)}
              </div>
              <div className="fill-preview-side-note">
                <AlertTriangle aria-hidden />
                <p>원본 서식은 덮어쓰지 않습니다. 내려받은 파일은 새 파일로 저장됩니다.</p>
              </div>
            </aside>
          </div>
        </div>
      )}
    </Modal>
  );
}

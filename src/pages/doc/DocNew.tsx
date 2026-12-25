import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronRight,
  FileText,
  Info,
  Loader2,
  LockKeyhole,
  Quote,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Badge,
  Button,
  Checkbox,
  Field,
  Input,
  LoadingBlock,
  Modal,
  PageHeader,
  SensitivityBadge,
  Textarea,
} from '../../components/ui';
import { DOC_TYPE_META, SENSITIVITY_META } from '../../lib/constants';
import { assessSensitivity, canSendToAi, maskText } from '../../lib/sensitivity';
import { estimateDraftTokens, generateLocalDraft } from '../../lib/ai/localDraft';
import { buildEvidence, generateDraftRemote, getAiStatus, RemoteAiError, remoteFailureTitle } from '../../lib/ai/remote';
import { sumBudget, budgetSummaryLine } from '../../lib/budget';
import { formatWon, todayISO } from '../../lib/dates';
import { renderMarkdown } from '../../lib/markdown';
import { useAppStore } from '../../store/useAppStore';
import type {
  DocType,
  DocumentTemplate,
  GeneratedDraft,
  GeneratedTone,
  Sensitivity,
} from '../../types';

type Phase = 'type' | 'details' | 'generating' | 'result';

const STEPS = [
  { key: 'type', label: '문서 종류' },
  { key: 'details', label: '내용·참고' },
  { key: 'result', label: 'AI 초안 확인' },
];

const TYPE_ORDER: DocType[] = ['plan', 'report', 'letter', 'draft', 'notice'];

function replaceTitle(markdown: string, title: string): string {
  return markdown.replace(/^#\s+.+$/m, `# ${title}`);
}

function blankGenerated(template: DocumentTemplate): GeneratedDraft {
  const year = new Date().getFullYear();
  const title = `${year}학년도 ${template.title}`;
  const sections = template.requiredSections
    .map((section, index) => `## ${index + 1}. ${section}\n\n내용을 입력하세요.`)
    .join('\n\n');
  return {
    titleOptions: [title],
    title,
    topic: template.title,
    contentMarkdown: `# ${title}\n\n> 문서의 목적을 한 문장으로 입력하세요.\n\n${sections}\n\n## 붙임\n\n1. 해당 없음`,
    schedule: [],
    budget: [],
    attachments: [],
    citations: [],
    checklist: template.requiredSections.map((section, index) => ({
      id: `blank-${index}`,
      label: `${section} 확인`,
      checked: false,
      required: true,
    })),
    notes: ['AI를 사용하지 않은 빈 문서입니다. 민감한 내용을 직접 작성하세요.'],
  };
}

export default function DocNew() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const templates = useAppStore((state) => state.templates);
  const sources = useAppStore((state) => state.sources);
  const chunks = useAppStore((state) => state.chunks);
  const members = useAppStore((state) => state.members);
  const school = useAppStore((state) => state.school);
  const session = useAppStore((state) => state.session)!;
  const settings = useAppStore((state) => state.settings);
  const usage = useAppStore((state) => state.usage);
  const createDraft = useAppStore((state) => state.createDraft);
  const recordAiCall = useAppStore((state) => state.recordAiCall);
  const updateTask = useAppStore((state) => state.updateTask);
  const tasks = useAppStore((state) => state.tasks);
  const showToast = useAppStore((state) => state.showToast);

  const initialTemplate = templates.find((template) => template.id === params.get('template'));
  const queryType = params.get('type') as DocType | null;
  const initialType = initialTemplate?.type ?? (queryType && TYPE_ORDER.includes(queryType) ? queryType : null);
  const noticeTitle = params.get('title') ?? '';
  const noticeId = params.get('notice') ?? '';

  const [phase, setPhase] = useState<Phase>(initialType ? 'details' : 'type');
  const [selectedType, setSelectedType] = useState<DocType | null>(initialType);
  const [templateId, setTemplateId] = useState(initialTemplate?.id ?? (initialType ? templates.find((t) => t.type === initialType)?.id : undefined));
  const [memo, setMemo] = useState(
    noticeTitle
      ? `"${noticeTitle}" 업무를 위해 문서를 작성합니다.\n대상, 일시, 장소, 제출 기한을 확인해 반영해 주세요.`
      : '',
  );
  const [selectedSources, setSelectedSources] = useState<string[]>(sources.map((source) => source.id));
  const [sensitivityOverride, setSensitivityOverride] = useState<Sensitivity | null>(null);
  const [maskOpen, setMaskOpen] = useState(false);
  const [maskAccepted, setMaskAccepted] = useState(false);
  const [maskedMemo, setMaskedMemo] = useState('');
  const [generated, setGenerated] = useState<GeneratedDraft | null>(null);
  const [chosenTitle, setChosenTitle] = useState('');
  const [chosenTone, setChosenTone] = useState<GeneratedTone['tone']>('formal');
  const [stageIndex, setStageIndex] = useState(0);
  const [error, setError] = useState('');

  const selectedTemplate = templates.find((template) => template.id === templateId);
  const templatesForType = templates.filter((template) => template.type === selectedType);
  const effectiveFallback = selectedTemplate?.sensitivity ?? 'green';
  const assessment = useMemo(() => assessSensitivity(memo, effectiveFallback), [memo, effectiveFallback]);
  const sensitivity = sensitivityOverride ?? assessment.level;
  const maskedResult = useMemo(
    () => maskText(memo, members.map((member) => member.displayName)),
    [memo, members],
  );
  const usageCount = usage.filter((item) => item.date === todayISO() && item.uid === session.uid).length;
  const quotaExceeded = usageCount >= settings.dailyAiQuota;
  const filteredSources = sources.filter((source) => selectedSources.includes(source.id));
  const filteredChunks = chunks.filter((chunk) => selectedSources.includes(chunk.sourceId));

  useEffect(() => {
    if (!selectedType) return;
    const fallback = templates.find((template) => template.type === selectedType);
    if (!templates.some((template) => template.id === templateId && template.type === selectedType)) {
      setTemplateId(fallback?.id);
    }
  }, [selectedType, templateId, templates]);

  useEffect(() => {
    if (!error) return;
    const timer = setTimeout(() => setError(''), 7000);
    return () => clearTimeout(timer);
  }, [error]);

  const chooseType = (type: DocType) => {
    setSelectedType(type);
    setTemplateId(templates.find((template) => template.type === type)?.id);
    setGenerated(null);
    setSensitivityOverride(null);
  };

  const goDetails = () => {
    if (!selectedType) {
      setError('문서 종류를 먼저 선택해 주세요.');
      return;
    }
    setPhase('details');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const startGeneration = async (useMasked: boolean) => {
    if (!selectedTemplate) {
      setError('템플릿을 선택해 주세요.');
      return;
    }
    if (!canSendToAi(sensitivity)) {
      setError('빨강 문서는 AI에 보낼 수 없습니다. AI 없이 빈 문서로 시작하거나 민감도를 낮춰 주세요.');
      return;
    }
    if (quotaExceeded) {
      setError('오늘 AI 사용량을 모두 썼습니다. 내일 다시 시도하거나 AI 없이 빈 문서로 시작하세요.');
      return;
    }
    setError('');
    setMaskOpen(false);
    setPhase('generating');
    setStageIndex(0);
    window.scrollTo({ top: 0, behavior: 'smooth' });

    const stages = 4;
    const interval = window.setInterval(() => {
      setStageIndex((index) => Math.min(index + 1, stages - 1));
    }, 280);

    const inputMemo = useMasked ? maskedMemo : memo;
    const localInput = {
      type: selectedTemplate.type,
      templateTitle: selectedTemplate.title,
      requiredSections: selectedTemplate.requiredSections,
      schoolName: school.name,
      teacherName: session.name,
      memo: inputMemo,
      sensitivity,
      masked: useMasked,
      chunks: filteredChunks,
      sources: filteredSources,
    };
    let fallbackUsed = false;
    try {
      const status = await getAiStatus();
      const remoteAvailable = (settings.aiProvider ?? 'auto') !== 'local' && status.configured;
      let result: GeneratedDraft | null = null;
      let tokensIn = 0;
      let tokensOut = 0;
      let model = 'local-rule-v1';

      if (remoteAvailable) {
        try {
          const evidence = buildEvidence(`${selectedTemplate.title} ${inputMemo}`, filteredChunks, filteredSources, 6);
          const remote = await generateDraftRemote({
            type: selectedTemplate.type,
            templateTitle: selectedTemplate.title,
            requiredSections: selectedTemplate.requiredSections,
            schoolName: school.name,
            teacherName: sensitivity === 'yellow' ? undefined : session.name,
            memo: inputMemo,
            sensitivity,
            evidence,
          });
          result = remote.data;
          tokensIn = remote.usage.tokensIn;
          tokensOut = remote.usage.tokensOut;
          model = remote.model;
        } catch (remoteError) {
          if (remoteError instanceof RemoteAiError && remoteError.code === 'AI_SENSITIVITY_BLOCKED') {
            throw remoteError;
          }
          fallbackUsed = true;
          showToast({
            tone: 'warn',
            title: remoteFailureTitle(remoteError),
            message: '로컬 엔진으로 초안을 만들었습니다. 초안은 그대로 확인할 수 있습니다.',
          });
        }
      }

      if (!result) {
        result = await generateLocalDraft(localInput);
        const localTokens = estimateDraftTokens(localInput, result.contentMarkdown);
        tokensIn = localTokens.tokensIn;
        tokensOut = localTokens.tokensOut;
      }

      recordAiCall({
        action: 'ai.generate',
        operation: 'docGenerate',
        targetType: 'new-draft',
        targetTitle: result.title,
        tokensIn,
        tokensOut,
        costUsd: 0.005,
        model,
        detail: `민감도 ${sensitivity}${useMasked ? ' · 마스킹 후 생성' : ''} · ${result.citations.length}개 인용${fallbackUsed ? ' · 원격 실패 후 로컬 폴백' : ''}`,
      });
      setGenerated(result);
      setChosenTitle(result.title);
      setChosenTone('formal');
      setPhase('result');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setPhase('details');
      if (err instanceof RemoteAiError && err.code === 'AI_SENSITIVITY_BLOCKED') {
        setError('민감한 내용이 포함되어 AI에 보낼 수 없습니다. 내용을 확인해 주세요.');
      } else {
        setError(
          err instanceof Error && err.message === 'RED_SENSITIVITY'
            ? '빨강 문서는 AI에 보낼 수 없습니다.'
            : '초안을 만들지 못했습니다. 잠시 후 다시 시도해 주세요.',
        );
      }
    } finally {
      window.clearInterval(interval);
    }
  };

  const handleGenerateClick = () => {
    if (!selectedTemplate) {
      setError('템플릿을 선택해 주세요.');
      return;
    }
    if (!canSendToAi(sensitivity)) {
      setError('빨강 문서는 AI에 보낼 수 없습니다. 아래의 "AI 없이 빈 문서로 시작"을 이용해 주세요.');
      return;
    }
    if (quotaExceeded) {
      setError('오늘 AI 사용량을 모두 썼습니다. AI 없이 빈 문서로 시작할 수 있습니다.');
      return;
    }
    if (sensitivity === 'yellow') {
      setMaskedMemo(maskedResult.masked);
      setMaskAccepted(false);
      setMaskOpen(true);
      return;
    }
    void startGeneration(false);
  };

  const createManualDraft = () => {
    if (!selectedTemplate) return;
    const blank = blankGenerated(selectedTemplate);
    const id = createDraft({
      template: selectedTemplate,
      generated: blank,
      memo: sensitivity === 'red' ? '' : memo,
      masked: false,
      sensitivity,
      manual: true,
    });
    navigate(`/doc/${id}`);
  };

  const saveGenerated = () => {
    if (!generated || !selectedTemplate) return;
    const content = chosenTone && generated.toneVariants
      ? replaceTitle(generated.toneVariants.find((tone) => tone.tone === chosenTone)?.body ?? generated.contentMarkdown, chosenTitle)
      : replaceTitle(generated.contentMarkdown, chosenTitle);
    const id = createDraft({
      template: selectedTemplate,
      generated: {
        ...generated,
        title: chosenTitle,
        contentMarkdown: content,
      },
      memo: sensitivity === 'yellow' ? maskedMemo : memo,
      masked: sensitivity === 'yellow',
      sensitivity,
    });
    if (noticeId) {
      const relatedTask = tasks.find((task) => task.sourceNoticeId === noticeId && !task.linkedDraftId);
      if (relatedTask) updateTask(relatedTask.id, { linkedDraftId: id });
    }
    showToast({ tone: 'info', title: '다음 단계는 내용 다듬기입니다', message: '편집기에서 날짜·금액·붙임을 확인하세요.' });
    navigate(`/doc/${id}`);
  };

  const finalContent = useMemo(() => {
    if (!generated) return '';
    const base = generated.toneVariants?.find((tone) => tone.tone === chosenTone)?.body ?? generated.contentMarkdown;
    return replaceTitle(base, chosenTitle || generated.title);
  }, [generated, chosenTone, chosenTitle]);

  const stageLabels = ['규정 자료를 확인하는 중', '목차와 문안을 구성하는 중', '출처와 붙임을 정리하는 중', '예산 합계를 계산하는 중'];

  return (
    <div className="doc-new">
      <div className="wizard-back">
        <Link to="/doc" className="back-link"><ArrowLeft aria-hidden /> 문서실로</Link>
      </div>
      <PageHeader
        eyebrow="문서실 · 새 문서"
        title="세 단계로 초안을 만듭니다"
        description="종류를 고르고, 간단한 메모와 참고 규정을 넣으면 제목 후보·목차·일정·예산·인용·체크리스트를 한 번에 만듭니다."
      />

      <ol className="wizard-steps" aria-label="새 문서 단계">
        {STEPS.map((step, index) => {
          const stepPhase = step.key === 'type' ? phase === 'type' : step.key === 'details' ? phase === 'details' || phase === 'generating' : phase === 'result';
          const done = (step.key === 'type' && phase !== 'type') || (step.key === 'details' && phase === 'result');
          return (
            <li key={step.key} className={stepPhase ? 'is-current' : done ? 'is-done' : ''}>
              <span className="wizard-step-no">{done ? <Check aria-hidden /> : index + 1}</span>
              <span>{step.label}</span>
            </li>
          );
        })}
      </ol>

      {error && (
        <div className="form-error" role="alert">
          <AlertTriangle aria-hidden />
          <p>{error}</p>
        </div>
      )}

      {phase === 'type' && (
        <section className="wizard-panel">
          <div className="wizard-panel-head">
            <div>
              <div className="eyebrow">1단계</div>
              <h2>어떤 문서를 쓸까요?</h2>
              <p>문서 종류에 따라 필수 항목과 HWPX 프리셋이 달라집니다.</p>
            </div>
          </div>
          <div className="type-grid">
            {TYPE_ORDER.map((type) => {
              const meta = DOC_TYPE_META[type];
              const group = templates.filter((template) => template.type === type);
              const selected = selectedType === type;
              return (
                <button
                  key={type}
                  type="button"
                  className={`type-card type-card-${meta.accent} ${selected ? 'is-selected' : ''}`}
                  onClick={() => chooseType(type)}
                  aria-pressed={selected}
                >
                  <span className="type-card-icon"><FileText aria-hidden /></span>
                  <span className="type-card-copy">
                    <strong>{meta.label}</strong>
                    <span>{meta.description}</span>
                    <small>{group.length}개 템플릿 · {group[0]?.requiredSections.length ?? 0}개 필수 항목</small>
                  </span>
                  <span className="type-card-check" aria-hidden>{selected && <CheckCircle2 />}</span>
                </button>
              );
            })}
          </div>
          <div className="wizard-footer">
            <span className="muted">민감도는 메모와 템플릿을 보고 자동으로 추정합니다.</span>
            <Button variant="primary" size="lg" onClick={goDetails} pulse>
              이 유형으로 계속 <ArrowRight aria-hidden />
            </Button>
          </div>
        </section>
      )}

      {phase === 'details' && selectedType && (
        <section className="wizard-panel">
          <div className="wizard-panel-head">
            <div>
              <div className="eyebrow">2단계 · {DOC_TYPE_META[selectedType].label}</div>
              <h2>내용을 알려주세요</h2>
              <p>누가·언제·무엇을·왜 하는지 짧게 적을수록 초안이 좋아집니다. 모르는 값은 비워 두세요.</p>
            </div>
            <button type="button" className="text-link" onClick={() => setPhase('type')}>문서 종류 바꾸기</button>
          </div>

          <div className="details-grid">
            <div className="details-main">
              <div className="form-section">
                <h3>템플릿</h3>
                <div className="template-radio-grid">
                  {templatesForType.map((template) => (
                    <button
                      key={template.id}
                      type="button"
                      className={`template-radio ${templateId === template.id ? 'is-selected' : ''}`}
                      onClick={() => setTemplateId(template.id)}
                      aria-pressed={templateId === template.id}
                    >
                      <span className="template-radio-head">
                        <strong>{template.title}</strong>
                        {templateId === template.id && <CheckCircle2 aria-hidden />}
                      </span>
                      <span>{template.description}</span>
                      <small>{template.requiredSections.join(' · ')}</small>
                    </button>
                  ))}
                </div>
              </div>

              <div className="form-section">
                <Field
                  label="메모"
                  htmlFor="doc-memo"
                  hint="예: 3학년 전체가 12월 18일 국립과천과학관으로 현장체험학습을 갑니다. 버스 2대, 안전 요원 2명, 보험 가입 포함. 학부모 동의서와 결과 보고서까지 챙겨야 합니다."
                  required
                >
                  <Textarea
                    id="doc-memo"
                    value={memo}
                    onChange={(event) => setMemo(event.target.value)}
                    rows={8}
                    placeholder="대상, 일시, 장소, 예산, 안전 계획, 제출 기한을 자유롭게 적어 주세요."
                  />
                </Field>
                <div className="memo-hint-row">
                  <span><Info aria-hidden /> 날짜는 후보로만 반영됩니다. 최종 확정은 선생님이 합니다.</span>
                  <span className="mono">{memo.length.toLocaleString()}자</span>
                </div>
              </div>

              <details className="reference-box">
                <summary>
                  <BookOpen aria-hidden />
                  <span>참고 규정 선택</span>
                  <small>{selectedSources.length}개 자료 · {filteredChunks.length}개 조항</small>
                  <ChevronRight aria-hidden />
                </summary>
                <div className="reference-list">
                  {sources.map((source) => (
                    <Checkbox
                      key={source.id}
                      checked={selectedSources.includes(source.id)}
                      onChange={(checked) =>
                        setSelectedSources((current) =>
                          checked ? [...current, source.id] : current.filter((id) => id !== source.id),
                        )
                      }
                      label={source.title}
                      description={`${source.publisher} · ${source.chunkCount}개 조항${source.effectiveDate ? ` · 시행 ${source.effectiveDate}` : ''}`}
                    />
                  ))}
                </div>
              </details>
            </div>

            <aside className="details-side">
              <div className={`sensitivity-box sensitivity-box-${sensitivity}`}>
                <div className="sensitivity-box-head">
                  <SensitivityBadge level={sensitivity} />
                  {sensitivityOverride && <button type="button" className="text-link" onClick={() => setSensitivityOverride(null)}>자동 추정으로</button>}
                </div>
                <p>{SENSITIVITY_META[sensitivity].description}</p>
                <div className="sensitivity-reasons">
                  {assessment.reasons.length ? (
                    assessment.reasons.map((reason) => <Badge key={reason} tone={sensitivity === 'red' ? 'danger' : 'warn'}>{reason}</Badge>)
                  ) : (
                    <span className="muted small">뚜렷한 개인정보 신호를 찾지 못했습니다.</span>
                  )}
                </div>
                <div className="sensitivity-choice" role="group" aria-label="민감도 직접 변경">
                  {(['green', 'yellow', 'red'] as Sensitivity[]).map((level) => (
                    <button
                      key={level}
                      type="button"
                      className={sensitivity === level ? 'is-active' : ''}
                      onClick={() => setSensitivityOverride(level)}
                    >
                      {SENSITIVITY_META[level].short}
                    </button>
                  ))}
                </div>
                {sensitivity === 'red' && (
                  <div className="sensitivity-red-note">
                    <LockKeyhole aria-hidden />
                    <p>빨강 문서는 AI로 보내지 않습니다. 빈 문서를 만들어 직접 작성할 수 있습니다.</p>
                  </div>
                )}
                {sensitivity === 'yellow' && (
                  <details className="mask-inline">
                    <summary>마스킹 미리보기</summary>
                    <div className="mask-counts">
                      {maskedResult.items.length ? maskedResult.items.map((item) => (
                        <Badge key={item.type} tone="warn">{item.type} {item.count}건</Badge>
                      )) : <span className="muted small">마스킹할 항목을 찾지 못했습니다.</span>}
                    </div>
                    <pre className="mask-preview-text">{maskedResult.masked.slice(0, 500) || '메모를 입력하면 미리보기가 표시됩니다.'}</pre>
                  </details>
                )}
              </div>

              <div className="quota-box">
                <div className="quota-head">
                  <span>오늘 AI 사용</span>
                  <strong>{usageCount} / {settings.dailyAiQuota}</strong>
                </div>
                <div className="quota-track"><span style={{ width: `${Math.min(100, (usageCount / settings.dailyAiQuota) * 100)}%` }} /></div>
                <p>{quotaExceeded ? '오늘 한도를 모두 사용했습니다.' : '파일럿 기준 교사 1명 하루 40회입니다.'}</p>
              </div>

              <div className="ai-what-box">
                <Sparkles aria-hidden />
                <strong>AI가 만드는 것</strong>
                <ul>
                  <li>제목 후보 3개와 목차</li>
                  <li>공문서 문안, 일정, 붙임 목록</li>
                  <li>누락 체크리스트와 규정 인용</li>
                </ul>
                <strong>AI가 하지 않는 것</strong>
                <ul>
                  <li>금액 합계 계산 (코드가 계산)</li>
                  <li>날짜 확정, 최종 결재 문구</li>
                  <li>규정에 없는 내용 단정</li>
                </ul>
              </div>

              <div className="details-actions">
                <Button variant="primary" size="lg" className="btn-pulse" onClick={handleGenerateClick} disabled={sensitivity === 'red' || quotaExceeded}>
                  <Sparkles aria-hidden /> AI 초안 만들기
                </Button>
                <Button variant="ghost" onClick={createManualDraft}>
                  AI 없이 빈 문서로 시작
                </Button>
              </div>
            </aside>
          </div>
        </section>
      )}

      {phase === 'generating' && (
        <section className="wizard-panel generating-panel">
          <div className="generating-orb" aria-hidden>
            <Loader2 className="spin" />
            <Sparkles />
          </div>
          <div className="eyebrow">AI 초안 작성 중</div>
          <h2>{stageLabels[stageIndex]}</h2>
          <p>초안이 완성되면 제목 후보와 함께 보여 드립니다. 잠시만 기다려 주세요.</p>
          <div className="generating-stages">
            {stageLabels.map((label, index) => (
              <div key={label} className={index < stageIndex ? 'is-done' : index === stageIndex ? 'is-active' : ''}>
                <span>{index < stageIndex ? <Check aria-hidden /> : index === stageIndex ? <Loader2 className="spin" aria-hidden /> : index + 1}</span>
                <p>{label}</p>
              </div>
            ))}
          </div>
          {sensitivity === 'yellow' && (
            <Badge tone="warn"><ShieldCheck aria-hidden /> 마스킹된 메모만 전송했습니다</Badge>
          )}
        </section>
      )}

      {phase === 'result' && generated && selectedTemplate && (
        <section className="wizard-panel result-panel">
          <div className="wizard-panel-head">
            <div>
              <div className="eyebrow">3단계 · AI 초안</div>
              <h2>초안이 준비되었습니다</h2>
              <p>제목을 고르고 내용을 확인한 뒤 문서실로 가져가세요. 오른쪽의 확인 사항을 먼저 읽어 주세요.</p>
            </div>
            <div className="result-head-actions">
              <Button variant="ghost" onClick={() => setPhase('details')}><ArrowLeft aria-hidden /> 내용 수정</Button>
              <Button variant="primary" pulse onClick={saveGenerated}>
                이 초안으로 문서 열기 <ArrowRight aria-hidden />
              </Button>
            </div>
          </div>

          <div className="result-grid">
            <div className="result-main">
              <div className="title-options">
                <h3>제목 후보</h3>
                {generated.titleOptions.map((title, index) => (
                  <label key={title} className={`title-option ${chosenTitle === title ? 'is-selected' : ''}`}>
                    <input type="radio" name="title" checked={chosenTitle === title} onChange={() => setChosenTitle(title)} />
                    <span className="title-option-no">{index + 1}</span>
                    <span>{title}</span>
                    {chosenTitle === title && <CheckCircle2 aria-hidden />}
                  </label>
                ))}
              </div>

              {generated.toneVariants && (
                <div className="tone-picker">
                  <h3>어조 선택</h3>
                  <div className="segmented" role="group" aria-label="가정통신문 어조">
                    {generated.toneVariants.map((tone) => (
                      <button
                        key={tone.tone}
                        type="button"
                        className={chosenTone === tone.tone ? 'is-active' : ''}
                        onClick={() => setChosenTone(tone.tone)}
                      >
                        {tone.label}
                      </button>
                    ))}
                  </div>
                  <p>같은 내용을 정중한·간결한·친근한 어조로 비교해 고를 수 있습니다.</p>
                </div>
              )}

              <div className="result-preview">
                <div className="result-preview-head">
                  <h3>문서 미리보기</h3>
                  <span className="mono">{finalContent.length.toLocaleString()}자</span>
                </div>
                <div className="doc-preview" dangerouslySetInnerHTML={{ __html: renderMarkdown(finalContent) }} />
              </div>
            </div>

            <aside className="result-side">
              <div className="result-stat-grid">
                <div><span>예상 인용</span><strong>{generated.citations.length}</strong><small>출처 포함</small></div>
                <div><span>일정</span><strong>{generated.schedule.length}</strong><small>항목</small></div>
                <div><span>예산</span><strong>{generated.budget.length}</strong><small>항목</small></div>
                <div><span>체크</span><strong>{generated.checklist.length}</strong><small>확인 항목</small></div>
              </div>

              {generated.budget.length > 0 && (
                <div className="result-block">
                  <h3>예산 합계 <Badge tone="success">코드 계산</Badge></h3>
                  <p className="budget-total">{formatWon(sumBudget(generated.budget))}</p>
                  <span className="muted small">{budgetSummaryLine(generated.budget)}</span>
                  <ul className="mini-list">
                    {generated.budget.map((item) => (
                      <li key={item.item}><span>{item.item}</span><span className="mono">{formatWon(item.amount)}</span></li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="result-block">
                <h3>규정 인용 <Badge tone={generated.citations.length ? 'success' : 'muted'}>{generated.citations.length}</Badge></h3>
                {generated.citations.length ? (
                  <div className="result-citations">
                    {generated.citations.map((citation) => (
                      <div key={`${citation.sourceId}-${citation.clause}`} className="result-citation">
                        <Quote aria-hidden />
                        <div>
                          <strong>{citation.title}{citation.clause ? ` ${citation.clause}` : ''}</strong>
                          <p>{citation.quote}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="muted small">선택한 자료에서 직접 인용할 조항을 찾지 못했습니다. 규정 레이더에서 따로 확인하세요.</p>
                )}
              </div>

              <div className="result-block">
                <h3>확인 체크리스트</h3>
                <ul className="result-checklist">
                  {generated.checklist.map((item) => (
                    <li key={item.id}>
                      <span className="result-check-box" aria-hidden />
                      <span>{item.label}</span>
                      {item.required && <Badge tone="muted">필수</Badge>}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="result-notes">
                <h3><Info aria-hidden /> 확인할 점</h3>
                <ul>
                  {generated.notes.map((note) => <li key={note}>{note}</li>)}
                </ul>
              </div>

              <div className="result-save-card">
                <strong>문서실로 가져갈 준비가 되었나요?</strong>
                <p>저장하면 자동 저장 편집기로 이동합니다. 예산·날짜·붙임을 원문과 대조하세요.</p>
                <Button variant="primary" pulse onClick={saveGenerated}>이 초안으로 문서 열기 <ArrowRight aria-hidden /></Button>
              </div>
            </aside>
          </div>
        </section>
      )}

      <Modal
        open={maskOpen}
        onClose={() => setMaskOpen(false)}
        title="AI에 보내기 전 마스킹 확인"
        description="노랑 등급 문서입니다. 이름·연락처·학번을 가린 내용만 AI에 전송합니다."
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setMaskOpen(false)}>취소</Button>
            <Button
              variant="primary"
              disabled={!maskAccepted}
              onClick={() => startGeneration(true)}
              pulse
            >
              마스킹 확인 · 초안 만들기
            </Button>
          </>
        }
      >
        <div className="mask-modal">
          <div className="mask-summary">
            {maskedResult.items.length ? maskedResult.items.map((item) => (
              <Badge key={item.type} tone="warn">{item.type} {item.count}건 마스킹</Badge>
            )) : <Badge tone="muted">자동으로 찾은 개인정보가 없습니다</Badge>}
            <Badge tone="success">원본은 AI로 전송하지 않음</Badge>
          </div>
          <div className="mask-compare">
            <div>
              <h3>원본 메모</h3>
              <pre>{memo || '(메모 없음)'}</pre>
            </div>
            <div className="mask-after">
              <h3>AI에 보낼 내용</h3>
              <pre>{maskedResult.masked || '(메모 없음)'}</pre>
            </div>
          </div>
          <label className="mask-accept">
            <input type="checkbox" checked={maskAccepted} onChange={(event) => setMaskAccepted(event.target.checked)} />
            <span>
              <strong>마스킹 결과를 확인했습니다.</strong>
              <small>위 내용으로 AI 초안을 만들고, 원본은 저장하지 않습니다.</small>
            </span>
          </label>
          {maskedResult.items.length === 0 && (
            <div className="mask-no-items">
              <AlertTriangle aria-hidden />
              <p>자동 마스킹이 개인정보를 찾지 못했습니다. 메모에 학생 이름이 있다면 지우거나 `홍○○`으로 바꾼 뒤 진행하세요.</p>
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
}

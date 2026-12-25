import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Database,
  Download,
  ExternalLink,
  FileCheck2,
  FileText,
  History,
  Info,
  KeyRound,
  LockKeyhole,
  RotateCcw,
  Settings as SettingsIcon,
  ShieldCheck,
  Sparkles,
  Trash2,
  Users,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { UpdateLogModal } from '../components/UpdateLogModal';
import {
  Badge,
  Button,
  DataRow,
  Field,
  Input,
  Modal,
  PageHeader,
  Panel,
  ProgressBar,
  Select,
  SensitivityBadge,
  Tabs,
  TabList,
  Tab,
  TabPanel,
  Textarea,
} from '../components/ui';
import { AI_OPERATION_META, AUDIT_ACTION_META, DOC_TYPE_META, ROLE_META, SENSITIVITY_META } from '../lib/constants';
import { formatKoreanDate, formatShortKorean, todayISO } from '../lib/dates';
import { formatCurrencyUSD, downloadBlob, safeFilename } from '../lib/utils';
import { firstUpdateDate, updateLogSections } from '../lib/updatelog';
import { useAppStore } from '../store/useAppStore';
import { useAiStatus } from '../lib/ai/useAiStatus';
import { clearGeminiKey, getGeminiKey, isValidGeminiKeyFormat, maskGeminiKey, setGeminiKey } from '../lib/ai/byok';
import { getAiStatus, RemoteAiError, verifyGeminiApiKey } from '../lib/ai/remote';
import type { AiUsageRecord, AppSettings, Role } from '../types';

type SettingsTab = 'school' | 'templates' | 'usage' | 'audit' | 'data';

export default function Settings() {
  const session = useAppStore((state) => state.session)!;
  const school = useAppStore((state) => state.school);
  const members = useAppStore((state) => state.members);
  const templates = useAppStore((state) => state.templates);
  const formTemplates = useAppStore((state) => state.formTemplates);
  const sources = useAppStore((state) => state.sources);
  const drafts = useAppStore((state) => state.drafts);
  const tasks = useAppStore((state) => state.tasks);
  const notices = useAppStore((state) => state.notices);
  const queries = useAppStore((state) => state.policyQueries);
  const chunks = useAppStore((state) => state.chunks);
  const auditLogs = useAppStore((state) => state.auditLogs);
  const usage = useAppStore((state) => state.usage);
  const settings = useAppStore((state) => state.settings);
  const affiliation = useAppStore((state) => state.affiliation);
  const workspaceSchool = useAppStore((state) => state.workspaceSchool);
  const updateSchool = useAppStore((state) => state.updateSchool);
  const setMyAffiliation = useAppStore((state) => state.setMyAffiliation);
  const updateMemberRole = useAppStore((state) => state.updateMemberRole);
  const updateSettings = useAppStore((state) => state.updateSettings);
  const resetWorkspace = useAppStore((state) => state.resetWorkspace);
  const showToast = useAppStore((state) => state.showToast);
  const navigate = useNavigate();

  const [tab, setTab] = useState<SettingsTab>('school');
  const [mySchoolName, setMySchoolName] = useState(affiliation.schoolName);
  const [myDistrict, setMyDistrict] = useState(affiliation.district);
  const [workspaceName, setWorkspaceName] = useState(workspaceSchool.name);
  const [workspaceDistrict, setWorkspaceDistrict] = useState(workspaceSchool.district);
  const myDirty = useRef(false);
  const workspaceDirty = useRef(false);
  const [auditFilter, setAuditFilter] = useState('all');
  const [auditSearch, setAuditSearch] = useState('');
  const [resetOpen, setResetOpen] = useState(false);
  const [updateOpen, setUpdateOpen] = useState(false);
  const [quota, setQuota] = useState(settings.dailyAiQuota);
  const [retention, setRetention] = useState(settings.retentionYears);
  const aiStatus = useAiStatus();
  const [geminiKeyInput, setGeminiKeyInput] = useState('');
  const [showGeminiKey, setShowGeminiKey] = useState(false);
  const [replaceKeyOpen, setReplaceKeyOpen] = useState(false);
  const [savingKey, setSavingKey] = useState(false);
  const [verifyingKey, setVerifyingKey] = useState(false);
  const [keyFeedback, setKeyFeedback] = useState<{ tone: 'success' | 'danger' | 'info'; message: string } | null>(null);

  useEffect(() => {
    setGeminiKeyInput('');
    setShowGeminiKey(false);
    setReplaceKeyOpen(false);
    setKeyFeedback(null);
  }, [session.uid]);

  useEffect(() => {
    if (myDirty.current) return;
    setMySchoolName(affiliation.schoolName);
    setMyDistrict(affiliation.district);
  }, [affiliation.schoolName, affiliation.district]);

  useEffect(() => {
    if (workspaceDirty.current) return;
    setWorkspaceName(workspaceSchool.name);
    setWorkspaceDistrict(workspaceSchool.district);
  }, [workspaceSchool.name, workspaceSchool.district]);

  const aiProvider = settings.aiProvider ?? 'auto';
  const remoteActive = aiProvider !== 'local' && aiStatus.configured;
  const storedGeminiKey = getGeminiKey(session.uid);
  const hasStoredKey = Boolean(storedGeminiKey);
  const statusDescription = !aiStatus.serverAvailable
    ? 'AI 서버를 사용할 수 없어 로컬 규칙 엔진으로 동작합니다.'
    : !hasStoredKey
      ? `아직 Gemini API 키가 연결되지 않았습니다. 키를 연결하면 ${aiStatus.model} 모델로 문서 초안·규정 답변·공지 추출·브리핑을 처리합니다.`
      : aiProvider === 'local'
        ? 'Gemini API 키가 연결되어 있지만 지금은 로컬만 사용하도록 설정되어 있습니다.'
        : '내 Gemini API 키로 원격 AI를 사용합니다. 요청할 때만 키가 서버를 거쳐 Gemini로 전달되며 서버에 보관하지 않습니다.';

  const isAdmin = session.role === 'admin';
  const canViewSchool = session.role !== 'teacher';
  const canViewAudit = session.role !== 'teacher';
  const scopedUsage = session.role === 'teacher' ? usage.filter((item) => item.uid === session.uid) : usage;
  const scopedAudit = session.role === 'teacher' ? [] : auditLogs;
  const todayUsage = scopedUsage.filter((item) => item.date === todayISO());
  const myTodayUsage = usage.filter((item) => item.date === todayISO() && item.uid === session.uid);
  const totalCost = scopedUsage.reduce((sum, item) => sum + item.costUsd, 0);
  const totalTokens = scopedUsage.reduce((sum, item) => sum + item.tokensIn + item.tokensOut, 0);
  const filteredAudit = useMemo(() => {
    const query = auditSearch.trim().toLowerCase();
    return scopedAudit
      .filter((log) => auditFilter === 'all' || log.action === auditFilter)
      .filter((log) => !query || `${log.actorName} ${log.targetTitle ?? ''} ${log.detail ?? ''}`.toLowerCase().includes(query))
      .slice(0, 80);
  }, [scopedAudit, auditFilter, auditSearch]);
  const usageByOperation = useMemo(() => {
    const map = new Map<string, AiUsageRecord[]>();
    for (const record of scopedUsage) {
      const list = map.get(record.operation) ?? [];
      list.push(record);
      map.set(record.operation, list);
    }
    return [...map.entries()].sort((a, b) => b[1].length - a[1].length);
  }, [scopedUsage]);
  const maxOperationCount = Math.max(1, ...usageByOperation.map(([, records]) => records.length));

  const exportBackup = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      app: 'school-work-desk',
      version: '0.1.0',
      school: { name: school.name, district: school.district },
      affiliation,
      workspaceSchool,
      members,
      templates,
      formTemplates,
      sources,
      chunks,
      drafts,
      policyQueries: queries,
      notices,
      tasks,
      auditLogs,
      usage,
      settings,
    };
    const filename = safeFilename(`학교업무데스크_백업_${todayISO()}.json`);
    downloadBlob(filename, new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }));
    showToast({ tone: 'success', title: '백업 파일을 내려받았습니다', message: '민감한 데이터가 포함될 수 있으니 안전하게 보관하세요.' });
  };

  const saveMyAffiliation = (nextInput?: { schoolName: string; district: string }) => {
    const next = nextInput ?? { schoolName: mySchoolName.trim(), district: myDistrict.trim() };
    setMyAffiliation(next);
    setMySchoolName(next.schoolName);
    setMyDistrict(next.district);
    myDirty.current = false;
    showToast({
      tone: 'success',
      title: next.schoolName || next.district ? '내 소속을 저장했습니다' : '학교 기본 정보를 사용합니다',
      message: '이 브라우저에 저장되어 내 화면과 문서 머리말에 적용됩니다.',
    });
  };

  const clearMyAffiliation = () => {
    setMySchoolName('');
    setMyDistrict('');
    saveMyAffiliation({ schoolName: '', district: '' });
  };

  const saveSchool = () => {
    const next = {
      name: workspaceName.trim() || workspaceSchool.name,
      district: workspaceDistrict.trim() || workspaceSchool.district,
    };
    updateSchool(next);
    setWorkspaceName(next.name);
    setWorkspaceDistrict(next.district);
    workspaceDirty.current = false;
    showToast({
      tone: 'success',
      title: '학교 기본 정보를 저장했습니다',
      message: '내 소속을 등록하지 않은 경우 이 기본 정보가 표시됩니다.',
    });
  };

  const saveGeminiKey = async () => {
    const candidate = geminiKeyInput.trim();
    if (!isValidGeminiKeyFormat(candidate)) {
      setKeyFeedback({
        tone: 'danger',
        message: 'Gemini API 키 형식을 확인해 주세요. Google AI Studio에서 발급한 키를 붙여넣어 주세요.',
      });
      return;
    }
    setSavingKey(true);
    setKeyFeedback(null);
    try {
      const verified = await verifyGeminiApiKey(candidate);
      setGeminiKey(session.uid, candidate);
      await getAiStatus(true);
      setGeminiKeyInput('');
      setShowGeminiKey(false);
      setReplaceKeyOpen(false);
      setKeyFeedback({ tone: 'success', message: `Gemini API 키를 연결하고 사용 가능 여부를 확인했습니다. (${verified.model})` });
      showToast({ tone: 'success', title: 'Gemini API 키를 연결했습니다', message: '이제 내 키로 원격 AI를 사용합니다.' });
    } catch (err) {
      if (
        err instanceof RemoteAiError &&
        ['AI_AUTH', 'AI_KEY_INVALID', 'AI_MODEL_UNAVAILABLE', 'AI_KEY_REQUIRED'].includes(err.code)
      ) {
        setKeyFeedback({ tone: 'danger', message: err.message });
      } else {
        setGeminiKey(session.uid, candidate);
        setGeminiKeyInput('');
        setReplaceKeyOpen(false);
        setKeyFeedback({
          tone: 'info',
          message: '키를 이 브라우저에 저장했습니다. 다만 지금은 연결 확인을 마치지 못했습니다. 잠시 후 "연결 확인"을 다시 눌러 주세요.',
        });
        showToast({
          tone: 'warn',
          title: '키를 저장했지만 연결 확인은 보류되었습니다',
          message: err instanceof Error ? err.message : '잠시 후 다시 확인해 주세요.',
        });
      }
    } finally {
      setSavingKey(false);
    }
  };

  const verifyStoredKey = async () => {
    if (!storedGeminiKey) return;
    setVerifyingKey(true);
    setKeyFeedback(null);
    try {
      const verified = await verifyGeminiApiKey(storedGeminiKey);
      await getAiStatus(true);
      setKeyFeedback({ tone: 'success', message: `연결 확인 완료 · ${verified.model} 모델을 사용할 수 있습니다.` });
    } catch (err) {
      setKeyFeedback({
        tone: 'danger',
        message: err instanceof Error ? err.message : '연결을 확인하지 못했습니다.',
      });
    } finally {
      setVerifyingKey(false);
    }
  };

  const disconnectGeminiKey = () => {
    clearGeminiKey(session.uid);
    setGeminiKeyInput('');
    setShowGeminiKey(false);
    setReplaceKeyOpen(false);
    setKeyFeedback({ tone: 'info', message: 'Gemini API 키 연결을 해제했습니다. 이제 로컬 규칙 엔진으로 동작합니다.' });
    showToast({ tone: 'info', title: 'Gemini API 키 연결을 해제했습니다', message: '이 브라우저에서 내 키를 삭제했습니다.' });
  };

  const dataSummary = [
    { label: '문서 초안', count: drafts.length, icon: FileText },
    { label: 'HWPX 양식', count: formTemplates.length, icon: FileCheck2 },
    { label: '규정 자료', count: sources.length, icon: ShieldCheck },
    { label: '검색 조항', count: chunks.length, icon: Database },
    { label: '공지', count: notices.length, icon: History },
    { label: '업무', count: tasks.length, icon: CheckCircle2 },
    { label: '규정 질문', count: queries.length, icon: Sparkles },
  ];

  return (
    <div className="settings-page">
      <PageHeader
        eyebrow="설정 · 감사"
        title="학교 workspace 설정"
        description="내 소속, 학교 기본 정보, 멤버 역할, AI 사용량, 감사 로그를 확인합니다. 모든 데이터는 이 브라우저에 저장됩니다."
        actions={<Badge tone="teal"><Sparkles aria-hidden /> 로컬 파일럿 v0.1</Badge>}
      />

      <Tabs value={tab} onChange={(value) => setTab(value as SettingsTab)}>
        <TabList label="설정 탭">
          <Tab value="school"><Users aria-hidden /> 학교·멤버</Tab>
          <Tab value="templates" count={templates.length}><FileText aria-hidden /> 템플릿</Tab>
          <Tab value="usage" count={todayUsage.length}><BarChart3 aria-hidden /> AI 사용량</Tab>
          <Tab value="audit" count={canViewAudit ? auditLogs.length : undefined}><History aria-hidden /> 감사 로그</Tab>
          <Tab value="data"><Database aria-hidden /> 데이터·정보</Tab>
        </TabList>

      <TabPanel value="school">
        <div className="settings-grid">
          <Panel title="내 소속" subtitle="내 화면과 문서 머리말에 표시할 학교·교육지원청입니다.">
            <Field label="학교 이름" htmlFor="settings-my-school-name" hint="비워 두면 아래 학교 기본 정보가 표시됩니다.">
              <Input
                id="settings-my-school-name"
                value={mySchoolName}
                onChange={(event) => {
                  myDirty.current = true;
                  setMySchoolName(event.target.value);
                }}
                placeholder={workspaceSchool.name}
              />
            </Field>
            <Field label="교육지원청" htmlFor="settings-my-district">
              <Input
                id="settings-my-district"
                value={myDistrict}
                onChange={(event) => {
                  myDirty.current = true;
                  setMyDistrict(event.target.value);
                }}
                placeholder={workspaceSchool.district}
              />
            </Field>
            <div className="form-inline-actions">
              <Button variant="secondary" onClick={() => saveMyAffiliation()}>
                내 소속 저장
              </Button>
              {(mySchoolName || myDistrict || affiliation.schoolName || affiliation.district) && (
                <Button variant="ghost" onClick={clearMyAffiliation}>
                  학교 기본 정보 사용
                </Button>
              )}
            </div>
            <p className="settings-sync-note">
              <Info aria-hidden />
              현재 표시: <strong>{school.name}</strong> · {school.district}
            </p>
            <p className="settings-sync-note">
              <Database aria-hidden />
              이 브라우저에 저장되어 내 화면과 문서 머리말에 적용됩니다.
            </p>

            {isAdmin && (
              <>
                <div className="settings-divider" />
                <div className="settings-subhead">
                  <strong>학교 기본 정보</strong>
                  <Badge tone="navy">관리자</Badge>
                </div>
                <p className="settings-sync-note">소속을 등록하지 않은 경우 이 기본 정보가 표시됩니다.</p>
                <Field label="기본 학교 이름" htmlFor="settings-workspace-name">
                  <Input
                    id="settings-workspace-name"
                    value={workspaceName}
                    onChange={(event) => {
                      workspaceDirty.current = true;
                      setWorkspaceName(event.target.value);
                    }}
                  />
                </Field>
                <Field label="기본 교육지원청" htmlFor="settings-workspace-district">
                  <Input
                    id="settings-workspace-district"
                    value={workspaceDistrict}
                    onChange={(event) => {
                      workspaceDirty.current = true;
                      setWorkspaceDistrict(event.target.value);
                    }}
                  />
                </Field>
                <div className="form-inline-actions">
                  <Button variant="secondary" onClick={() => saveSchool()}>
                    학교 기본 정보 저장
                  </Button>
                </div>
                <p className="settings-sync-note">
                  <Database aria-hidden />
                  이 브라우저에 저장되어 기본 학교 정보로 적용됩니다.
                </p>
              </>
            )}

            <dl className="info-dl settings-dl">
              <div><dt>학교 ID</dt><dd className="mono">{school.id}</dd></div>
              <div><dt>workspace 시작</dt><dd>{formatShortKorean(school.createdAt.slice(0, 10))}</dd></div>
              <div><dt>현재 사용자</dt><dd>{session.name} · {ROLE_META[session.role].label}</dd></div>
              <div><dt>AI 모드</dt><dd>{remoteActive ? `원격 AI · ${aiStatus.model}` : '로컬 규칙 엔진'}</dd></div>
            </dl>
          </Panel>

          <Panel title="멤버와 역할" subtitle="교사는 자기 문서, 부장·행정은 학교 전체, 관리자는 멤버·자료·감사를 관리합니다.">
            <div className="member-table" role="table" aria-label="멤버 목록">
              <div className="member-table-head" role="row">
                <span role="columnheader">멤버</span>
                <span role="columnheader">부서</span>
                <span role="columnheader">역할</span>
                <span role="columnheader">문서</span>
              </div>
              {members.map((member) => (
                <div key={member.uid} className="member-row" role="row">
                  <span className="member-cell" role="cell">
                    <span className="avatar avatar-sm">{member.displayName.slice(0, 1)}</span>
                    <span>
                      <strong>{member.displayName}{member.uid === session.uid && <Badge tone="muted">나</Badge>}</strong>
                      <small>{member.email ?? '이메일 미등록'}</small>
                    </span>
                  </span>
                  <span role="cell">{member.department}</span>
                  <span role="cell">
                    {isAdmin && member.uid !== session.uid ? (
                      <Select value={member.role} onChange={(event) => updateMemberRole(member.uid, event.target.value as Role)} aria-label={`${member.displayName} 역할`}>
                        <option value="teacher">교사</option>
                        <option value="staff">부장·행정</option>
                        <option value="admin">관리자</option>
                      </Select>
                    ) : (
                      <Badge tone={member.role === 'admin' ? 'navy' : member.role === 'staff' ? 'teal' : 'muted'}>{ROLE_META[member.role].label}</Badge>
                    )}
                  </span>
                  <span role="cell" className="mono">{drafts.filter((draft) => draft.authorUid === member.uid).length}개</span>
                </div>
              ))}
            </div>
            <div className="settings-note"><Info aria-hidden /> 학교·멤버 정보는 이 브라우저에 저장되며, 로그인 없이 바로 사용할 수 있습니다.</div>
          </Panel>
        </div>

        <div className="settings-grid settings-grid-2">
          <Panel title="역할 권한" subtitle="현재 파일럿 기준입니다.">
            <div className="role-cards">
              {Object.entries(ROLE_META).map(([key, meta]) => (
                <div key={key} className="role-card">
                  <Badge tone={key === 'admin' ? 'navy' : key === 'staff' ? 'teal' : 'muted'}>{meta.label}</Badge>
                  <p>{meta.description}</p>
                </div>
              ))}
            </div>
          </Panel>
          <Panel title="스마트폰·태블릿" subtitle="교사 화면 기준입니다.">
            <div className="settings-options">
              <span>글자 크기</span>
              <div className="segmented" role="group" aria-label="글자 크기">
                {[100, 115, 130].map((scale) => (
                  <button
                    key={scale}
                    type="button"
                    className={settings.fontScale === scale ? 'is-active' : ''}
                    onClick={() => updateSettings({ fontScale: scale as AppSettings['fontScale'] })}
                  >
                    {scale}%
                  </button>
                ))}
              </div>
            </div>
            <p className="muted small">문서 편집은 PC 우선입니다. 태블릿에서는 미리보기와 확인 위주로 사용하세요.</p>
          </Panel>
        </div>
      </TabPanel>

      <TabPanel value="templates">
        <Panel title="문서 템플릿" subtitle="필수 항목과 HWPX 프리셋을 확인합니다." actions={<Link to="/doc/templates" className="text-link">템플릿 라이브러리 <ArrowRight aria-hidden /></Link>}>
          <div className="settings-template-list">
            {templates.map((template) => (
              <div key={template.id} className="settings-template">
                <span className="template-icon"><FileText aria-hidden /></span>
                <div>
                  <strong>{template.title}</strong>
                  <span>{template.requiredSections.join(' · ')}</span>
                </div>
                <Badge tone="navy">{DOC_TYPE_META[template.type].label}</Badge>
                <Badge tone="muted">HWPX {template.hwpxPreset}</Badge>
                <SensitivityBadge level={template.sensitivity} compact />
              </div>
            ))}
          </div>
        </Panel>
      </TabPanel>

      <TabPanel value="usage">
        <Panel title="AI 연결 (BYOK)" subtitle="각 사용자가 자기 Gemini API 키를 연결해 원격 AI를 사용합니다.">
          <div className="ai-connection">
            <span className={`ai-connection-icon ${remoteActive ? 'is-remote' : 'is-local'}`}><Sparkles aria-hidden /></span>
            <div className="ai-connection-copy">
              <strong>
                {remoteActive
                  ? `원격 AI · ${aiStatus.model} (내 키)`
                  : hasStoredKey && aiProvider === 'local'
                    ? '로컬 규칙 엔진 · 키 연결됨 (로컬만)'
                    : '로컬 규칙 엔진'}
              </strong>
              <span>{statusDescription}</span>
            </div>
            <div className="segmented" role="group" aria-label="AI 연결 방식">
              <button
                type="button"
                className={aiProvider === 'auto' ? 'is-active' : ''}
                onClick={() => updateSettings({ aiProvider: 'auto' })}
              >
                자동 (내 키 우선)
              </button>
              <button
                type="button"
                className={aiProvider === 'local' ? 'is-active' : ''}
                onClick={() => updateSettings({ aiProvider: 'local' })}
              >
                로컬만
              </button>
            </div>
          </div>

          <div className="byok-box">
            {hasStoredKey && !replaceKeyOpen ? (
              <>
                <div className="byok-status">
                  <span className="byok-status-icon"><KeyRound aria-hidden /></span>
                  <div>
                    <strong>연결된 Gemini API 키</strong>
                    <code>{maskGeminiKey(storedGeminiKey)}</code>
                  </div>
                  <Badge tone={remoteActive ? 'navy' : 'muted'}>
                    {remoteActive ? '사용 중' : aiProvider === 'local' ? '로컬만 설정됨' : '연결됨'}
                  </Badge>
                </div>
                <div className="form-inline-actions">
                  <Button variant="secondary" size="sm" loading={verifyingKey} onClick={() => void verifyStoredKey()}>
                    연결 확인
                  </Button>
                  <Button variant="ghost" size="sm" icon={<KeyRound aria-hidden />} onClick={() => setReplaceKeyOpen(true)}>
                    키 변경
                  </Button>
                  <Button variant="ghost" size="sm" icon={<Trash2 aria-hidden />} onClick={disconnectGeminiKey}>
                    연결 해제
                  </Button>
                </div>
              </>
            ) : (
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  void saveGeminiKey();
                }}
              >
                <Field
                  label="Gemini API 키"
                  htmlFor="gemini-api-key"
                  hint={
                    <>
                      Google AI Studio에서 발급한 키를 붙여넣으세요. 키는 이 브라우저의 내 계정에만 저장되며 서버에 보관하지 않습니다.{' '}
                      <a className="byok-link" href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer">
                        Google AI Studio에서 키 발급 <ExternalLink aria-hidden />
                      </a>
                    </>
                  }
                >
                  <div className="byok-input-row">
                    <Input
                      id="gemini-api-key"
                      type={showGeminiKey ? 'text' : 'password'}
                      value={geminiKeyInput}
                      onChange={(event) => setGeminiKeyInput(event.target.value)}
                      placeholder="AIza..."
                      autoComplete="off"
                      spellCheck={false}
                    />
                    <Button variant="ghost" size="sm" onClick={() => setShowGeminiKey((value) => !value)}>
                      {showGeminiKey ? '숨기기' : '보기'}
                    </Button>
                  </div>
                </Field>
                <div className="form-inline-actions">
                  <Button type="submit" variant="primary" loading={savingKey} icon={<KeyRound aria-hidden />}>
                    키 연결하고 확인
                  </Button>
                  {hasStoredKey && (
                    <Button variant="ghost" size="sm" onClick={() => setReplaceKeyOpen(false)}>
                      취소
                    </Button>
                  )}
                </div>
              </form>
            )}
            {keyFeedback && (
              <p className={`byok-feedback is-${keyFeedback.tone}`} role={keyFeedback.tone === 'danger' ? 'alert' : 'status'}>
                {keyFeedback.tone === 'success' ? (
                  <CheckCircle2 aria-hidden />
                ) : keyFeedback.tone === 'danger' ? (
                  <AlertTriangle aria-hidden />
                ) : (
                  <Info aria-hidden />
                )}
                <span>{keyFeedback.message}</span>
              </p>
            )}
          </div>

          <p className="muted small ai-connection-note">
            원격 AI가 응답하지 않으면 로컬 엔진으로 자동 전환됩니다. 빨강 등급 문서는 어느 방식에서도 AI로 보내지 않습니다. Gemini API 사용량·요금은 각자 연결한 Google 계정 기준으로 청구됩니다.
          </p>
          {canViewAudit && (
            <Link to="/quality" className="btn btn-secondary btn-sm">
              <BarChart3 aria-hidden /> 품질·피드백 콘솔 열기
            </Link>
          )}
        </Panel>

        <div className="usage-stat-grid">
          <div className="usage-stat"><span>오늘 호출</span><strong>{todayUsage.length}</strong><small>한도 {settings.dailyAiQuota}회</small></div>
          <div className="usage-stat"><span>전체 호출</span><strong>{scopedUsage.length}</strong><small>기록된 AI 호출</small></div>
          <div className="usage-stat"><span>누적 토큰</span><strong>{totalTokens.toLocaleString()}</strong><small>입력+출력</small></div>
          <div className="usage-stat"><span>추정 비용</span><strong>{formatCurrencyUSD(totalCost)}</strong><small>파일럿 기준</small></div>
        </div>

        <div className="settings-grid settings-grid-2">
          <Panel title="내 오늘 사용량" subtitle={`${session.name} 기준 · 하루 ${settings.dailyAiQuota}회`}>
            <ProgressBar value={myTodayUsage.length} max={settings.dailyAiQuota} tone={myTodayUsage.length >= settings.dailyAiQuota ? 'danger' : 'accent'} label={`${myTodayUsage.length} / ${settings.dailyAiQuota}`} />
            <div className="usage-today-list">
              {myTodayUsage.length ? myTodayUsage.map((record) => (
                <div key={record.id} className="usage-today-row">
                  <span>{AI_OPERATION_META[record.operation]?.label ?? record.operation}</span>
                  <span className="mono">{record.tokensIn + record.tokensOut} 토큰</span>
                  <span className="mono">{formatCurrencyUSD(record.costUsd)}</span>
                </div>
              )) : <p className="muted small">오늘 AI 호출이 없습니다.</p>}
            </div>
          </Panel>

          <Panel title="작업별 사용" subtitle="어떤 기능이 가장 많이 쓰이는지 확인합니다.">
            <div className="operation-bars">
              {usageByOperation.map(([operation, records]) => (
                <div key={operation} className="operation-bar">
                  <span>{AI_OPERATION_META[operation as keyof typeof AI_OPERATION_META]?.label ?? operation}</span>
                  <div className="operation-bar-track"><i style={{ width: `${(records.length / maxOperationCount) * 100}%` }} /></div>
                  <strong>{records.length}</strong>
                </div>
              ))}
              {usageByOperation.length === 0 && <p className="muted small">사용 기록이 없습니다.</p>}
            </div>
          </Panel>
        </div>

        {isAdmin && (
          <Panel title="한도·비용 설정" subtitle="파일럿 운영 기준입니다.">
            <div className="field-row">
              <Field label="교사별 하루 AI 한도" htmlFor="quota-input">
                <Input id="quota-input" type="number" min={5} max={200} value={quota} onChange={(event) => setQuota(Number(event.target.value))} />
              </Field>
              <Field label="문서 초안 보존" htmlFor="retention-input" hint="AI 로그는 90일, 초안은 이 기간을 따릅니다.">
                <Input id="retention-input" type="number" min={1} max={10} value={retention} onChange={(event) => setRetention(Number(event.target.value))} />
              </Field>
            </div>
            <Button variant="secondary" onClick={() => updateSettings({ dailyAiQuota: quota, retentionYears: retention })}>설정 저장</Button>
          </Panel>
        )}

        <Panel title="사용 기록" subtitle="AI 호출·토큰·추정 비용을 남깁니다. 원문 내용은 저장하지 않습니다.">
          <div className="usage-table" role="table" aria-label="AI 사용 기록">
            <div className="usage-table-head" role="row">
              <span role="columnheader">날짜</span><span role="columnheader">작업</span><span role="columnheader">사용자</span><span role="columnheader">토큰</span><span role="columnheader">비용</span>
            </div>
            {scopedUsage.slice(0, 12).map((record) => (
              <div key={record.id} className="usage-table-row" role="row">
                <span className="mono" role="cell">{formatShortKorean(record.date)}</span>
                <span role="cell">{AI_OPERATION_META[record.operation]?.label ?? record.operation}</span>
                <span role="cell">{members.find((member) => member.uid === record.uid)?.displayName ?? '알 수 없음'}</span>
                <span className="mono" role="cell">{(record.tokensIn + record.tokensOut).toLocaleString()}</span>
                <span className="mono" role="cell">{formatCurrencyUSD(record.costUsd)}</span>
              </div>
            ))}
          </div>
        </Panel>
      </TabPanel>

      <TabPanel value="audit">
        {canViewAudit ? (
          <>
            <Panel title="감사 로그" subtitle="누가 언제 무엇을 했는지 남깁니다. 문서 원문과 개인정보는 기록하지 않습니다.">
              <div className="audit-toolbar">
                <Select value={auditFilter} onChange={(event) => setAuditFilter(event.target.value)} aria-label="감사 유형 필터">
                  <option value="all">모든 작업</option>
                  {Object.entries(AUDIT_ACTION_META).map(([key, meta]) => <option key={key} value={key}>{meta.label}</option>)}
                </Select>
                <div className="list-search">
                  <Input value={auditSearch} onChange={(event) => setAuditSearch(event.target.value)} placeholder="사용자·대상 검색" aria-label="감사 로그 검색" />
                </div>
                <span className="muted small">최근 {filteredAudit.length}건 · 전체 {auditLogs.length}건</span>
              </div>
              <div className="audit-table" role="table" aria-label="감사 로그">
                <div className="audit-table-head" role="row">
                  <span role="columnheader">시간</span>
                  <span role="columnheader">사용자</span>
                  <span role="columnheader">작업</span>
                  <span role="columnheader">대상</span>
                  <span role="columnheader">상세</span>
                  <span role="columnheader">토큰</span>
                </div>
                {filteredAudit.map((log) => {
                  const meta = AUDIT_ACTION_META[log.action] ?? { label: log.action, tone: 'muted' };
                  return (
                    <div key={log.id} className="audit-table-row" role="row">
                      <span className="mono" role="cell">{formatKoreanDate(log.createdAt.slice(0, 10))} {log.createdAt.slice(11, 16)}</span>
                      <span role="cell">{log.actorName}</span>
                      <span role="cell"><Badge tone={meta.tone as 'info'}>{meta.label}</Badge></span>
                      <span role="cell">{log.targetTitle ?? log.targetType}</span>
                      <span role="cell" className="audit-detail">{log.detail ?? '-'}</span>
                      <span role="cell" className="mono">{log.tokensIn ? (log.tokensIn + (log.tokensOut ?? 0)).toLocaleString() : '-'}</span>
                    </div>
                  );
                })}
              </div>
              {filteredAudit.length === 0 && <p className="muted">조건에 맞는 로그가 없습니다.</p>}
            </Panel>

            <div className="settings-grid settings-grid-2">
              <Panel title="보존 기준">
                <dl className="info-dl">
                  <div><dt>문서 초안</dt><dd>{settings.retentionYears}년</dd></div>
                  <div><dt>AI 로그</dt><dd>90일</dd></div>
                  <div><dt>감사 로그</dt><dd>1년</dd></div>
                  <div><dt>규정 자료</dt><dd>삭제 전 관리자 확인</dd></div>
                </dl>
              </Panel>
              <Panel title="감사 원칙">
                <ul className="plain-list">
                  <li><CheckCircle2 aria-hidden /> 모든 AI 호출·내보내기를 기록합니다.</li>
                  <li><CheckCircle2 aria-hidden /> 문서 원문과 학생 개인정보는 로그에 남기지 않습니다.</li>
                  <li><CheckCircle2 aria-hidden /> 빨강 문서의 AI 전송 시도는 차단하고 기록합니다.</li>
                  <li><CheckCircle2 aria-hidden /> 감사 로그는 클라이언트에서 수정하지 않습니다. (배포 시 Functions 전용 쓰기)</li>
                </ul>
              </Panel>
            </div>
          </>
        ) : (
          <Panel title="감사 로그">
            <div className="empty-state">
              <LockKeyhole />
              <h3>감사 로그는 부장·행정과 관리자만 볼 수 있습니다</h3>
              <p>교사 계정에서는 자기 문서·질문·업무만 볼 수 있습니다. 역할을 바꾸려면 관리자에게 요청하세요.</p>
            </div>
          </Panel>
        )}
      </TabPanel>

      <TabPanel value="data">
        <div className="settings-grid settings-grid-2">
          <Panel title="로컬 데이터" subtitle="이 브라우저에 저장된 파일럿 데이터입니다.">
            <div className="data-summary-grid">
              {dataSummary.map((item) => (
                <div key={item.label} className="data-summary-item">
                  <item.icon aria-hidden />
                  <span>{item.label}</span>
                  <strong>{item.count}</strong>
                </div>
              ))}
            </div>
            <div className="data-actions">
              <Button variant="secondary" onClick={exportBackup} icon={<Download aria-hidden />}>JSON 백업 내려받기</Button>
              <Button variant="danger" onClick={() => setResetOpen(true)} icon={<RotateCcw aria-hidden />}>workspace 데이터 초기화</Button>
            </div>
            <p className="muted small">백업에는 문서 초안과 규정 자료가 포함됩니다. 개인정보가 있는 파일은 안전하게 보관하세요.</p>
          </Panel>

          <Panel title="정보·업데이트" subtitle="앱 버전과 변경 기록입니다.">
            <dl className="info-dl">
              <div><dt>앱 버전</dt><dd className="mono">0.1.0 (파일럿)</dd></div>
              <div><dt>최초 제작</dt><dd>{firstUpdateDate() ? formatKoreanDate(firstUpdateDate()) : '-'}</dd></div>
              <div><dt>최근 업데이트</dt><dd>{updateLogSections[0] ? formatKoreanDate(updateLogSections[0].date) : '-'}</dd></div>
              <div><dt>데이터 모드</dt><dd>localStorage · 로컬 파일럿</dd></div>
            </dl>
            <Button variant="secondary" className="full-width" onClick={() => setUpdateOpen(true)} icon={<History aria-hidden />}>업데이트 내역 열기</Button>
            <button type="button" className="text-link settings-update-link" onClick={() => setUpdateOpen(true)}>
              {updateLogSections[0]?.items[0] ?? '업데이트 내역을 확인하세요'}
            </button>
          </Panel>
        </div>

        <Panel title="파일럿 로컬 모드 안내" subtitle="배포 전 확인해야 할 경계입니다.">
          <div className="pilot-notes">
            <div><ShieldCheck aria-hidden /><div><strong>민감도 게이트</strong><p>빨강 문서 AI 차단, 노랑 문서 마스킹 확인은 로컬에서도 동일하게 동작합니다.</p></div></div>
            <div><Database aria-hidden /><div><strong>저장 위치</strong><p>현재 데이터는 이 브라우저에만 저장됩니다. Firebase 이전 시 Firestore·Storage·Functions로 옮깁니다.</p></div></div>
            <div><LockKeyhole aria-hidden /><div><strong>AI 키 보호</strong><p>Gemini API key는 이 브라우저에만 저장되고 서버에 보관하지 않습니다. 요청 때만 서버를 거쳐 Gemini로 전달됩니다.</p></div></div>
            <div><Info aria-hidden /><div><strong>HWPX 검증</strong><p>로컬 Node 서버의 kordoc이 실제 .hwpx를 만들고 구조를 검증합니다. 배포 시 같은 파이프라인을 서버로 옮깁니다.</p></div></div>
          </div>
        </Panel>
      </TabPanel>
      </Tabs>

      <UpdateLogModal open={updateOpen} onClose={() => setUpdateOpen(false)} />

      <Modal
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        title="workspace 데이터를 초기화할까요?"
        description="현재 브라우저의 문서·규정·공지·업무·감사 기록이 모두 사라지고, 빈 workspace로 돌아갑니다."
        size="md"
        footer={
          <>
            <Button variant="secondary" onClick={() => setResetOpen(false)}>취소</Button>
            <Button variant="danger" onClick={() => { resetWorkspace(); navigate('/desk'); }}>초기화하고 대시보드로</Button>
          </>
        }
      >
        <div className="reset-warning">
          <AlertTriangle aria-hidden />
          <p>필요한 문서가 있다면 먼저 <strong>JSON 백업</strong>을 내려받으세요.</p>
        </div>
      </Modal>
    </div>
  );
}

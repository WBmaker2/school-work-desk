import {
  AlertTriangle,
  BookMarked,
  CalendarClock,
  ChevronRight,
  FileSearch,
  FileUp,
  Plus,
  Search,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Badge,
  Button,
  Field,
  Input,
  Modal,
  PageHeader,
  Panel,
  Select,
  SensitivityBadge,
  Textarea,
} from '../../components/ui';
import { SOURCE_TYPE_META } from '../../lib/constants';
import { todayISO } from '../../lib/dates';
import { extractTextFromFile } from '../../lib/pdf';
import { truncate } from '../../lib/utils';
import { useAppStore } from '../../store/useAppStore';
import type { Sensitivity, SourceChunk, SourceDocument, SourceType } from '../../types';

interface ChunkDraft {
  heading: string;
  clause?: string;
  text: string;
}

function parseSourceText(text: string): ChunkDraft[] {
  const normalized = text.replace(/\r\n/g, '\n').trim();
  if (!normalized) return [];
  const lines = normalized.split('\n');
  const sections: ChunkDraft[] = [];
  let heading = '';
  let buffer: string[] = [];

  const flush = () => {
    const body = buffer.join('\n').trim();
    if (!body && !heading) return;
    if (body) {
      const clause = (heading.match(/제\s*\d+\s*조(?:\s*제?\s*\d+\s*항)?/) ?? body.match(/제\s*\d+\s*조(?:\s*제?\s*\d+\s*항)?/))?.[0];
      sections.push({
        heading: heading.replace(/^#+\s*/, '').slice(0, 120) || body.slice(0, 48).replace(/\n/g, ' '),
        clause,
        text: body.slice(0, 4000),
      });
    }
    buffer = [];
  };

  const headingPattern = /^(?:#{1,4}\s+.+|제\s*\d+\s*[조장]|제\s*\d+\s*조\s*\(.+\)|[ⅠⅡⅢⅣⅤⅥⅦⅧ]\.|\d+\.\s+\S)/;
  for (const line of lines) {
    const trimmed = line.trim();
    const isClause = /^제\s*\d+\s*[조장]/.test(trimmed);
    if (headingPattern.test(trimmed) && (buffer.join('').trim().length > 20 || isClause)) {
      flush();
      heading = trimmed;
      buffer.push(trimmed);
    } else {
      buffer.push(line);
    }
    if (trimmed === '' && buffer.join('').trim().length > 1000) {
      flush();
      heading = '';
    }
  }
  flush();

  if (!sections.length) {
    const paragraphs = normalized.split(/\n\s*\n/).map((part) => part.trim()).filter(Boolean);
    const merged: ChunkDraft[] = [];
    let current = '';
    for (const paragraph of paragraphs) {
      if ((current + '\n\n' + paragraph).length > 1200 && current) {
        merged.push({ heading: current.slice(0, 50).replace(/\n/g, ' '), text: current });
        current = paragraph;
      } else {
        current = current ? `${current}\n\n${paragraph}` : paragraph;
      }
    }
    if (current) merged.push({ heading: current.slice(0, 50).replace(/\n/g, ' '), text: current });
    return merged;
  }

  return sections.filter((section) => section.text.length > 10);
}

export default function SourceList() {
  const session = useAppStore((state) => state.session)!;
  const sources = useAppStore((state) => state.sources);
  const chunks = useAppStore((state) => state.chunks);
  const addSource = useAppStore((state) => state.addSource);
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<SourceType | 'all'>('all');
  const [addOpen, setAddOpen] = useState(false);
  const [text, setText] = useState('');
  const [title, setTitle] = useState('');
  const [publisher, setPublisher] = useState('');
  const [docNumber, setDocNumber] = useState('');
  const [department, setDepartment] = useState('');
  const [effectiveDate, setEffectiveDate] = useState('');
  const [summary, setSummary] = useState('');
  const [sourceType, setSourceType] = useState<SourceType>('guideline');
  const [sensitivity, setSensitivity] = useState<Sensitivity>('green');
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const isAdmin = session.role === 'admin';

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return sources
      .filter((source) => typeFilter === 'all' || source.type === typeFilter)
      .filter((source) => !query || `${source.title} ${source.publisher} ${source.summary ?? ''} ${source.documentNumber ?? ''}`.toLowerCase().includes(query))
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }, [sources, typeFilter, search]);

  const parsedChunks = useMemo(() => parseSourceText(text), [text]);
  const outdatedCount = sources.filter((source) => source.expiresDate && source.expiresDate < todayISO()).length;

  const resetForm = () => {
    setText('');
    setTitle('');
    setPublisher('');
    setDocNumber('');
    setDepartment('');
    setEffectiveDate('');
    setSummary('');
    setSourceType('guideline');
    setSensitivity('green');
    setError('');
  };

  const handleFile = async (file?: File) => {
    if (!file) return;
    setUploading(true);
    setError('');
    try {
      const extracted = await extractTextFromFile(file);
      setText(extracted);
      if (!title) setTitle(file.name.replace(/\.[^.]+$/, ''));
    } catch (err) {
      setError(err instanceof Error ? err.message : '파일에서 텍스트를 읽지 못했습니다.');
    } finally {
      setUploading(false);
    }
  };

  const save = () => {
    if (!title.trim() || !publisher.trim()) {
      setError('자료명과 발행처를 입력해 주세요.');
      return;
    }
    if (!text.trim()) {
      setError('규정 본문을 입력하거나 파일을 올려 주세요.');
      return;
    }
    const parsed = parseSourceText(text);
    if (!parsed.length) {
      setError('본문에서 검색할 조항을 만들지 못했습니다. 내용을 확인해 주세요.');
      return;
    }
    const document: Omit<SourceDocument, 'id' | 'schoolId' | 'chunkCount' | 'updatedAt'> = {
      type: sourceType,
      title: title.trim(),
      publisher: publisher.trim(),
      documentNumber: docNumber.trim() || undefined,
      effectiveDate: effectiveDate || undefined,
      department: department.trim() || undefined,
      sensitivity,
      pageCount: undefined,
      summary: summary.trim() || undefined,
    };
    const newChunks: Array<Omit<SourceChunk, 'id' | 'sourceId'>> = parsed.map((chunk) => ({
      heading: chunk.heading,
      clause: chunk.clause,
      text: chunk.text,
      keywords: [title.trim(), publisher.trim()],
    }));
    const id = addSource({ document, chunks: newChunks });
    setAddOpen(false);
    resetForm();
    navigate(`/policy/sources/${id}`);
  };

  return (
    <div className="source-list-page">
      <PageHeader
        eyebrow="규정 레이더 · 규정 문서함"
        title="학교의 규정과 지침을 한 곳에"
        description="자료는 조항 단위로 나누어 저장하고, 같은 학교 멤버만 검색할 수 있습니다. 긴 원문은 Storage, 검색 조항은 Firestore로 옮길 수 있는 구조입니다."
        actions={
          isAdmin ? (
            <Button variant="primary" pulse onClick={() => setAddOpen(true)} icon={<Plus aria-hidden />}>자료 추가</Button>
          ) : (
            <Badge tone="muted"><ShieldCheck aria-hidden /> 자료 추가는 관리자만</Badge>
          )
        }
      />

      <div className="stat-strip">
        <div className="stat-item"><span>등록 자료</span><strong>{sources.length}</strong><small>규정·지침·매뉴얼</small></div>
        <div className="stat-item"><span>검색 조항</span><strong>{chunks.length}</strong><small>조항별 색인</small></div>
        <div className="stat-item"><span>시행 중</span><strong>{sources.filter((source) => !source.expiresDate || source.expiresDate >= todayISO()).length}</strong><small>폐기·만료 {outdatedCount}</small></div>
        <div className="stat-item"><span>최근 갱신</span><strong className="stat-date">{sources[0]?.updatedAt.slice(0, 10) ?? '-'}</strong><small>자료 등록 기준</small></div>
      </div>

      <div className="source-toolbar">
        <div className="filter-chips">
          <button type="button" className={typeFilter === 'all' ? 'is-active' : ''} onClick={() => setTypeFilter('all')}>전체 <span>{sources.length}</span></button>
          {Object.entries(SOURCE_TYPE_META).map(([key, meta]) => (
            <button key={key} type="button" className={typeFilter === key ? 'is-active' : ''} onClick={() => setTypeFilter(key as SourceType)}>
              {meta.label} <span>{sources.filter((source) => source.type === key).length}</span>
            </button>
          ))}
        </div>
        <div className="list-search source-search">
          <Search aria-hidden />
          <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="자료명, 발행처, 문서번호 검색" aria-label="규정 자료 검색" />
        </div>
      </div>

      <div className="source-card-grid">
        {filtered.map((source) => {
          const expired = source.expiresDate ? source.expiresDate < todayISO() : false;
          return (
            <Link key={source.id} to={`/policy/sources/${source.id}`} className={`source-card source-card-${source.type}`}>
              <div className="source-card-head">
                <span className="source-icon"><FileSearch aria-hidden /></span>
                <div className="source-card-badges">
                  <Badge tone={source.type === 'regulation' ? 'navy' : source.type === 'guideline' ? 'teal' : source.type === 'manual' ? 'amber' : 'muted'}>
                    {SOURCE_TYPE_META[source.type].label}
                  </Badge>
                  <SensitivityBadge level={source.sensitivity} compact />
                  {expired && <Badge tone="danger">폐기</Badge>}
                </div>
              </div>
              <h2>{source.title}</h2>
              <p className="source-publisher">{source.publisher}{source.department ? ` · ${source.department}` : ''}</p>
              {source.summary && <p className="source-summary">{truncate(source.summary, 130)}</p>}
              <div className="source-meta-grid">
                <div><span>문서번호</span><strong className="mono">{source.documentNumber ?? '-'}</strong></div>
                <div><span>시행일</span><strong className="mono">{source.effectiveDate ?? '-'}</strong></div>
                <div><span>조항</span><strong>{source.chunkCount}개</strong></div>
                <div><span>페이지</span><strong>{source.pageCount ? `${source.pageCount}p` : '-'}</strong></div>
              </div>
              <div className="source-card-foot">
                <span className="muted small"><CalendarClock aria-hidden /> 갱신 {source.updatedAt.slice(0, 10)}</span>
                <span className="text-link">열어 보기 <ChevronRight aria-hidden /></span>
              </div>
            </Link>
          );
        })}
      </div>

      {filtered.length === 0 && (
        <Panel>
          <div className="empty-state">
            <FileSearch />
            <h3>조건에 맞는 자료가 없습니다</h3>
            <p>검색어를 바꾸거나 관리자에게 자료 등록을 요청하세요.</p>
          </div>
        </Panel>
      )}

      <div className="source-list-note">
        <BookMarked aria-hidden />
        <div>
          <strong>파일럿 자료 범위</strong>
          <p>학교 규정집 1개, 교육청 지침 10개를 목표로 합니다. 현재는 예시 규정 6종이 등록되어 있고, 관리자는 PDF·TXT·MD 파일을 추가할 수 있습니다.</p>
        </div>
      </div>

      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="규정 자료 추가"
        description="PDF·TXT·MD 파일을 올리거나 본문을 붙여넣으면 조항 단위로 나누어 색인합니다."
        size="xl"
        footer={
          <>
            <Button variant="secondary" onClick={() => setAddOpen(false)}>취소</Button>
            <Button variant="primary" pulse onClick={save} disabled={uploading} icon={<Plus aria-hidden />}>
              자료 등록
            </Button>
          </>
        }
      >
        <div className="source-add-layout">
          <div className="source-add-main">
            <div className="source-file-drop">
              <Upload aria-hidden />
              <div>
                <strong>파일에서 텍스트 추출</strong>
                <span>PDF, TXT, MD · 최대 20MB</span>
              </div>
              <input
                ref={fileRef}
                type="file"
                accept=".pdf,.txt,.md,text/plain,application/pdf"
                aria-label="규정 자료 파일 선택"
                onChange={(event) => void handleFile(event.target.files?.[0])}
                className="sr-only"
                id="source-file"
              />
              <Button variant="secondary" size="sm" loading={uploading} onClick={() => fileRef.current?.click()} icon={<FileUp aria-hidden />}>
                파일 선택
              </Button>
            </div>

            <Field label="규정 본문" htmlFor="source-text" hint="조항 제목(`제5조 …`)이나 문단이 있으면 자동으로 나눕니다." required>
              <Textarea
                id="source-text"
                value={text}
                onChange={(event) => setText(event.target.value)}
                rows={14}
                placeholder="규정 본문을 붙여넣으세요. 예: 제5조 2항 현장체험학습을 실시하려는 학교는…"
              />
            </Field>
            <div className="parse-preview">
              <span>검색 조항 미리보기</span>
              <strong>{parsedChunks.length}개</strong>
              {parsedChunks.slice(0, 3).map((chunk) => (
                <div key={chunk.heading} className="parse-chunk">
                  <span>{chunk.heading}</span>
                  <small>{truncate(chunk.text, 80)}</small>
                </div>
              ))}
              {parsedChunks.length === 0 && <small className="muted">본문을 입력하면 조항이 표시됩니다.</small>}
            </div>
          </div>

          <aside className="source-add-side">
            <Field label="자료명" htmlFor="source-title" required>
              <Input id="source-title" value={title} onChange={(event) => setTitle(event.target.value)} placeholder="2026학년도 현장체험학습 운영 지침" />
            </Field>
            <Field label="발행처" htmlFor="source-publisher" required>
              <Input id="source-publisher" value={publisher} onChange={(event) => setPublisher(event.target.value)} placeholder="서울특별시교육청" />
            </Field>
            <div className="field-row">
              <Field label="자료 유형" htmlFor="source-type">
                <Select id="source-type" value={sourceType} onChange={(event) => setSourceType(event.target.value as SourceType)}>
                  {Object.entries(SOURCE_TYPE_META).map(([key, meta]) => <option key={key} value={key}>{meta.label}</option>)}
                </Select>
              </Field>
              <Field label="민감도" htmlFor="source-sensitivity">
                <Select id="source-sensitivity" value={sensitivity} onChange={(event) => setSensitivity(event.target.value as Sensitivity)}>
                  <option value="green">초록</option>
                  <option value="yellow">노랑</option>
                  <option value="red">빨강</option>
                </Select>
              </Field>
            </div>
            <Field label="문서번호" htmlFor="source-docnum">
              <Input id="source-docnum" value={docNumber} onChange={(event) => setDocNumber(event.target.value)} placeholder="서울교육-2026-41" />
            </Field>
            <div className="field-row">
              <Field label="시행일" htmlFor="source-effective">
                <Input id="source-effective" type="date" value={effectiveDate} onChange={(event) => setEffectiveDate(event.target.value)} />
              </Field>
              <Field label="담당 부서" htmlFor="source-department">
                <Input id="source-department" value={department} onChange={(event) => setDepartment(event.target.value)} placeholder="체험교육과" />
              </Field>
            </div>
            <Field label="요약" htmlFor="source-summary">
              <Textarea id="source-summary" value={summary} onChange={(event) => setSummary(event.target.value)} rows={3} placeholder="자료의 범위와 핵심 내용을 한두 문장으로 적어 주세요." />
            </Field>
            <div className="source-add-warning">
              <AlertTriangle aria-hidden />
              <p>학생 개인정보가 담긴 자료는 등록하지 마세요. 규정·지침 원문만 등록합니다.</p>
            </div>
          </aside>
        </div>
        {error && <div className="form-error" role="alert"><AlertTriangle aria-hidden /><p>{error}</p></div>}
      </Modal>
    </div>
  );
}

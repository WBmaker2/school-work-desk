import { FileText, Quote } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Badge, Button, EmptyState, Modal, SensitivityBadge } from './ui';
import { DOC_TYPE_META } from '../lib/constants';
import { formatShortKorean } from '../lib/dates';
import { useAppStore } from '../store/useAppStore';
import type { Citation } from '../types';

export function CitationTargetModal({
  open,
  onClose,
  citation,
}: {
  open: boolean;
  onClose: () => void;
  citation: Citation | null;
}) {
  const session = useAppStore((state) => state.session)!;
  const drafts = useAppStore((state) => state.drafts);
  const addCitationToDraft = useAppStore((state) => state.addCitationToDraft);
  const navigate = useNavigate();
  const [selectedId, setSelectedId] = useState('');
  const [openAfter, setOpenAfter] = useState(true);

  const candidates = useMemo(() => {
    const visible = session.role === 'teacher' ? drafts.filter((draft) => draft.authorUid === session.uid) : drafts;
    return visible
      .filter((draft) => draft.status !== 'archived')
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }, [drafts, session]);

  useEffect(() => {
    if (open) {
      setSelectedId(candidates[0]?.id ?? '');
      setOpenAfter(true);
    }
  }, [open, candidates]);

  if (!citation) return null;

  const add = () => {
    if (!selectedId) return;
    const added = addCitationToDraft(selectedId, citation);
    if (added) {
      onClose();
      if (openAfter) navigate(`/doc/${selectedId}`);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="문서에 인용 넣기"
      description="선택한 근거를 문서의 인용 패널에 추가합니다."
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>취소</Button>
          <Button variant="primary" pulse onClick={add} disabled={!selectedId}>
            이 문서에 인용
          </Button>
        </>
      }
    >
      <div className="citation-source-preview">
        <Quote aria-hidden />
        <div>
          <strong>{citation.title}{citation.clause ? ` ${citation.clause}` : ''}</strong>
          <p>{citation.quote}</p>
          {citation.page && <span className="mono">p.{citation.page}</span>}
        </div>
      </div>

      <h3 className="modal-section-title">인용할 문서</h3>
      {candidates.length ? (
        <div className="citation-target-list" role="radiogroup" aria-label="인용할 문서 선택">
          {candidates.map((draft) => (
            <label key={draft.id} className={`citation-target ${selectedId === draft.id ? 'is-selected' : ''}`}>
              <input
                type="radio"
                name="citation-target"
                checked={selectedId === draft.id}
                onChange={() => setSelectedId(draft.id)}
              />
              <span className="citation-target-icon"><FileText aria-hidden /></span>
              <span className="citation-target-copy">
                <strong>{draft.title}</strong>
                <span>
                  <Badge tone="navy">{DOC_TYPE_META[draft.type].label}</Badge>
                  <span className="muted">최근 수정 {formatShortKorean(draft.updatedAt.slice(0, 10))} · 인용 {draft.citations.length}</span>
                </span>
              </span>
              <SensitivityBadge level={draft.sensitivity} compact />
            </label>
          ))}
        </div>
      ) : (
        <EmptyState
          icon={<FileText />}
          title="인용할 문서가 없습니다"
          description="먼저 문서실에서 문서를 만들어 주세요."
          action={<Link to="/doc/new" className="btn btn-primary btn-sm" onClick={onClose}>새 문서 만들기</Link>}
        />
      )}

      <label className="citation-open-after">
        <input type="checkbox" checked={openAfter} onChange={(event) => setOpenAfter(event.target.checked)} />
        <span>인용을 넣은 뒤 문서 편집기 열기</span>
      </label>
    </Modal>
  );
}

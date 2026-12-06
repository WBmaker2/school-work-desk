import {
  ArrowDownUp,
  CheckCircle2,
  Eye,
  GitCompare,
  History,
  RotateCcw,
  Save,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Badge, Button, Input, Modal } from './ui';
import { renderMarkdown } from '../lib/markdown';
import {
  compareSnapshot,
  formatSnapshotTime,
  snapshotCharCount,
  snapshotSourceMeta,
} from '../lib/versionHistory';
import { useAppStore } from '../store/useAppStore';
import type { DraftSnapshot } from '../types';

type HistoryView = 'preview' | 'diff';

const DIFF_LABEL = {
  added: '추가',
  removed: '삭제',
  changed: '변경',
} as const;

export function DraftHistoryDialog({
  open,
  onClose,
  draftId,
  currentTitle,
  currentContent,
  onRestore,
}: {
  open: boolean;
  onClose: () => void;
  draftId: string;
  currentTitle: string;
  currentContent: string;
  onRestore: (snapshot: DraftSnapshot) => void;
}) {
  const draft = useAppStore((state) => state.drafts.find((item) => item.id === draftId));
  const createSnapshot = useAppStore((state) => state.createSnapshot);
  const restoreSnapshot = useAppStore((state) => state.restoreSnapshot);
  const showToast = useAppStore((state) => state.showToast);
  const snapshots = draft?.snapshots ?? [];
  const [selectedId, setSelectedId] = useState('');
  const [view, setView] = useState<HistoryView>('preview');
  const [label, setLabel] = useState('');
  const [error, setError] = useState('');

  const selected = snapshots.find((snapshot) => snapshot.id === selectedId) ?? snapshots[0];
  const comparison = useMemo(
    () => (selected ? compareSnapshot(selected, currentContent) : null),
    [selected, currentContent],
  );

  useEffect(() => {
    if (!open) return;
    setSelectedId(snapshots[0]?.id ?? '');
    setView('preview');
    setLabel('');
    setError('');
  }, [open, draftId]);

  useEffect(() => {
    if (!open) return;
    if (!selectedId && snapshots[0]) setSelectedId(snapshots[0].id);
    if (selectedId && !snapshots.some((snapshot) => snapshot.id === selectedId)) {
      setSelectedId(snapshots[0]?.id ?? '');
    }
  }, [open, snapshots, selectedId]);

  const saveCurrent = () => {
    setError('');
    if (!currentContent.trim()) {
      setError('본문이 비어 있어 기록할 수 없습니다.');
      return;
    }
    const snapshot = createSnapshot({
      draftId,
      source: 'manual',
      label,
      title: currentTitle,
      contentMarkdown: currentContent,
    });
    if (!snapshot) {
      setError('본문 기록을 저장하지 못했습니다.');
      return;
    }
    setSelectedId(snapshot.id);
    setLabel('');
    setView('preview');
    showToast({
      tone: 'success',
      title: '현재 본문을 기록했습니다',
      message: `${snapshot.label} · ${snapshotCharCount(snapshot.contentMarkdown).toLocaleString('ko-KR')}자`,
    });
  };

  const restore = () => {
    if (!selected) return;
    setError('');
    const restored = restoreSnapshot(draftId, selected.id);
    if (!restored) {
      setError('이 기록으로 복원하지 못했습니다.');
      return;
    }
    onRestore(restored);
    showToast({
      tone: 'success',
      title: '기록 시점으로 복원했습니다',
      message: '복원 전 상태도 본문 기록에 자동으로 남겼습니다.',
    });
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="본문 기록과 복원"
      description="AI가 덮어쓰기 전, HWPX 내보내기 전 본문을 자동으로 남깁니다. 복원 전 현재 상태도 다시 저장합니다."
      size="xl"
      footer={
        <>
          <span className="modal-footer-note">
            <History aria-hidden /> 제목·본문만 복원합니다. 일정·예산·체크리스트는 현재 값을 유지합니다.
          </span>
          <div className="modal-footer-spacer" />
          <Button variant="secondary" onClick={onClose}>닫기</Button>
        </>
      }
    >
      <div className="history-toolbar">
        <div className="history-toolbar-copy">
          <strong>현재 본문을 기록으로 남기기</strong>
          <span>이름을 비우면 “직접 저장”으로 기록됩니다.</span>
        </div>
        <div className="history-save-form">
          <Input
            value={label}
            onChange={(event) => setLabel(event.target.value)}
            placeholder="버전 이름 (선택) · 예: 결재 전"
            aria-label="본문 기록 이름"
            maxLength={40}
            onKeyDown={(event) => {
              if (event.key === 'Enter') saveCurrent();
            }}
          />
          <Button variant="primary" onClick={saveCurrent} icon={<Save aria-hidden />}>
            현재 상태 저장
          </Button>
        </div>
      </div>

      {error && (
        <div className="form-error" role="alert">
          <span>{error}</span>
        </div>
      )}

      <div className="history-layout">
        <aside className="history-list-pane" aria-label="본문 기록 목록">
          <div className="history-list-head">
            <span>기록 {snapshots.length}개</span>
            <span className="mono">최대 15개</span>
          </div>
          {snapshots.length ? (
            <div className="history-list">
              {snapshots.map((snapshot) => {
                const meta = snapshotSourceMeta(snapshot.source);
                const active = selected?.id === snapshot.id;
                return (
                  <button
                    key={snapshot.id}
                    type="button"
                    className={`history-item ${active ? 'is-active' : ''}`}
                    aria-pressed={active}
                    onClick={() => {
                      setSelectedId(snapshot.id);
                      setView('preview');
                    }}
                  >
                    <span className="history-item-top">
                      <Badge tone={meta.tone}>{meta.label}</Badge>
                      <span>{formatSnapshotTime(snapshot.createdAt)}</span>
                    </span>
                    <strong>{snapshot.label}</strong>
                    <span className="history-item-meta">
                      {snapshotCharCount(snapshot.contentMarkdown).toLocaleString('ko-KR')}자
                      {snapshot.title !== currentTitle ? ' · 제목 다름' : ''}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="history-empty">
              <span className="history-empty-icon"><History aria-hidden /></span>
              <strong>아직 본문 기록이 없습니다</strong>
              <p>AI 초안을 다시 만들거나 HWPX를 내보내면 자동으로 기록됩니다. 지금 상태를 직접 남겨도 됩니다.</p>
              <Button variant="secondary" size="sm" onClick={saveCurrent} icon={<Save aria-hidden />}>
                현재 상태 저장
              </Button>
            </div>
          )}
        </aside>

        <section className="history-detail-pane" aria-label="선택한 본문 기록">
          {selected ? (
            <>
              <div className="history-detail-head">
                <div>
                  <div className="history-detail-kicker">
                    <Badge tone={snapshotSourceMeta(selected.source).tone}>
                      {snapshotSourceMeta(selected.source).label}
                    </Badge>
                    <span>{formatSnapshotTime(selected.createdAt)}</span>
                    <span className="mono">{snapshotCharCount(selected.contentMarkdown).toLocaleString('ko-KR')}자</span>
                  </div>
                  <h3>{selected.label}</h3>
                  <p>{snapshotSourceMeta(selected.source).description}</p>
                </div>
                <div className="history-view-toggle" role="group" aria-label="기록 보기 방식">
                  <button
                    type="button"
                    className={view === 'preview' ? 'is-active' : ''}
                    aria-pressed={view === 'preview'}
                    onClick={() => setView('preview')}
                  >
                    <Eye aria-hidden /> 내용
                  </button>
                  <button
                    type="button"
                    className={view === 'diff' ? 'is-active' : ''}
                    aria-pressed={view === 'diff'}
                    onClick={() => setView('diff')}
                  >
                    <ArrowDownUp aria-hidden /> 현재와 비교
                  </button>
                </div>
              </div>

              {selected.title !== currentTitle && (
                <div className="history-title-change">
                  <GitCompare aria-hidden />
                  <div>
                    <span>제목</span>
                    <p><del>{selected.title}</del> → <strong>{currentTitle}</strong></p>
                  </div>
                </div>
              )}

              {view === 'preview' ? (
                <div className="history-preview-wrap" role="region" aria-label="기록 본문 미리보기" tabIndex={0}>
                  <div
                    className="doc-preview history-preview"
                    dangerouslySetInnerHTML={{ __html: renderMarkdown(selected.contentMarkdown) }}
                  />
                </div>
              ) : (
                <div className="history-diff-wrap" role="region" aria-label="현재 본문과 비교" tabIndex={0}>
                  {comparison && comparison.rows.length ? (
                    <>
                      <div className="history-diff-summary">
                        <span><strong>+{comparison.diff.added}</strong>줄 추가</span>
                        <span><strong>−{comparison.diff.removed}</strong>줄 삭제</span>
                        <span>변경 {comparison.totalChanges}곳</span>
                      </div>
                      <div className="history-diff-list">
                        {comparison.rows.map((row, index) => (
                          <div key={`${row.kind}-${index}`} className={`history-diff-row is-${row.kind}`}>
                            <span className="history-diff-kind">{DIFF_LABEL[row.kind]}</span>
                            <div className="history-diff-cols">
                              {row.oldText && (
                                <p className="history-diff-old">
                                  <span>기록</span>{row.oldText}
                                </p>
                              )}
                              {row.newText && (
                                <p className="history-diff-new">
                                  <span>현재</span>{row.newText}
                                </p>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                      {comparison.truncated && (
                        <p className="history-diff-note">변경이 많아 앞 80곳만 표시합니다.</p>
                      )}
                    </>
                  ) : (
                    <div className="history-diff-empty">
                      <CheckCircle2 aria-hidden />
                      <strong>현재 본문과 같은 내용입니다</strong>
                      <p>제목과 본문이 기록 시점과 동일합니다.</p>
                    </div>
                  )}
                </div>
              )}

              <div className="history-restore-bar">
                <div>
                  <strong>이 기록으로 되돌릴까요?</strong>
                  <span>복원 전 현재 상태는 새 기록으로 자동 저장됩니다.</span>
                </div>
                <Button variant="primary" onClick={restore} icon={<RotateCcw aria-hidden />}>
                  이 기록으로 복원
                </Button>
              </div>
            </>
          ) : (
            <div className="history-detail-empty">
              <History aria-hidden />
              <p>왼쪽에서 기록을 저장하거나 선택하면 본문을 미리 볼 수 있습니다.</p>
            </div>
          )}
        </section>
      </div>
    </Modal>
  );
}

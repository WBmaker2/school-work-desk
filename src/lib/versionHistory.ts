import type { Badge } from '../components/ui';
import type { ComponentProps } from 'react';
import type { DraftSnapshot, DraftSnapshotSource } from '../types';
import { buildComparisonRows, diffLines, type ComparisonTableRow, type DiffResult } from './diff';

export const SNAPSHOT_LIMIT = 15;

type BadgeTone = NonNullable<ComponentProps<typeof Badge>['tone']>;

export const SNAPSHOT_SOURCE_META: Record<
  DraftSnapshotSource,
  { label: string; tone: BadgeTone; description: string }
> = {
  manual: {
    label: '직접 기록',
    tone: 'teal',
    description: '교사가 직접 저장한 본문입니다.',
  },
  ai: {
    label: 'AI 교체 전',
    tone: 'navy',
    description: 'AI 초안을 다시 적용하기 전에 자동으로 남긴 본문입니다.',
  },
  export: {
    label: '내보내기 전',
    tone: 'amber',
    description: 'HWPX 내보내기 전에 자동으로 남긴 본문입니다.',
  },
  restore: {
    label: '복원 전',
    tone: 'info',
    description: '기록을 복원하기 전 상태를 자동으로 남긴 본문입니다.',
  },
  auto: {
    label: '자동 저장',
    tone: 'muted',
    description: '시스템이 자동으로 남긴 본문입니다.',
  },
};

export function snapshotSourceMeta(source: DraftSnapshotSource) {
  return SNAPSHOT_SOURCE_META[source] ?? SNAPSHOT_SOURCE_META.manual;
}

export function snapshotCharCount(content: string): number {
  return content.replace(/\s/g, '').length;
}

export function formatSnapshotTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat('ko-KR', {
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function addSnapshotToList(
  snapshots: DraftSnapshot[] | undefined,
  next: DraftSnapshot,
  limit = SNAPSHOT_LIMIT,
): DraftSnapshot[] {
  const deduped = (snapshots ?? []).filter(
    (snapshot) =>
      !(
        snapshot.source === next.source &&
        snapshot.contentMarkdown === next.contentMarkdown &&
        snapshot.title === next.title
      ),
  );
  return [next, ...deduped].slice(0, limit);
}

export interface SnapshotComparison {
  diff: DiffResult;
  rows: ComparisonTableRow[];
  totalChanges: number;
  truncated: boolean;
}

export function compareSnapshot(snapshot: DraftSnapshot, currentContent: string): SnapshotComparison {
  const diff = diffLines(snapshot.contentMarkdown, currentContent);
  const allRows = buildComparisonRows(diff);
  return {
    diff,
    rows: allRows.slice(0, 80),
    totalChanges: allRows.length,
    truncated: allRows.length > 80,
  };
}

export function defaultSnapshotLabel(source: DraftSnapshotSource): string {
  if (source === 'manual') return '직접 저장';
  if (source === 'ai') return 'AI 초안 교체 전';
  if (source === 'export') return '내보내기 전';
  if (source === 'restore') return '복원 전 자동 저장';
  return '자동 저장';
}

export type DiffKind = 'same' | 'added' | 'removed';

export interface DiffLine {
  kind: DiffKind;
  text: string;
  oldIndex?: number;
  newIndex?: number;
}

export interface DiffResult {
  lines: DiffLine[];
  added: number;
  removed: number;
  unchanged: number;
  changedRatio: number;
}

const MAX_LINES = 900;

export function diffLines(oldText: string, newText: string): DiffResult {
  const oldLines = oldText.split(/\r?\n/).slice(0, MAX_LINES);
  const newLines = newText.split(/\r?\n/).slice(0, MAX_LINES);
  const n = oldLines.length;
  const m = newLines.length;

  const lcs: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i -= 1) {
    for (let j = m - 1; j >= 0; j -= 1) {
      lcs[i][j] = oldLines[i] === newLines[j] ? lcs[i + 1][j + 1] + 1 : Math.max(lcs[i + 1][j], lcs[i][j + 1]);
    }
  }

  const lines: DiffLine[] = [];
  let i = 0;
  let j = 0;
  let added = 0;
  let removed = 0;
  let unchanged = 0;

  while (i < n && j < m) {
    if (oldLines[i] === newLines[j]) {
      lines.push({ kind: 'same', text: oldLines[i], oldIndex: i, newIndex: j });
      unchanged += 1;
      i += 1;
      j += 1;
    } else if (lcs[i + 1][j] >= lcs[i][j + 1]) {
      lines.push({ kind: 'removed', text: oldLines[i], oldIndex: i });
      removed += 1;
      i += 1;
    } else {
      lines.push({ kind: 'added', text: newLines[j], newIndex: j });
      added += 1;
      j += 1;
    }
  }
  while (i < n) {
    lines.push({ kind: 'removed', text: oldLines[i], oldIndex: i });
    removed += 1;
    i += 1;
  }
  while (j < m) {
    lines.push({ kind: 'added', text: newLines[j], newIndex: j });
    added += 1;
    j += 1;
  }

  const total = added + removed + unchanged;
  return {
    lines,
    added,
    removed,
    unchanged,
    changedRatio: total ? Math.round(((added + removed) / total) * 100) : 0,
  };
}

function escapeCell(text: string): string {
  return text.replace(/\|/g, '\\|').replace(/\n/g, ' ').trim() || ' ';
}

function textSimilarity(a: string, b: string): number {
  const clean = (value: string) => value.replace(/[#>*_`|[\]().,\-]/g, ' ').replace(/\s+/g, ' ').trim();
  const left = clean(a);
  const right = clean(b);
  if (!left || !right) return 0;
  if (left === right) return 1;
  const bigrams = (value: string) => {
    const set = new Set<string>();
    for (let i = 0; i < value.length - 1; i += 1) set.add(value.slice(i, i + 2));
    return set;
  };
  const leftSet = bigrams(left);
  const rightSet = bigrams(right);
  let intersection = 0;
  for (const gram of leftSet) {
    if (rightSet.has(gram)) intersection += 1;
  }
  const union = new Set([...leftSet, ...rightSet]).size;
  return union ? intersection / union : 0;
}

export interface ComparisonTableRow {
  kind: 'added' | 'removed' | 'changed';
  oldText: string;
  newText: string;
}

export function buildComparisonRows(diff: DiffResult): ComparisonTableRow[] {
  const rows: ComparisonTableRow[] = [];
  const lines = diff.lines;

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    if (line.kind === 'same') continue;
    if (line.kind === 'removed') {
      const next = lines[index + 1];
      if (next?.kind === 'added' && textSimilarity(line.text, next.text) >= 0.3) {
        rows.push({ kind: 'changed', oldText: line.text, newText: next.text });
        index += 1;
      } else if (line.text.trim()) {
        rows.push({ kind: 'removed', oldText: line.text, newText: '' });
      }
    } else if (line.kind === 'added' && line.text.trim()) {
      rows.push({ kind: 'added', oldText: '', newText: line.text });
    }
  }
  return rows.slice(0, 120);
}

export function buildComparisonMarkdown(
  baselineTitle: string,
  currentTitle: string,
  diff: DiffResult,
  notes?: string,
): string {
  const rows = buildComparisonRows(diff);
  const table = rows.length
    ? [
        '| 구분 | 기존 문서 | 새 문서 |',
        '| --- | --- | --- |',
        ...rows.map((row) => {
          const label = row.kind === 'changed' ? '변경' : row.kind === 'added' ? '추가' : '삭제';
          return `| ${label} | ${escapeCell(row.oldText)} | ${escapeCell(row.newText)} |`;
        }),
      ].join('\n')
    : '변경된 문단이 없습니다.';
  return `# 신구대조표

## 1. 비교 개요

| 구분 | 문서 |
| --- | --- |
| 기존 문서 | ${escapeCell(baselineTitle)} |
| 새 문서 | ${escapeCell(currentTitle)} |
| 변경 | 추가 ${diff.added}줄 · 삭제 ${diff.removed}줄 |
| 작성일 | ${new Date().toLocaleDateString('ko-KR')} |

## 2. 대조표

${table}

## 3. 검토 의견

${notes?.trim() || '변경된 항목의 근거 규정과 적용 날짜를 담당자가 확인해야 합니다.'}
`;
}

export function significantChanges(diff: DiffResult): string[] {
  const headings = diff.lines
    .filter((line) => line.kind === 'added' && /^#{1,3}\s/.test(line.text))
    .map((line) => line.text.replace(/^#{1,3}\s*/, '').trim());
  return [...new Set(headings)];
}

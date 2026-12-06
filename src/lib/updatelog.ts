import updateLogRaw from '../../docs/UPDATELOG.md?raw';

export interface UpdateLogSection {
  date: string;
  items: string[];
}

export function parseUpdateLog(raw: string): UpdateLogSection[] {
  const sections: UpdateLogSection[] = [];
  let current: UpdateLogSection | null = null;
  for (const line of raw.split(/\r?\n/)) {
    const dateMatch = line.match(/^##\s+(\d{4}-\d{2}-\d{2})\s*$/);
    if (dateMatch) {
      current = { date: dateMatch[1], items: [] };
      sections.push(current);
      continue;
    }
    const bullet = line.match(/^\s*[-*]\s+(.+)$/);
    if (bullet && current) {
      current.items.push(bullet[1].trim());
    }
  }
  return sections.sort((a, b) => (a.date < b.date ? 1 : -1));
}

export const updateLogSections = parseUpdateLog(updateLogRaw);

export function firstUpdateDate(): string {
  if (!updateLogSections.length) return '';
  return updateLogSections[updateLogSections.length - 1].date;
}

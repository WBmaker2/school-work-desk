import DOMPurify from 'dompurify';
import { marked } from 'marked';

export interface HeadingInfo {
  level: number;
  text: string;
  line: number;
}

marked.setOptions({ gfm: true, breaks: true });

export function renderMarkdown(markdown: string): string {
  const raw = marked.parse(markdown, { async: false }) as string;
  return DOMPurify.sanitize(raw, {
    ALLOWED_TAGS: [
      'h1',
      'h2',
      'h3',
      'h4',
      'h5',
      'h6',
      'p',
      'br',
      'strong',
      'em',
      'del',
      'ul',
      'ol',
      'li',
      'blockquote',
      'table',
      'thead',
      'tbody',
      'tr',
      'th',
      'td',
      'hr',
      'a',
      'code',
      'pre',
    ],
    ALLOWED_ATTR: ['href', 'title', 'colspan', 'rowspan'],
  });
}

export function extractHeadings(markdown: string): HeadingInfo[] {
  const headings: HeadingInfo[] = [];
  markdown.split(/\r?\n/).forEach((line, index) => {
    const match = line.match(/^(#{1,4})\s+(.+)$/);
    if (match) {
      headings.push({ level: match[1].length, text: match[2].trim(), line: index + 1 });
    }
  });
  return headings;
}

export function markdownStats(markdown: string): { characters: number; paragraphs: number; headings: number } {
  const cleaned = markdown.replace(/[#*`|>-]/g, ' ').trim();
  return {
    characters: cleaned.length,
    paragraphs: markdown.split(/\n\s*\n/).filter((block) => block.trim()).length,
    headings: extractHeadings(markdown).length,
  };
}

export function insertAtLine(markdown: string, line: number, insertion: string): string {
  const lines = markdown.split(/\r?\n/);
  const index = Math.min(Math.max(0, line), lines.length);
  lines.splice(index, 0, insertion);
  return lines.join('\n');
}

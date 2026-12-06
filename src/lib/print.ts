import { renderMarkdown } from './markdown';
import { escapeRegExp } from './utils';

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

export function openPrintPreview(title: string, markdown: string): void {
  const body = renderMarkdown(markdown);
  const printWindow = window.open('', '_blank', 'width=900,height=1100');
  if (!printWindow) return;
  printWindow.document.write(`<!doctype html>
<html lang="ko">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(title)}</title>
  <style>
    @page { size: A4; margin: 20mm 20mm 10mm 20mm; }
    * { box-sizing: border-box; }
    body { font-family: 'Gowun Batang', 'Nanum Myeongjo', serif; color: #20251f; font-size: 15pt; line-height: 1.75; margin: 0; }
    .toolbar { position: sticky; top: 0; background: #f7f4ec; padding: 12px 20px; border-bottom: 1px solid #d6cdbc; display: flex; justify-content: space-between; align-items: center; font-family: sans-serif; font-size: 14px; }
    .toolbar button { font: inherit; padding: 10px 18px; border: 1px solid #243b53; background: #243b53; color: #fff; cursor: pointer; }
    .page { max-width: 170mm; margin: 24px auto; padding: 0 4mm; }
    h1 { font-size: 22pt; text-align: center; margin: 0 0 18px; letter-spacing: -0.01em; }
    h2 { font-size: 15pt; margin: 22px 0 8px; }
    h3 { font-size: 15pt; margin: 16px 0 6px; }
    p { margin: 6px 0; }
    blockquote { margin: 10px 0 20px; padding: 10px 14px; background: #f2ede1; border-left: 3px solid #c47a1a; }
    table { width: 100%; border-collapse: collapse; margin: 10px 0 16px; font-size: 12pt; }
    th, td { border: 1px solid #8a8f83; padding: 6px 8px; vertical-align: top; }
    th { background: #efe9dc; }
    ul, ol { margin: 6px 0; padding-left: 22px; }
    li { margin: 3px 0; }
    @media print {
      .toolbar { display: none; }
      .page { max-width: none; margin: 0; padding: 0; }
      body { font-size: 15pt; }
    }
  </style>
</head>
<body>
  <div class="toolbar">
    <strong>${escapeHtml(title)}</strong>
    <button onclick="window.print()">인쇄 / PDF로 저장</button>
  </div>
  <main class="page">${body}</main>
  <script>window.addEventListener('load', () => setTimeout(() => window.print(), 250));</script>
</body>
</html>`);
  printWindow.document.close();
}

import { extractTextFromImage, isImageFile, type OcrProgress } from './ocr';

export async function extractTextFromPdf(file: File): Promise<string> {
  const pdfjs = await import('pdfjs-dist');
  const worker = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;

  const buffer = await file.arrayBuffer();
  const document = await pdfjs.getDocument({ data: new Uint8Array(buffer) }).promise;
  const pages: string[] = [];
  const pageLimit = Math.min(document.numPages, 40);
  for (let pageNumber = 1; pageNumber <= pageLimit; pageNumber += 1) {
    const page = await document.getPage(pageNumber);
    const content = await page.getTextContent();
    const text = content.items
      .map((item) => ('str' in item ? item.str : ''))
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (text) pages.push(text);
  }
  await document.destroy();
  const joined = pages.join('\n\n');
  if (!joined.trim()) {
    throw new Error('PDF에서 텍스트를 찾지 못했습니다. 스캔본이면 텍스트를 복사해 붙여넣어 주세요.');
  }
  return joined;
}

export async function extractTextFromFile(
  file: File,
  onOcrProgress?: (progress: OcrProgress) => void,
): Promise<string> {
  const name = file.name.toLowerCase();
  if (file.size > 20 * 1024 * 1024) {
    throw new Error('파일이 20MB를 넘습니다. 필요한 페이지만 나누어 올려 주세요.');
  }
  if (name.endsWith('.pdf')) return extractTextFromPdf(file);
  if (name.endsWith('.txt') || name.endsWith('.md')) return file.text();
  if (isImageFile(file)) return extractTextFromImage(file, onOcrProgress);
  throw new Error('PDF, TXT, MD, PNG, JPG, WEBP, BMP 파일만 지원합니다.');
}

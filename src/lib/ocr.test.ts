import { describe, expect, it } from 'vitest';
import { isImageFile } from './ocr';
import { extractTextFromFile } from './pdf';

function file(name: string, type: string, content = '테스트') {
  return new File([content], name, { type });
}

describe('notice file extraction', () => {
  it('recognizes screen capture image types', () => {
    expect(isImageFile(file('capture.png', 'image/png'))).toBe(true);
    expect(isImageFile(file('capture.JPG', 'image/jpeg'))).toBe(true);
    expect(isImageFile(file('capture.webp', 'image/webp'))).toBe(true);
    expect(isImageFile(file('notice.pdf', 'application/pdf'))).toBe(false);
    expect(isImageFile(file('vector.svg', 'image/svg+xml'))).toBe(false);
  });

  it('rejects unsupported file types with a clear message', async () => {
    await expect(extractTextFromFile(file('notice.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'))).rejects.toThrow(
      'PDF, TXT, MD, PNG, JPG, WEBP, BMP',
    );
  });
});

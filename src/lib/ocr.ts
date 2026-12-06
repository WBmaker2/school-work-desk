export type OcrProgress = {
  status: string;
  progress: number;
};

const MAX_IMAGE_BYTES = 20 * 1024 * 1024;

export function isImageFile(file: File): boolean {
  return /\.(png|jpe?g|webp|bmp)$/i.test(file.name) || /^image\/(png|jpe?g|webp|bmp)$/i.test(file.type);
}

function progressLabel(status: string): string {
  if (status.includes('loading tesseract core')) return 'OCR 엔진을 준비하는 중';
  if (status.includes('loading language') || status.includes('loading language traineddata')) {
    return '한글 OCR 모델을 준비하는 중';
  }
  if (status.includes('initializing')) return 'OCR을 시작하는 중';
  if (status.includes('recognizing')) return '이미지에서 글자를 읽는 중';
  return '이미지를 읽는 중';
}

async function preprocessImage(file: File): Promise<HTMLCanvasElement> {
  const bitmap = await createImageBitmap(file);
  const maxWidth = 2200;
  const minWidth = 1100;
  let scale = 1;
  if (bitmap.width > maxWidth) scale = maxWidth / bitmap.width;
  else if (bitmap.width < minWidth) scale = Math.min(2, minWidth / bitmap.width);
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) {
    bitmap.close();
    throw new Error('이미지를 처리할 수 없습니다.');
  }
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, width, height);
  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  const image = context.getImageData(0, 0, width, height);
  const data = image.data;
  let totalLuma = 0;
  const gray = new Uint8ClampedArray(width * height);
  for (let index = 0; index < data.length; index += 4) {
    const luma = data[index] * 0.299 + data[index + 1] * 0.587 + data[index + 2] * 0.114;
    gray[index / 4] = luma;
    totalLuma += luma;
  }
  const average = totalLuma / Math.max(1, width * height);
  const invert = average < 110;
  const contrast = 1.35;
  for (let index = 0; index < data.length; index += 4) {
    let value = gray[index / 4];
    if (invert) value = 255 - value;
    value = (value - 128) * contrast + 128;
    value = Math.max(0, Math.min(255, value));
    data[index] = value;
    data[index + 1] = value;
    data[index + 2] = value;
    data[index + 3] = 255;
  }
  context.putImageData(image, 0, 0);
  return canvas;
}

export async function extractTextFromImage(
  file: File,
  onProgress?: (progress: OcrProgress) => void,
): Promise<string> {
  if (!isImageFile(file)) throw new Error('이미지 파일이 아닙니다.');
  if (file.size > MAX_IMAGE_BYTES) {
    throw new Error('이미지가 20MB를 넘습니다. 화면을 나누어 캡처해 주세요.');
  }
  const canvas = await preprocessImage(file);
  const { createWorker } = await import('tesseract.js');
  let worker: Awaited<ReturnType<typeof createWorker>> | null = null;
  try {
    worker = await createWorker(['kor', 'eng'], 1, {
      logger: (message) => {
        if (onProgress) {
          onProgress({
            status: progressLabel(String(message.status ?? '')),
            progress: typeof message.progress === 'number' ? message.progress : 0,
          });
        }
      },
    });
    await worker.setParameters({
      preserve_interword_spaces: '1',
      user_defined_dpi: '300',
    });
    const result = await worker.recognize(canvas);
    const text = String(result.data?.text ?? '')
      .replace(/[ \t]+\n/g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
    if (text.replace(/\s/g, '').length < 10) {
      throw new Error('이미지에서 글자를 찾지 못했습니다. 화면을 더 크게 캡처하거나 텍스트를 붙여넣어 주세요.');
    }
    return text;
  } catch (error) {
    if (error instanceof Error && error.message.includes('글자를 찾지 못했습니다')) throw error;
    throw new Error('이미지 OCR을 실행하지 못했습니다. 네트워크 연결을 확인하거나 텍스트를 붙여넣어 주세요.');
  } finally {
    if (worker) await worker.terminate().catch(() => undefined);
  }
}

import type { NoticeExtraction, TaskPriority } from '../../types';
import { daysUntil, extractDateCandidates, todayISO } from '../dates';
import { truncate, wait } from '../utils';

const DOCUMENT_KEYWORDS = [
  '현장체험학습 계획서',
  '운영 계획서',
  '안전 관리 계획',
  '안전계획서',
  '안전 계획',
  '학부모 동의서',
  '동의서',
  '참가 신청서',
  '신청서',
  '강사 명단',
  '명단',
  '보험 가입 확인서',
  '시설 안전 점검표',
  '점검표',
  '결과 보고서',
  '가정통신문',
  '참가 확인서',
];

function normalizeDocName(name: string): string {
  return name.replace(/\s+/g, '');
}

function extractRequiredDocuments(text: string): string[] {
  const found: string[] = [];
  for (const keyword of DOCUMENT_KEYWORDS) {
    if (!text.includes(keyword)) continue;
    const normalized = normalizeDocName(keyword);
    if (found.some((item) => normalizeDocName(item).includes(normalized))) continue;
    const longerExists = found.some((item) => normalized.includes(normalizeDocName(item)));
    if (longerExists) {
      const index = found.findIndex((item) => normalized.includes(normalizeDocName(item)));
      found[index] = keyword;
    } else {
      found.push(keyword);
    }
  }
  return found.slice(0, 6);
}

function extractFormat(text: string): string | undefined {
  const explicit = text.match(/제출\s*형식\s*[:：]?\s*([^\n]+)/);
  if (explicit) return truncate(explicit[1].replace(/^[-–\s]+/, ''), 60);
  const match = text.match(/((?:한글|HWPX|PDF|엑셀|XLSX|이미지|JPG|PNG)(?:\s*\d+\s*부)?(?:\s*[,·]\s*(?:한글|HWPX|PDF|엑셀|XLSX)(?:\s*\d+\s*부)?)*)/i);
  return match ? match[1].trim() : undefined;
}

function extractSubmissionTo(text: string, publisher: string): string | undefined {
  const explicit = text.match(/제출처\s*[:：]?\s*([^\n]+)/);
  if (explicit) return truncate(explicit[1].replace(/^[-–\s]+/, '').trim(), 60);
  const submitLine = text.match(/제출\s*[:：]\s*([^\n]+)/);
  if (submitLine) return truncate(submitLine[1].trim(), 60);
  return publisher || undefined;
}

function extractPublisher(text: string): string | undefined {
  const line = text.match(/([가-힣]+(?:교육청|교육지원청|교육부|학교|[가-힣]+과|[가-힣]+팀))/);
  return line?.[1];
}

function chooseDueCandidate(rawText: string) {
  const candidates = extractDateCandidates(rawText, { baseDate: todayISO(), contextRadius: 65 });
  if (!candidates.length) return { candidates, chosen: undefined };
  const scored = candidates.map((candidate) => {
    const quote = candidate.quote;
    let score = 0;
    if (/제출\s*기한|마감|제출일|신청\s*기한/.test(quote)) score += 10;
    if (/까지/.test(quote)) score += 5;
    if (/기한|마감/.test(quote)) score += 4;
    if (/제출|신청/.test(quote)) score += 2;
    if (candidate.time) score += 2;
    if (/운영\s*기간|기간\s*[:：]/.test(quote)) score -= 5;
    return { candidate, score };
  });
  scored.sort((a, b) => b.score - a.score || a.candidate.sourceIndex - b.candidate.sourceIndex);
  return { candidates, chosen: scored[0]?.candidate };
}

function priorityFor(dueDate: string): TaskPriority {
  const diff = daysUntil(dueDate);
  if (diff <= 3) return 'high';
  if (diff <= 10) return 'medium';
  return 'low';
}

export interface NoticeExtractInput {
  rawText: string;
  fallbackTitle?: string;
  publisher?: string;
  receivedAt?: string;
}

export async function extractNoticeLocal(
  input: NoticeExtractInput,
  options: { delayMs?: number } = {},
): Promise<NoticeExtraction> {
  await wait(options.delayMs ?? 750);
  const rawText = input.rawText.trim();
  const lines = rawText.split(/\n/).map((line) => line.trim()).filter(Boolean);
  const noticeTitle = (input.fallbackTitle?.trim() || lines[0] || '제목 없는 공지')
    .replace(/^[-–•\s]+/, '')
    .slice(0, 90);
  const publisher = input.publisher?.trim() || extractPublisher(rawText) || '출처 미상';
  const receivedAt = input.receivedAt || todayISO();
  const { candidates, chosen } = chooseDueCandidate(rawText);
  const requiredDocuments = extractRequiredDocuments(rawText);
  const format = extractFormat(rawText);
  const submissionTo = extractSubmissionTo(rawText, publisher);

  const ambiguities: string[] = [];
  if (!chosen) ambiguities.push('마감일을 자동으로 찾지 못했습니다. 날짜를 직접 입력해 주세요.');
  if (candidates.length > 1) ambiguities.push(`날짜 후보가 ${candidates.length}개입니다. 마감일이 맞는지 확인해 주세요.`);
  if (chosen && !chosen.time) ambiguities.push('마감 시각이 명시되지 않았습니다.');
  if (!requiredDocuments.length) ambiguities.push('필요 서류를 찾지 못했습니다.');
  if (!format) ambiguities.push('제출 형식이 명시되지 않았습니다.');
  if (!submissionTo) ambiguities.push('제출처가 명시되지 않았습니다.');
  if (/담당자\s*이름|성명/.test(rawText) && !/담당\s*[:：]\s*[가-힣]{2,4}/.test(rawText)) {
    ambiguities.push('담당자 이름이 명시되지 않았습니다.');
  }

  const tasks = chosen
    ? [
        {
          title: noticeTitle.replace(/\s*안내$/, '').trim() || noticeTitle,
          dueDate: chosen.date,
          dueTime: chosen.time,
          submissionTo,
          format,
          requiredDocuments,
          priority: priorityFor(chosen.date),
          sourceQuote: truncate(chosen.quote, 180),
        },
      ]
    : [];

  return {
    noticeTitle,
    publisher,
    receivedAt,
    tasks,
    dateCandidates: candidates,
    ambiguities,
  };
}

export function estimateNoticeTokens(rawText: string): { tokensIn: number; tokensOut: number } {
  const tokensIn = Math.max(400, Math.round(rawText.length / 2.2));
  return { tokensIn, tokensOut: 420 };
}

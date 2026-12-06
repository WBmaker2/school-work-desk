import type { Citation, PolicyAnswer, SourceChunk, SourceDocument } from '../../types';
import { splitSentences, truncate } from '../utils';

const STOPWORDS = new Set([
  '이',
  '그',
  '저',
  '것',
  '수',
  '등',
  '및',
  '또는',
  '그리고',
  '하지만',
  '경우',
  '관한',
  '대한',
  '어떤',
  '언제',
  '어디',
  '어떻게',
  '무엇',
  '하나요',
  '되나요',
  '있나요',
  '해야',
  '하나',
  '에서',
  '으로',
  '로',
  '를',
  '을',
  '은',
  '는',
  '이',
  '가',
  '와',
  '과',
  '도',
  '의',
  '때',
  '수',
  '있다',
  '한다',
  '합니다',
  '주세요',
  '알려',
  '궁금',
  '가능',
  '여부',
  '정도',
  '몇',
  '명',
  '언제까지',
  '까지',
  '받아야',
  '해야',
  '되나요',
  '인가요',
  '일까요',
  '어떤가요',
  '싶습니다',
]);

const SYNONYMS: Record<string, string[]> = {
  동의서: ['동의'],
  마감: ['기한', '제출'],
  기한: ['마감', '제출'],
  안전요원: ['안전', '요원'],
  체험학습: ['현장체험학습', '체험'],
  현장학습: ['현장체험학습'],
  ai: ['생성형', '인공지능'],
  개인정보: ['개인', '정보'],
  문서보관: ['보존', '보관'],
  보관: ['보존'],
  파기: ['폐기'],
  서식: ['공문서', '항목부호'],
  기안: ['기안문', '공문서'],
  안전점검: ['안전', '점검'],
  놀이터: ['놀이시설'],
  급식: ['급식', '검식'],
};

function normalize(text: string): string {
  return text.toLowerCase().replace(/[^0-9a-z가-힣\s]/g, ' ');
}

const PARTICLE_ENDINGS = [
  '에서는', '에게서', '으로는', '으로서', '에서', '에게', '까지', '부터', '보다', '라고', '하고',
  '은', '는', '이', '가', '을', '를', '의', '에', '로', '와', '과', '도', '만',
];

interface QueryToken {
  value: string;
  weight: number;
}

function analyzeQuery(text: string): QueryToken[] {
  const base = normalize(text)
    .split(/\s+/)
    .map((token) => token.trim())
    .filter((token) => token.length >= 2 && !STOPWORDS.has(token))
    .map((token) => {
      let cleaned = token.replace(/(인가요|가요|나요|까요|합니다|습니까|인지|할까요|될까요)$/u, '');
      if (cleaned.length >= 3) {
        for (const particle of PARTICLE_ENDINGS) {
          if (cleaned.endsWith(particle) && cleaned.length - particle.length >= 2) {
            cleaned = cleaned.slice(0, -particle.length);
            break;
          }
        }
      }
      return cleaned;
    })
    .filter((token) => token.length >= 2 && !STOPWORDS.has(token));

  const tokens = new Map<string, number>();
  const add = (value: string, weight: number) => {
    if (!value || STOPWORDS.has(value)) return;
    tokens.set(value, Math.max(tokens.get(value) ?? 0, weight));
  };

  for (const token of base) {
    add(token, 1);
    for (const synonym of SYNONYMS[token] ?? []) add(synonym, 0.6);
    if (token.length >= 4) {
      for (let i = 0; i <= token.length - 2; i += 1) {
        add(token.slice(i, i + 2), 0.2);
      }
    }
  }
  return [...tokens.entries()].map(([value, weight]) => ({ value, weight }));
}

export function tokenize(text: string): string[] {
  return analyzeQuery(text).map((token) => token.value);
}

function countOccurrences(haystack: string, needle: string): number {
  if (!needle) return 0;
  let count = 0;
  let index = haystack.indexOf(needle);
  while (index !== -1) {
    count += 1;
    index = haystack.indexOf(needle, index + needle.length);
  }
  return count;
}

interface ScoredChunk {
  chunk: SourceChunk;
  source: SourceDocument;
  score: number;
  matched: string[];
}

function buildDocTerms(chunk: SourceChunk): { full: string; heading: string; keywords: string } {
  return {
    full: normalize(`${chunk.text} ${chunk.answer ?? ''} ${chunk.heading} ${chunk.clause ?? ''} ${(chunk.keywords ?? []).join(' ')}`),
    heading: normalize(`${chunk.heading} ${chunk.clause ?? ''}`),
    keywords: normalize((chunk.keywords ?? []).join(' ')),
  };
}

export function searchChunks(query: string, chunks: SourceChunk[], sources: SourceDocument[], topK = 4): ScoredChunk[] {
  const queryTokens = analyzeQuery(query);
  if (!queryTokens.length) return [];
  const sourceMap = new Map(sources.map((source) => [source.id, source]));
  const docs = chunks
    .filter((chunk) => {
      const source = sourceMap.get(chunk.sourceId);
      return Boolean(source) && source!.sensitivity !== 'red';
    })
    .map((chunk) => ({ chunk, source: sourceMap.get(chunk.sourceId)!, terms: buildDocTerms(chunk) }));

  const df = new Map<string, number>();
  for (const token of queryTokens) {
    let count = 0;
    for (const doc of docs) {
      if (doc.terms.full.includes(token.value)) count += 1;
    }
    df.set(token.value, count);
  }

  const scored: ScoredChunk[] = docs.map((doc) => {
    let score = 0;
    const matched: string[] = [];
    for (const token of queryTokens) {
      const inHeading = countOccurrences(doc.terms.heading, token.value);
      const inKeywords = countOccurrences(doc.terms.keywords, token.value);
      const inText = countOccurrences(doc.terms.full, token.value);
      const frequency = inHeading * 6 + inKeywords * 2.5 + inText;
      if (frequency > 0) {
        if (token.weight >= 0.5) matched.push(token.value);
        const idf = Math.log(1 + docs.length / (1 + (df.get(token.value) ?? 0)));
        score += Math.min(frequency, 5) * (1 + idf) * token.weight * (token.value.length >= 3 ? 1.2 : 1);
      }
    }
    if (matched.length >= 2) score += matched.length * 2;
    const headingMatches = queryTokens.filter((token) => doc.terms.heading.includes(token.value)).length;
    if (headingMatches >= 2) score += 4;
    const queryWeight = Math.sqrt(queryTokens.reduce((sum, token) => sum + token.weight * token.weight, 0)) || 1;
    const lengthFactor = 1 + Math.log(1 + doc.terms.full.length / 700) * 0.45;
    score = score / queryWeight / lengthFactor;
    return { chunk: doc.chunk, source: doc.source, score, matched };
  });

  return scored
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, topK);
}

function bestSentence(chunk: SourceChunk, query: string): string {
  const candidates = splitSentences(chunk.text);
  if (!candidates.length) return truncate(chunk.text, 180);
  const tokens = tokenize(query);
  let best = candidates[0];
  let bestScore = -1;
  for (const sentence of candidates) {
    const normalized = normalize(sentence);
    const score = tokens.reduce((sum, token) => sum + (normalized.includes(token) ? 1 : 0), 0);
    if (score > bestScore) {
      best = sentence;
      bestScore = score;
    }
  }
  return truncate(best, 190);
}

const REFUSAL_PATTERNS: Array<{ pattern: RegExp; reason: string }> = [
  {
    pattern: /특정\s*(학생|교사|교직원).{0,24}(건강|상담|징계|성적|인사)/,
    reason: '특정인의 민감한 기록에 대한 판단은 자료만으로 답할 수 없습니다.',
  },
  {
    pattern: /징계\s*(처분|결정|수위|양정)|인사\s*(발령|승진|평정|전보)/,
    reason: '징계·인사 처분은 학교 규정 해석과 인사위원회 판단이 필요한 영역입니다.',
  },
  {
    pattern: /법률\s*(해석|판단|자문)|소송|고소|고발/,
    reason: '법률 해석이 필요한 질문은 규정 자료만으로 단정할 수 없습니다.',
  },
  {
    pattern: /(예산|급식|공사).{0,16}(집행|계약|업체\s*선정).{0,12}(해도|가능|결정)/,
    reason: '예산 집행·계약·업체 선정의 최종 판단은 담당 부서의 확인이 필요합니다.',
  },
];

export function askPolicy(
  question: string,
  chunks: SourceChunk[],
  sources: SourceDocument[],
  options: { minScore?: number } = {},
): PolicyAnswer {
  const trimmed = question.trim();
  if (!trimmed) {
    return {
      answer: '질문을 입력해 주세요.',
      citations: [],
      conditions: [],
      exceptions: [],
      confidence: 'none',
      needsHumanCheck: true,
      relatedSourceIds: [],
    };
  }

  for (const refusal of REFUSAL_PATTERNS) {
    if (refusal.pattern.test(trimmed)) {
      return {
        answer: `${refusal.reason} 관련 규정 자료를 확인하거나 담당 부서(교무실·행정실)에 문의해 주세요.`,
        citations: [],
        conditions: [],
        exceptions: [],
        confidence: 'none',
        needsHumanCheck: true,
        relatedSourceIds: [],
      };
    }
  }

  const results = searchChunks(trimmed, chunks, sources, 5);
  const minScore = options.minScore ?? 2.6;
  const strong = results.filter((item) => item.score >= minScore);
  if (!strong.length || strong[0].matched.length < 2) {
    return {
      answer:
        '등록된 규정·지침 자료에서 관련 근거를 찾지 못했습니다. 일반 상식으로 답하지 않습니다. 담당 부서에 확인하시거나 규정 문서함에 자료를 먼저 등록해 주세요.',
      citations: [],
      conditions: [],
      exceptions: [],
      confidence: 'none',
      needsHumanCheck: true,
      relatedSourceIds: [],
    };
  }

  const top = strong[0];
  const secondary = strong.slice(1, 3);
  const citations: Citation[] = strong.slice(0, 3).map((item) => ({
    sourceId: item.source.id,
    title: item.source.title,
    clause: item.chunk.clause,
    page: item.chunk.page,
    quote: bestSentence(item.chunk, trimmed),
  }));

  const answerParts: string[] = [];
  if (top.chunk.answer) {
    answerParts.push(top.chunk.answer);
  } else {
    answerParts.push(bestSentence(top.chunk, trimmed));
  }
  if (secondary.length && secondary[0].score >= minScore) {
    const secondarySentence = bestSentence(secondary[0].chunk, trimmed);
    if (!answerParts[0].includes(secondarySentence.slice(0, 20))) {
      answerParts.push(`함께 보아야 할 기준은 다음과 같습니다. ${secondarySentence}`);
    }
  }

  const conditions = [
    ...new Set(strong.flatMap((item) => item.chunk.conditions ?? [])),
  ].slice(0, 5);
  const exceptions = [
    ...new Set(strong.flatMap((item) => item.chunk.exceptions ?? [])),
  ].slice(0, 4);

  const topScore = top.score;
  const matchedCount = top.matched.length;
  let confidence: PolicyAnswer['confidence'];
  if (topScore >= 9 && matchedCount >= 3) confidence = 'high';
  else if (topScore >= 5.5 && matchedCount >= 2) confidence = 'medium';
  else confidence = 'low';

  const outdated = strong.some((item) => {
    if (!item.source.effectiveDate) return false;
    const year = Number(item.source.effectiveDate.slice(0, 4));
    const currentYear = new Date().getFullYear();
    return currentYear - year >= 2;
  });
  if (outdated) {
    conditions.push('오래된 자료가 포함되어 있습니다. 시행일과 폐기 여부를 확인하세요.');
  }

  return {
    answer: answerParts.join(' '),
    citations,
    conditions,
    exceptions,
    confidence,
    needsHumanCheck: confidence !== 'high',
    relatedSourceIds: [...new Set(strong.map((item) => item.source.id))],
  };
}

export function findRelevantCitations(
  query: string,
  chunks: SourceChunk[],
  sources: SourceDocument[],
  limit = 3,
): Citation[] {
  const results = searchChunks(query, chunks, sources, limit);
  return results
    .filter((item) => item.score >= 2.4)
    .slice(0, limit)
    .map((item) => ({
      sourceId: item.source.id,
      title: item.source.title,
      clause: item.chunk.clause,
      page: item.chunk.page,
      quote: bestSentence(item.chunk, query),
    }));
}

export const POLICY_SUGGESTIONS = [
  '현장체험학습 학부모 동의서는 언제까지 받아야 하나요?',
  '체험학습 안전 요원은 몇 명 필요한가요?',
  '학생 상담 기록을 AI에 입력해도 되나요?',
  '학교 공문서 여백과 글꼴 기준이 궁금합니다.',
  '시설 안전 점검 결과는 언제 보고해야 하나요?',
  '교직원 인사 기록은 외부 AI에 올려도 되나요?',
];

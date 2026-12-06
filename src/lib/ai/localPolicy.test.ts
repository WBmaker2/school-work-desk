import { describe, expect, it } from 'vitest';
import { buildSeedData } from '../../data/seed';
import { askPolicy, findRelevantCitations, searchChunks, tokenize } from './localPolicy';

const seed = buildSeedData();

describe('local policy engine', () => {
  it('answers a consent deadline question with the exact clause', () => {
    const answer = askPolicy('현장체험학습 학부모 동의서는 언제까지 받아야 하나요?', seed.chunks, seed.sources);
    expect(answer.confidence).toBe('high');
    expect(answer.citations.length).toBeGreaterThan(0);
    expect(answer.citations[0].clause).toBe('제5조 2항');
    expect(answer.answer).toContain('7일 전');
    expect(answer.conditions.length).toBeGreaterThan(0);
  });

  it('answers a safety personnel question with sources', () => {
    const answer = askPolicy('체험학습 안전 요원은 몇 명 필요한가요?', seed.chunks, seed.sources);
    expect(answer.citations.length).toBeGreaterThan(0);
    expect(answer.answer).toMatch(/40명|50명/);
  });

  it('uses the 2026 Seoul guide for assistant personnel placement', () => {
    const answer = askPolicy('보조인력은 몇 명당 1명 배치해야 하나요?', seed.chunks, seed.sources);
    expect(answer.answer).toContain('50명');
    expect(answer.citations[0]?.sourceId).toBe('reg-seoul-fieldtrip-2026');
  });

  it('answers a privacy question from the AI guideline', () => {
    const answer = askPolicy('학생 상담 기록을 AI에 입력해도 되나요?', seed.chunks, seed.sources);
    expect(answer.citations.length).toBeGreaterThan(0);
    expect(answer.citations[0].title).toContain('개인정보');
    expect(answer.answer).toMatch(/입력할 수 없|마스킹/);
  });

  it('does not answer when the data has no matching clause', () => {
    const answer = askPolicy('급식실 냉장고 온도 기준은 몇 도인가요?', seed.chunks, seed.sources);
    expect(answer.confidence).toBe('none');
    expect(answer.citations).toHaveLength(0);
    expect(answer.answer).toContain('찾지 못했습니다');
  });

  it('refuses disciplinary judgement questions', () => {
    const answer = askPolicy('교사 징계 처분 수위는 어떻게 결정되나요?', seed.chunks, seed.sources);
    expect(answer.confidence).toBe('none');
    expect(answer.citations).toHaveLength(0);
    expect(answer.needsHumanCheck).toBe(true);
  });

  it('retrieves clauses with heading and compound Korean tokens', () => {
    const results = searchChunks('현장체험학습 보험 가입', seed.chunks, seed.sources);
    expect(results[0].source.id).toBe('reg-2026-003');
    expect(tokenize('현장체험학습 동의서').length).toBeGreaterThan(2);
  });

  it('builds citations for draft generation', () => {
    const citations = findRelevantCitations('현장체험학습 계획 안전 동의서 보험', seed.chunks, seed.sources, 3);
    expect(citations.length).toBeGreaterThanOrEqual(2);
    expect(citations.every((citation) => citation.quote.length > 10)).toBe(true);
  });

  it('never retrieves chunks from a red source', () => {
    const redSource = {
      ...seed.sources[0],
      id: 'red-source-test',
      title: '테스트 민감 기록',
      sensitivity: 'red' as const,
    };
    const redChunk = {
      ...seed.chunks[0],
      id: 'red-chunk-test',
      sourceId: redSource.id,
      heading: '테스트민감규정',
      text: '테스트민감규정은 외부에 공개하지 않는다.',
      answer: '테스트민감규정은 외부에 공개하지 않습니다.',
      keywords: ['테스트민감규정'],
    };
    const answer = askPolicy('테스트민감규정은 무엇인가요?', [...seed.chunks, redChunk], [...seed.sources, redSource]);
    expect(answer.citations.some((citation) => citation.sourceId === 'red-source-test')).toBe(false);
  });
});

import { describe, expect, it } from 'vitest';
import { buildSeedData } from '../../data/seed';
import { extractDateCandidates, formatKoreanDate } from '../dates';
import { extractNoticeLocal } from './localNotice';

const seed = buildSeedData();

describe('date candidates', () => {
  it('finds full dates, short dates and times with Korean weekday markers', () => {
    const text = '제출 기한: 2026. 12. 11.(금) 17:00까지\n행사일: 12월 18일 오후 2시';
    const candidates = extractDateCandidates(text, { baseDate: '2026-12-06' });
    expect(candidates.some((candidate) => candidate.date === '2026-12-11')).toBe(true);
    expect(candidates.some((candidate) => candidate.date === '2026-12-18')).toBe(true);
    const deadline = candidates.find((candidate) => candidate.date === '2026-12-11');
    expect(deadline?.time).toBe('17:00');
  });

  it('formats Korean official dates', () => {
    expect(formatKoreanDate('2026-03-01')).toBe('2026. 3. 1.');
    expect(formatKoreanDate('2026-03-01', { withWeekday: true })).toContain('(일)');
  });
});

describe('notice extraction', () => {
  it('extracts the main task and deadline from a field trip notice', async () => {
    const notice = seed.notices.find((item) => item.id === 'notice-fieldtrip')!;
    const result = await extractNoticeLocal({
      rawText: notice.rawText,
      fallbackTitle: notice.title,
      publisher: notice.publisher,
      receivedAt: notice.receivedAt,
    });
    expect(result.tasks).toHaveLength(1);
    expect(result.tasks[0].title).toContain('현장체험학습');
    expect(result.tasks[0].dueDate).toBe(seed.tasks.find((task) => task.id === 't-fieldtrip')!.dueDate);
    expect(result.tasks[0].dueTime).toBe('17:00');
    expect(result.tasks[0].requiredDocuments).toEqual(
      expect.arrayContaining(['현장체험학습 계획서', '안전 계획', '학부모 동의서']),
    );
    expect(result.tasks[0].submissionTo).toContain('교육지원청');
    expect(result.dateCandidates.length).toBeGreaterThan(0);
    expect(result.ambiguities).toEqual([]);
  });

  it('prefers the submission deadline over the operation period', async () => {
    const notice = seed.notices.find((item) => item.id === 'notice-afterschool')!;
    const result = await extractNoticeLocal({
      rawText: notice.rawText,
      fallbackTitle: notice.title,
      publisher: notice.publisher,
      receivedAt: notice.receivedAt,
    });
    expect(result.tasks[0].dueDate).toBe(seed.tasks.find((task) => task.id === 't-afterschool')!.dueDate);
    expect(result.tasks[0].format).toContain('HWPX');
    expect(result.ambiguities.length).toBeGreaterThan(0);
  });

  it('returns candidates and no task when no deadline exists', async () => {
    const result = await extractNoticeLocal({
      rawText: '교직원 회의 안내\n일시: 다음 주 월요일 오후 3시\n장소: 교무실',
      fallbackTitle: '교직원 회의 안내',
    });
    expect(result.tasks).toHaveLength(0);
    expect(result.ambiguities[0]).toContain('마감일');
  });
});

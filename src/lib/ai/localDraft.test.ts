import { describe, expect, it } from 'vitest';
import { buildSeedData } from '../../data/seed';
import type { DocumentTemplate, SourceChunk, SourceDocument } from '../../types';
import { generateLocalDraft } from './localDraft';
import { sumBudget } from '../budget';

const seed = buildSeedData();
const template = seed.templates.find((item) => item.id === 'tpl-plan-fieldtrip')!;
const sources: SourceDocument[] = seed.sources;
const chunks: SourceChunk[] = seed.chunks;

const base = {
  type: 'plan' as const,
  templateTitle: template.title,
  requiredSections: template.requiredSections,
  schoolName: seed.school.name,
  teacherName: '김하늘',
  sensitivity: 'yellow' as const,
  masked: true,
  chunks,
  sources,
};

describe('local draft engine', () => {
  it('generates a field trip plan with grounded citations and a computed budget', async () => {
    const result = await generateLocalDraft({
      ...base,
      memo: '3학년 전체가 12월 18일 국립과천과학관으로 겨울 현장체험학습을 갑니다. 버스 2대 600,000원, 입장료 30만원, 보험 92,000원. 안전 요원 2명. 학부모 동의서와 결과 보고서까지 챙겨야 합니다.',
    });
    expect(result.titleOptions).toHaveLength(3);
    expect(result.contentMarkdown).toContain('## 1. 목적');
    expect(result.contentMarkdown).toContain('국립과천과학관');
    expect(result.citations.length).toBeGreaterThanOrEqual(2);
    expect(result.budget.length).toBeGreaterThanOrEqual(3);
    expect(sumBudget(result.budget)).toBe(600000 + 300000 + 92000);
    expect(result.checklist.some((item) => item.label.includes('동의서'))).toBe(true);
    expect(result.notes.join(' ')).toContain('예산');
  });

  it('creates three letter tones', async () => {
    const letterTemplate = seed.templates.find((item) => item.id === 'tpl-letter-family') as DocumentTemplate;
    const result = await generateLocalDraft({
      ...base,
      type: 'letter',
      templateTitle: letterTemplate.title,
      requiredSections: letterTemplate.requiredSections,
      memo: '12월 학사 일정과 겨울철 안전을 학부모님께 안내드립니다.',
    });
    expect(result.toneVariants).toHaveLength(3);
    expect(new Set(result.toneVariants?.map((tone) => tone.body)).size).toBe(3);
  });

  it('refuses red documents', async () => {
    await expect(
      generateLocalDraft({
        ...base,
        sensitivity: 'red',
        memo: '학생 건강 기록',
      }),
    ).rejects.toThrow('RED_SENSITIVITY');
  });

  it('puts fallback schedule and budget notes when the memo is empty', async () => {
    const result = await generateLocalDraft({ ...base, memo: '' });
    expect(result.schedule.length).toBeGreaterThan(0);
    expect(result.notes.some((note) => note.includes('기본 일정'))).toBe(true);
  });
});

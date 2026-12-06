import { describe, expect, it } from 'vitest';
import { buildSeedData } from '../data/seed';
import { buildICS } from './ics';
import { parseBudgetFromMemo, sumBudget } from './budget';
import { buildComparisonMarkdown, buildComparisonRows, diffLines } from './diff';
import { checkDraftFormat } from './formatCheck';
import { buildBriefing } from './ai/localBriefing';

const seed = buildSeedData();

describe('ICS', () => {
  it('builds a valid calendar with events and reminders', () => {
    const ics = buildICS(seed.tasks, seed.members, { calendarName: '한샘초등학교' });
    expect(ics).toContain('BEGIN:VCALENDAR');
    expect(ics).toContain('END:VCALENDAR');
    expect(ics).toContain('BEGIN:VEVENT');
    expect(ics).toContain('SUMMARY:');
    expect(ics).toContain('TRIGGER:-P1D');
    expect(ics).toContain('X-WR-TIMEZONE:Asia/Seoul');
    expect((ics.match(/BEGIN:VEVENT/g) ?? []).length).toBe(seed.tasks.filter((task) => task.status !== 'done').length);
    expect(ics).not.toContain('undefined');
  });
});

describe('budget', () => {
  it('parses Korean won and 만원 amounts and sums them', () => {
    const items = parseBudgetFromMemo('버스 2대 600,000원\n입장료 30만원\n보험 92,000원');
    expect(items).toHaveLength(3);
    expect(sumBudget(items)).toBe(600000 + 300000 + 92000);
  });

  it('ignores total lines and invalid amounts', () => {
    const items = parseBudgetFromMemo('합계 900,000원\n차량 500000원');
    expect(items).toHaveLength(1);
    expect(items[0].amount).toBe(500000);
  });
});

describe('diff', () => {
  it('detects added and removed lines', () => {
    const diff = diffLines('## 1. 목적\n안전 계획 없음\n## 2. 일정\n4월', '## 1. 목적\n안전 계획 7일 전\n## 2. 일정\n12월\n## 3. 예산');
    expect(diff.added).toBeGreaterThan(0);
    expect(diff.removed).toBeGreaterThan(0);
    const rows = buildComparisonRows(diff);
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.some((row) => row.kind === 'changed')).toBe(true);
  });

  it('exports a comparison markdown table', () => {
    const diff = diffLines('기존 문단', '새 문단');
    const markdown = buildComparisonMarkdown('작년 계획서', '올해 계획서', diff, '지침 변경 반영');
    expect(markdown).toContain('# 신구대조표');
    expect(markdown).toContain('| 구분 | 기존 문서 | 새 문서 |');
    expect(markdown).toContain('지침 변경 반영');
  });
});

describe('format check', () => {
  it('passes the seeded field trip draft except for checklist items', () => {
    const draft = seed.drafts.find((item) => item.id === 'draft-fieldtrip')!;
    const template = seed.templates.find((item) => item.id === draft.templateId)!;
    const check = checkDraftFormat(draft, {
      requiredSections: template.requiredSections,
      preset: template.hwpxPreset,
    });
    expect(check.score).toBeGreaterThan(60);
    expect(check.rules.numbering).toBe('pass');
    expect(check.rules.attachments).toBe('pass');
    expect(check.issues.some((issue) => issue.field === 'checklist')).toBe(true);
  });

  it('fails when attachments are missing', () => {
    const draft = seed.drafts.find((item) => item.id === 'draft-fieldtrip')!;
    const broken = {
      ...draft,
      contentMarkdown: draft.contentMarkdown.replace(/## 붙임[\s\S]*$/, ''),
      attachments: [],
    };
    const template = seed.templates.find((item) => item.id === draft.templateId)!;
    const check = checkDraftFormat(broken, {
      requiredSections: template.requiredSections,
      preset: template.hwpxPreset,
    });
    expect(check.rules.attachments).toBe('fail');
    expect(check.issues.some((issue) => issue.severity === 'major')).toBe(true);
  });
});

describe('briefing', () => {
  it('summarizes due, delayed and document-missing tasks', () => {
    const briefing = buildBriefing(seed.tasks, seed.members, seed.drafts);
    expect(briefing.narrative).toContain('이번 주 마감');
    expect(briefing.delayed.length).toBeGreaterThan(0);
    expect(briefing.docsMissing.length).toBeGreaterThan(0);
    expect(briefing.weekLabel).toContain('~');
  });
});

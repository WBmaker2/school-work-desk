import { describe, expect, it } from 'vitest';
import { buildSeedData } from '../../data/seed';
import { buildEvidence, isRemoteSettingActive } from './remote';
import {
  maskForRemote,
  policyGuard,
  quoteInEvidence,
  redSignalsFor,
  sanitizeCitations,
  sanitizeDocResult,
  sanitizeNoticeResult,
  sanitizePolicyResult,
} from '../../../server/ai.mjs';

const seed = buildSeedData();
const evidence = [
  {
    sourceId: 'reg-2026-003',
    title: '2026학년도 현장체험학습 운영 지침',
    clause: '제7조 1항',
    page: 4,
    text: '현장체험학습에는 참여 인원 40명당 1명 이상의 안전 요원을 배치하여야 한다. 안전 요원은 사전 안전 교육을 이수하여야 한다.',
  },
];

describe('AI bridge safety helpers', () => {
  it('masks server-side personal data before provider calls', () => {
    const masked = maskForRemote('김하늘 010-1234-5678 haneul@example.com 3학년 2반 15번');
    expect(masked.text).not.toContain('010-1234-5678');
    expect(masked.text).not.toContain('haneul@example.com');
    expect(masked.text).not.toContain('15번');
    expect(masked.changed).toBe(true);
  });

  it('detects red signals', () => {
    expect(redSignalsFor('학생 건강 기록과 상담 일지')).toEqual(expect.arrayContaining(['건강·의료 정보', '상담 기록']));
  });

  it('matches quotes only when they are in the evidence', () => {
    expect(quoteInEvidence('참여 인원 40명당 1명 이상의 안전 요원을 배치하여야 한다.', evidence[0].text)).toBe(true);
    expect(quoteInEvidence('제99조에 따르면 안전 요원은 3명이다.', evidence[0].text)).toBe(false);
  });

  it('drops invented citations and keeps evidence-backed ones', () => {
    const citations = sanitizeCitations(
      [
        { sourceId: 'reg-2026-003', clause: '제7조 1항', quote: '참여 인원 40명당 1명 이상의 안전 요원을 배치하여야 한다.' },
        { sourceId: 'fake-source', clause: '제99조', quote: '가짜 인용' },
      ],
      evidence,
    );
    expect(citations).toHaveLength(1);
    expect(citations[0].sourceId).toBe('reg-2026-003');
    expect(citations[0].title).toContain('현장체험학습');
  });

  it('refuses legal and HR judgement questions before the provider call', () => {
    const guard = policyGuard('교사 징계 처분 수위는 어떻게 결정되나요?');
    expect(guard).toBeTruthy();
    expect(guard.citations).toHaveLength(0);
    expect(guard.confidence).toBe('none');
  });

  it('overrides a confident policy answer when all citations are fake', () => {
    const result = sanitizePolicyResult(
      {
        answer: '모델이 일반 상식으로 답한 문장입니다.',
        citations: [{ sourceId: 'fake-source', quote: '없는 조항' }],
        conditions: [],
        exceptions: [],
        confidence: 'high',
        needsHumanCheck: false,
      },
      { evidence },
    );
    expect(result.confidence).toBe('none');
    expect(result.citations).toHaveLength(0);
    expect(result.answer).toContain('찾지 못했습니다');
  });

  it('sanitizes draft citations and required output shape', () => {
    const result = sanitizeDocResult(
      {
        titleOptions: ['제목 A'],
        title: '제목 A',
        topic: '현장체험학습',
        contentMarkdown: '# 제목 A\n\n## 1. 목적\n\n내용입니다.',
        schedule: [{ date: '2026-12-10', item: '사전 교육' }],
        budget: [{ item: '차량', amount: '300,000원' }, { item: '합계', amount: 300000 }],
        attachments: ['동의서'],
        citations: [
          { sourceId: 'reg-2026-003', clause: '제7조 1항', quote: '참여 인원 40명당 1명 이상의 안전 요원을 배치하여야 한다.' },
          { sourceId: 'fake-source', quote: '가짜' },
        ],
        checklist: [{ label: '안전 요원 확인', required: true }],
        notes: [],
      },
      { ...seed.drafts[0], evidence, sensitivity: 'yellow', templateTitle: '현장체험학습 계획서' },
    );
    expect(result.titleOptions).toHaveLength(3);
    expect(result.citations).toHaveLength(1);
    expect(result.budget).toHaveLength(1);
    expect(result.budget[0].amount).toBe(300000);
    expect(result.checklist[0].required).toBe(true);
  });

  it('replaces an invented notice deadline with a candidate and records the ambiguity', () => {
    const result = sanitizeNoticeResult(
      {
        noticeTitle: '공지',
        tasks: [
          {
            title: '계획서 제출',
            dueDate: '2026-12-30',
            dueTime: '17:00',
            submissionTo: '교육지원청',
            requiredDocuments: ['계획서'],
            priority: 'high',
            sourceQuote: '12월 30일까지 제출',
          },
        ],
        ambiguities: [],
      },
      {
        title: '공지',
        publisher: '교육지원청',
        receivedAt: '2026-12-06',
        rawText: '제출 기한: 2026. 12. 11. 17:00까지',
        dateCandidates: [{ date: '2026-12-11', time: '17:00', quote: '제출 기한: 2026. 12. 11. 17:00까지' }],
      },
    );
    expect(result.tasks[0].dueDate).toBe('2026-12-11');
    expect(result.ambiguities.join(' ')).toContain('후보에 없어');
  });
});

describe('remote client helpers', () => {
  it('builds evidence from the same clause search used by local answers', () => {
    const items = buildEvidence('현장체험학습 안전 요원', seed.chunks, seed.sources, 4);
    expect(items.length).toBeGreaterThan(0);
    expect(items[0].sourceId).toBe('reg-2026-003');
    expect(items[0].text.length).toBeGreaterThan(10);
  });

  it('respects the local-only setting', () => {
    expect(isRemoteSettingActive('local', { configured: true, mode: 'remote', model: 'x', tasks: [] })).toBe(false);
    expect(isRemoteSettingActive('auto', { configured: true, mode: 'remote', model: 'x', tasks: [] })).toBe(true);
    expect(isRemoteSettingActive('auto', { configured: false, mode: 'local', model: 'local', tasks: [] })).toBe(false);
  });
});

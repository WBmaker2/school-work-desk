import { describe, expect, it } from 'vitest';
import { buildSeedData } from '../data/seed';
import { computePilotMetrics, runLocalQualityChecks } from './quality';
import { useAppStore } from '../store/useAppStore';

const seed = buildSeedData();

describe('pilot quality metrics', () => {
  it('calculates core pilot metrics from school data', () => {
    const result = computePilotMetrics({
      drafts: seed.drafts,
      policyQueries: seed.policyQueries,
      notices: seed.notices,
      usage: seed.usage,
      qualityFeedback: seed.qualityFeedback,
      members: seed.members,
    });
    expect(result.raw.aiDrafts).toBeGreaterThan(0);
    expect(result.raw.policyWithCitations).toBeGreaterThan(0);
    expect(result.raw.versionsPassed).toBeGreaterThan(0);
    expect(result.raw.aiCalls).toBeGreaterThan(0);
    expect(result.totalFeedback).toBeGreaterThan(0);
    expect(result.helpfulRatio).toBeGreaterThanOrEqual(0);
    expect(result.metrics.some((metric) => metric.id === 'citations')).toBe(true);
  });

  it('includes policy feedback in the helpful ratio', () => {
    const result = computePilotMetrics({
      drafts: [],
      policyQueries: [
        {
          ...seed.policyQueries[0],
          feedback: 'helpful',
        },
      ],
      notices: [],
      usage: [],
      qualityFeedback: [],
      members: seed.members,
    });
    expect(result.totalFeedback).toBe(1);
    expect(result.helpfulRatio).toBe(100);
    expect(result.feedback[0].targetType).toBe('policy');
  });

  it('runs the fixed local regression fixtures', async () => {
    const run = await runLocalQualityChecks();
    expect(run.total).toBe(11);
    expect(run.failed).toBe(0);
    expect(run.score).toBe(100);
    expect(run.byCategory.문서.total).toBe(4);
    expect(run.byCategory.규정.total).toBe(5);
    expect(run.byCategory.공지.total).toBe(2);
  }, 30000);
});

describe('quality feedback store', () => {
  it('updates one feedback per user and target without storing the comment in the audit log', () => {
    const store = useAppStore.getState();
    store.resetDemo();
    useAppStore.getState().signIn({ uid: 'u-kim', name: '김하늘', role: 'teacher' });

    const before = useAppStore.getState().qualityFeedback.length;
    useAppStore.getState().submitQualityFeedback({
      targetType: 'draft',
      targetId: 'draft-family-letter',
      targetTitle: '12월 학부모 안내 가정통신문',
      rating: 'helpful',
      comment: '문장이 자연스러워 바로 사용했습니다.',
    });
    expect(useAppStore.getState().qualityFeedback).toHaveLength(before + 1);

    useAppStore.getState().submitQualityFeedback({
      targetType: 'draft',
      targetId: 'draft-family-letter',
      targetTitle: '12월 학부모 안내 가정통신문',
      rating: 'not_helpful',
      comment: '일정 부분을 더 확인하고 싶습니다.',
    });
    const feedback = useAppStore
      .getState()
      .qualityFeedback.filter((item) => item.targetId === 'draft-family-letter');
    expect(feedback).toHaveLength(1);
    expect(feedback[0].rating).toBe('not_helpful');
    expect(feedback[0].comment).toBe('일정 부분을 더 확인하고 싶습니다.');

    const audit = useAppStore.getState().auditLogs.find((item) => item.action === 'quality.feedback');
    expect(audit?.detail).toBe('도움되지 않음');
    expect(audit?.detail).not.toContain('일정 부분');
  });
});

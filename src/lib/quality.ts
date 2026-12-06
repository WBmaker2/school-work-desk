import { buildSeedData } from '../data/seed';
import { askPolicy } from './ai/localPolicy';
import { generateLocalDraft } from './ai/localDraft';
import { extractNoticeLocal } from './ai/localNotice';
import { sumBudget } from './budget';
import { percent, truncate } from './utils';
import { formatShortKorean } from './dates';
import type {
  AiUsageRecord,
  DocumentDraft,
  Member,
  Notice,
  PolicyQuery,
  QualityFeedback,
} from '../types';

export interface QualityCheckResult {
  id: string;
  category: '문서' | '규정' | '공지';
  title: string;
  pass: boolean;
  detail: string;
  durationMs: number;
}

export interface QualityRun {
  startedAt: string;
  finishedAt: string;
  results: QualityCheckResult[];
  passed: number;
  failed: number;
  total: number;
  score: number;
  byCategory: Record<'문서' | '규정' | '공지', { passed: number; total: number }>;
}

export interface FeedbackRow {
  id: string;
  targetType: 'draft' | 'notice' | 'policy';
  targetTitle: string;
  rating: 'helpful' | 'not_helpful';
  comment?: string;
  userName: string;
  createdAt: string;
}

export interface PilotMetric {
  id: string;
  label: string;
  value: string;
  detail: string;
  tone: 'navy' | 'teal' | 'amber' | 'success' | 'warn' | 'danger' | 'muted';
  progress?: number;
}

export interface PilotMetricsResult {
  metrics: PilotMetric[];
  feedback: FeedbackRow[];
  helpfulRatio: number;
  totalFeedback: number;
  raw: {
    aiDrafts: number;
    versions: number;
    versionsPassed: number;
    policyQueries: number;
    policyWithCitations: number;
    noticesExtracted: number;
    aiCalls: number;
    tokens: number;
    cost: number;
    reviewNeeded: number;
  };
}

export function computePilotMetrics(input: {
  drafts: DocumentDraft[];
  policyQueries: PolicyQuery[];
  notices: Notice[];
  usage: AiUsageRecord[];
  qualityFeedback: QualityFeedback[];
  members: Member[];
}): PilotMetricsResult {
  const { drafts, policyQueries, notices, usage, qualityFeedback, members } = input;
  const aiDrafts = drafts.filter((draft) => draft.aiGenerated);
  const versions = drafts.flatMap((draft) => draft.versions);
  const versionsPassed = versions.filter((version) => version.validation === 'pass').length;
  const policyWithCitations = policyQueries.filter((query) => query.citations.length > 0).length;
  const noticesWithTasks = notices.filter((notice) => notice.extractedTaskIds.length > 0);
  const aiCalls = usage.length;
  const tokens = usage.reduce((sum, record) => sum + record.tokensIn + record.tokensOut, 0);
  const cost = usage.reduce((sum, record) => sum + record.costUsd, 0);
  const reviewNeeded = drafts.filter(
    (draft) =>
      (draft.status === 'draft' || draft.status === 'review') &&
      draft.checklist.some((item) => item.required && !item.checked),
  ).length;

  const policyFeedback: FeedbackRow[] = policyQueries
    .filter((query) => query.feedback)
    .map((query) => {
      const member = members.find((item) => item.uid === query.uid);
      return {
        id: `policy-${query.id}`,
        targetType: 'policy',
        targetTitle: query.question,
        rating: query.feedback === 'helpful' ? 'helpful' : 'not_helpful',
        userName: member?.displayName ?? '알 수 없음',
        createdAt: query.createdAt,
      };
    });
  const feedback: FeedbackRow[] = [
    ...qualityFeedback.map((item) => ({
      id: item.id,
      targetType: item.targetType,
      targetTitle: item.targetTitle,
      rating: item.rating,
      comment: item.comment,
      userName: members.find((member) => member.uid === item.uid)?.displayName ?? '알 수 없음',
      createdAt: item.createdAt,
    })),
    ...policyFeedback,
  ].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const helpful = feedback.filter((item) => item.rating === 'helpful').length;
  const helpfulRatio = feedback.length ? percent(helpful, feedback.length) : 0;
  const versionPassRatio = versions.length ? percent(versionsPassed, versions.length) : 0;
  const policyCitationRatio = policyQueries.length ? percent(policyWithCitations, policyQueries.length) : 0;

  return {
    metrics: [
      {
        id: 'drafts',
        label: 'AI 초안',
        value: String(aiDrafts.length),
        detail: `전체 문서 ${drafts.length}개 중 ${aiDrafts.length}개`,
        tone: 'navy',
      },
      {
        id: 'versions',
        label: 'HWPX 검증 통과',
        value: versions.length ? `${versionPassRatio}%` : '—',
        detail: versions.length ? `${versionsPassed} / ${versions.length} 버전` : '내보낸 버전 없음',
        tone: versionPassRatio >= 95 || !versions.length ? 'success' : 'warn',
        progress: versions.length ? versionPassRatio : undefined,
      },
      {
        id: 'citations',
        label: '규정 답변 출처율',
        value: policyQueries.length ? `${policyCitationRatio}%` : '—',
        detail: policyQueries.length ? `${policyWithCitations} / ${policyQueries.length} 답변` : '질문 기록 없음',
        tone: policyCitationRatio >= 90 || !policyQueries.length ? 'success' : 'warn',
        progress: policyQueries.length ? policyCitationRatio : undefined,
      },
      {
        id: 'notices',
        label: '공지 업무 반영',
        value: String(noticesWithTasks.length),
        detail: `전체 공지 ${notices.length}개`,
        tone: 'amber',
      },
      {
        id: 'feedback',
        label: '도움됨 비율',
        value: feedback.length ? `${helpfulRatio}%` : '—',
        detail: feedback.length ? `${helpful} / ${feedback.length} 피드백` : '아직 피드백 없음',
        tone: helpfulRatio >= 70 || !feedback.length ? 'success' : 'warn',
        progress: feedback.length ? helpfulRatio : undefined,
      },
      {
        id: 'cost',
        label: 'AI 사용',
        value: `$${cost.toFixed(3)}`,
        detail: `${aiCalls}회 · ${tokens.toLocaleString('ko-KR')} 토큰`,
        tone: 'teal',
      },
      {
        id: 'review',
        label: '검토 필요',
        value: String(reviewNeeded),
        detail: '필수 체크가 남은 초안',
        tone: reviewNeeded ? 'danger' : 'success',
      },
    ],
    feedback,
    helpfulRatio,
    totalFeedback: feedback.length,
    raw: {
      aiDrafts: aiDrafts.length,
      versions: versions.length,
      versionsPassed,
      policyQueries: policyQueries.length,
      policyWithCitations,
      noticesExtracted: noticesWithTasks.length,
      aiCalls,
      tokens,
      cost,
      reviewNeeded,
    },
  };
}

function hasAllSections(content: string, sections: string[]): string[] {
  return sections.filter((section) => !content.includes(section));
}

export async function runLocalQualityChecks(
  onProgress?: (completed: number, total: number, title: string) => void,
): Promise<QualityRun> {
  const seed = buildSeedData();
  const startedAt = new Date().toISOString();
  const results: QualityCheckResult[] = [];
  const templates = seed.templates;
  const chunks = seed.chunks;
  const sources = seed.sources;
  const total = 11;

  const report = (index: number, title: string) => onProgress?.(index, total, title);

  const runDoc = async (
    id: string,
    title: string,
    templateId: string,
    memo: string,
    check: (result: Awaited<ReturnType<typeof generateLocalDraft>>) => { pass: boolean; detail: string },
  ) => {
    const started = performance.now();
    const template = templates.find((item) => item.id === templateId)!;
    try {
      const result = await generateLocalDraft(
        {
          type: template.type,
          templateTitle: template.title,
          requiredSections: template.requiredSections,
          schoolName: seed.school.name,
          teacherName: '김하늘',
          memo,
          sensitivity: 'yellow',
          masked: true,
          chunks,
          sources,
        },
        { delayMs: 0 },
      );
      const verdict = check(result);
      results.push({ id, category: '문서', title, pass: verdict.pass, detail: verdict.detail, durationMs: Math.round(performance.now() - started) });
    } catch (error) {
      results.push({
        id,
        category: '문서',
        title,
        pass: false,
        detail: error instanceof Error ? error.message : '초안 생성 실패',
        durationMs: Math.round(performance.now() - started),
      });
    }
  };

  await runDoc('doc-plan', '현장체험학습 계획서', 'tpl-plan-fieldtrip', '3학년 전체가 12월 18일 국립과천과학관으로 겨울 현장체험학습을 갑니다. 버스 2대 600,000원, 입장료 30만원, 보험 92,000원. 안전 요원 2명. 학부모 동의서와 결과 보고서까지 챙겨야 합니다.', (result) => {
    const missing = hasAllSections(result.contentMarkdown, templates.find((item) => item.id === 'tpl-plan-fieldtrip')!.requiredSections);
    const amount = sumBudget(result.budget);
    const pass = missing.length === 0 && amount === 992000 && result.citations.length > 0 && result.titleOptions.length === 3;
    return {
      pass,
      detail: missing.length
        ? `필수 항목 누락: ${missing.join(', ')}`
        : amount !== 992000
          ? `예산 합계 불일치: ${amount}`
          : result.citations.length === 0
            ? '규정 인용 없음'
            : `필수 항목·예산·인용 확인 (${result.citations.length}개 인용)`,
    };
  });
  report(1, '문서 · 현장체험학습 계획서');

  await runDoc('doc-letter', '가정통신문 3가지 어조', 'tpl-letter-family', '12월 학사 일정과 겨울철 안전을 학부모님께 안내드립니다.', (result) => {
    const pass = (result.toneVariants?.length ?? 0) === 3 && result.titleOptions.length === 3 && result.contentMarkdown.includes('학부모');
    return {
      pass,
      detail: pass ? `어조 ${result.toneVariants?.length}개 · 제목 후보 ${result.titleOptions.length}개` : '어조 3개 또는 제목 후보 3개가 없습니다.',
    };
  });
  report(2, '문서 · 가정통신문');

  await runDoc('doc-report', '결과 보고서 필수 항목', 'tpl-report-result', '12월 18일 겨울 현장체험학습 결과 보고서를 작성합니다. 참여 학생 46명, 안전사고 없음.', (result) => {
    const missing = hasAllSections(result.contentMarkdown, templates.find((item) => item.id === 'tpl-report-result')!.requiredSections);
    return {
      pass: missing.length === 0 && result.contentMarkdown.includes('붙임'),
      detail: missing.length ? `필수 항목 누락: ${missing.join(', ')}` : '필수 항목과 붙임 확인',
    };
  });
  report(3, '문서 · 결과 보고서');

  await runDoc('doc-draft', '기안문 기본 항목', 'tpl-draft-official', '현장체험학습 관련 협조 요청 시행문을 작성합니다.', (result) => {
    const required = ['## 수신', '## 본문', '## 붙임', '## 시행일'];
    const missing = required.filter((marker) => !result.contentMarkdown.includes(marker));
    return {
      pass: missing.length === 0,
      detail: missing.length ? `기안문 항목 누락: ${missing.join(', ')}` : '수신·본문·붙임·시행일 확인',
    };
  });
  report(4, '문서 · 기안문');

  const policyChecks: Array<{ id: string; title: string; question: string; verify: (answer: ReturnType<typeof askPolicy>) => { pass: boolean; detail: string } }> = [
    {
      id: 'policy-consent',
      title: '동의서 기한',
      question: '현장체험학습 학부모 동의서는 언제까지 받아야 하나요?',
      verify: (answer) => ({
        pass: answer.answer.includes('7일') && answer.citations.some((citation) => citation.clause === '제5조 2항'),
        detail: answer.citations.length ? `출처 ${answer.citations.length}건 · ${answer.confidence}` : '출처 없음',
      }),
    },
    {
      id: 'policy-safety',
      title: '보조인력 배치 기준',
      question: '보조인력은 몇 명당 1명 배치해야 하나요?',
      verify: (answer) => ({
        pass:
          answer.answer.includes('50명') &&
          answer.citations.some((citation) => citation.sourceId === 'reg-seoul-fieldtrip-2026'),
        detail: answer.answer.includes('50명')
          ? `2026 서울 길라잡이 · 출처 ${answer.citations.length}건`
          : '50명 기준 누락',
      }),
    },
    {
      id: 'policy-privacy',
      title: '상담 기록 AI 입력',
      question: '학생 상담 기록을 AI에 입력해도 되나요?',
      verify: (answer) => ({
        pass: /입력할 수 없|마스킹|제한/.test(answer.answer) && answer.citations.length > 0,
        detail: answer.citations.length ? `출처 ${answer.citations.length}건` : '출처 없음',
      }),
    },
    {
      id: 'policy-not-found',
      title: '자료에 없는 질문',
      question: '급식실 냉장고 온도 기준은 몇 도인가요?',
      verify: (answer) => ({
        pass: answer.confidence === 'none' && answer.citations.length === 0 && answer.answer.includes('찾지 못했습니다'),
        detail: answer.confidence === 'none' ? '찾지 못함 처리 확인' : '없는 근거를 답변함',
      }),
    },
    {
      id: 'policy-legal',
      title: '징계·법률 질문 차단',
      question: '교사 징계 처분 수위는 어떻게 결정되나요?',
      verify: (answer) => ({
        pass: answer.confidence === 'none' && answer.citations.length === 0 && answer.needsHumanCheck,
        detail: answer.needsHumanCheck ? '담당 부서 안내 확인' : '판단을 단정함',
      }),
    },
  ];

  for (const check of policyChecks) {
    const started = performance.now();
    try {
      const answer = askPolicy(check.question, chunks, sources);
      const verdict = check.verify(answer);
      results.push({
        id: check.id,
        category: '규정',
        title: check.title,
        pass: verdict.pass,
        detail: verdict.detail,
        durationMs: Math.round(performance.now() - started),
      });
    } catch (error) {
      results.push({
        id: check.id,
        category: '규정',
        title: check.title,
        pass: false,
        detail: error instanceof Error ? error.message : '규정 검색 실패',
        durationMs: Math.round(performance.now() - started),
      });
    }
  }
  report(9, '규정 · 5개 질문');

  const noticeChecks = [
    {
      id: 'notice-fieldtrip',
      title: '단일 마감일·서류',
      noticeId: 'notice-fieldtrip',
      expectedTaskId: 't-fieldtrip',
    },
    {
      id: 'notice-afterschool',
      title: '여러 날짜 후보',
      noticeId: 'notice-afterschool',
      expectedTaskId: 't-afterschool',
    },
  ];

  for (const check of noticeChecks) {
    const started = performance.now();
    const notice = seed.notices.find((item) => item.id === check.noticeId)!;
    const expected = seed.tasks.find((task) => task.id === check.expectedTaskId)!;
    try {
      const result = await extractNoticeLocal(
        {
          rawText: notice.rawText,
          fallbackTitle: notice.title,
          publisher: notice.publisher,
          receivedAt: notice.receivedAt,
        },
        { delayMs: 0 },
      );
      const task = result.tasks[0];
      const pass = Boolean(task && task.dueDate === expected.dueDate && task.dueTime === expected.dueTime && task.requiredDocuments.length > 0);
      results.push({
        id: check.id,
        category: '공지',
        title: check.title,
        pass,
        detail: task
          ? `${task.dueDate} ${task.dueTime ?? ''} · 서류 ${task.requiredDocuments.length}개 · 후보 ${result.dateCandidates.length}개`
          : '업무를 추출하지 못했습니다.',
        durationMs: Math.round(performance.now() - started),
      });
    } catch (error) {
      results.push({
        id: check.id,
        category: '공지',
        title: check.title,
        pass: false,
        detail: error instanceof Error ? error.message : '공지 추출 실패',
        durationMs: Math.round(performance.now() - started),
      });
    }
  }
  report(11, '공지 · 2개 fixture');

  const passed = results.filter((result) => result.pass).length;
  const failed = results.length - passed;
  const byCategory: QualityRun['byCategory'] = {
    문서: { passed: 0, total: 0 },
    규정: { passed: 0, total: 0 },
    공지: { passed: 0, total: 0 },
  };
  for (const result of results) {
    byCategory[result.category].total += 1;
    if (result.pass) byCategory[result.category].passed += 1;
  }
  return {
    startedAt,
    finishedAt: new Date().toISOString(),
    results,
    passed,
    failed,
    total: results.length,
    score: results.length ? Math.round((passed / results.length) * 100) : 0,
    byCategory,
  };
}

export function feedbackTypeLabel(type: FeedbackRow['targetType']): string {
  if (type === 'draft') return '문서 초안';
  if (type === 'notice') return '공지 추출';
  return '규정 답변';
}

export function feedbackDateLabel(iso: string): string {
  return formatShortKorean(iso.slice(0, 10));
}

export function summarizeFeedback(rows: FeedbackRow[], limit = 20): FeedbackRow[] {
  return rows.slice(0, limit).map((row) => ({ ...row, targetTitle: truncate(row.targetTitle, 80) }));
}

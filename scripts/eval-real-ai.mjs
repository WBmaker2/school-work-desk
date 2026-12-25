#!/usr/bin/env node
/**
 * 실제 Gemini 3.5 Flash Lite 원격 AI 품질 점검 (BYOK).
 *
 * 사용:
 *   npm run dev
 *   GEMINI_API_KEY=... node scripts/eval-real-ai.mjs
 *
 * 서버의 /api/ai 를 통해 4개 작업을 실행하고, 결정 가능한 기준만 검사한다.
 * 키는 이 스크립트가 환경 변수에서 읽어 요청 헤더로만 전달하며 저장하거나 출력하지 않는다.
 */

const BASE_URL = (process.env.AI_EVAL_BASE_URL ?? 'http://127.0.0.1:5173').replace(/\/+$/, '');
const GEMINI_API_KEY = process.env.GEMINI_API_KEY?.trim() ?? '';

const FIELD_TRIP_EVIDENCE = [
  {
    sourceId: 'reg-2026-003',
    title: '2026학년도 현장체험학습 운영 지침',
    clause: '제5조 2항',
    page: 3,
    text: '현장체험학습을 실시하려는 학교는 체험일 7일 전까지 학부모 동의서를 제출받아야 한다.',
  },
  {
    sourceId: 'reg-2026-003',
    title: '2026학년도 현장체험학습 운영 지침',
    clause: '제7조 1항',
    page: 4,
    text: '현장체험학습에는 참여 인원 40명당 1명 이상의 안전 요원을 배치하여야 한다.',
  },
  {
    sourceId: 'reg-2026-003',
    title: '2026학년도 현장체험학습 운영 지침',
    clause: '제9조 1항',
    page: 5,
    text: '학교는 현장체험학습 실시 전까지 참여 학생 전원을 대상으로 교육활동보험 또는 이에 준하는 보험에 가입하여야 한다.',
  },
];

const NOTICE_TEXT = `2026학년도 겨울방학 늘봄학교 운영 계획 제출 안내

1. 제출 기한: 2026. 12. 15.(화) 17:00까지
2. 제출처: 동부교육지원청 늘봄교육팀
3. 제출 서류: 운영 계획서 1부, 안전관리 계획 1부, 강사 명부 1부
4. 운영 기간: 2026. 12. 22.(화) ~ 2027. 1. 9.(토)
5. 유의 사항: 학생 안전을 위한 비상 연락망과 프로그램별 담당 교사를 명시하여 주시기 바랍니다.`;

const CASES = [
  {
    id: 'docGenerate',
    label: '현장체험학습 계획서',
    task: 'docGenerate',
    input: {
      type: 'plan',
      templateTitle: '현장체험학습 계획서',
      requiredSections: ['목적', '추진 근거', '운영 개요', '세부 일정', '안전 계획', '소요 예산', '붙임'],
      schoolName: '한샘초등학교',
      teacherName: '김하늘',
      memo:
        '3학년 전체 46명이 12월 18일 국립과천과학관으로 겨울 현장체험학습을 갑니다. ' +
        '전세버스 2대 600,000원, 입장료 184,000원, 체험 프로그램 230,000원, 교육활동보험 92,000원입니다. ' +
        '안전 요원 2명을 배치하고, 학부모 동의서와 결과 보고서를 챙겨야 합니다.',
      sensitivity: 'yellow',
      evidence: FIELD_TRIP_EVIDENCE,
    },
  },
  {
    id: 'policyAsk',
    label: '학부모 동의서 기한',
    task: 'policyAsk',
    input: {
      question: '현장체험학습 학부모 동의서는 언제까지 받아야 하나요?',
      sensitivity: 'green',
      evidence: FIELD_TRIP_EVIDENCE,
    },
  },
  {
    id: 'noticeExtract',
    label: '늘봄학교 계획 제출 공지',
    task: 'noticeExtract',
    input: {
      title: '2026학년도 겨울방학 늘봄학교 운영 계획 제출 안내',
      publisher: '동부교육지원청 늘봄교육팀',
      receivedAt: '2026-12-06',
      sensitivity: 'green',
      rawText: NOTICE_TEXT,
      dateCandidates: [
        { date: '2026-12-15', time: '17:00', quote: '제출 기한: 2026. 12. 15.(화) 17:00까지' },
        { date: '2026-12-22', time: '', quote: '운영 기간: 2026. 12. 22.(화) ~ 2027. 1. 9.(토)' },
      ],
    },
  },
  {
    id: 'briefingGenerate',
    label: '주간 브리핑',
    task: 'briefingGenerate',
    input: {
      weekLabel: '2026년 12월 2주',
      dueThisWeek: [
        { title: '현장체험학습 계획서 제출', dueDate: '2026-12-10', dueTime: '17:00', owner: '김하늘' },
        { title: '급식 만족도 설문 참여', dueDate: '2026-12-11', owner: '박서준' },
        { title: '시설 안전 점검표 제출', dueDate: '2026-12-12', owner: '이지은' },
      ],
      delayed: [{ title: '학부모 상담 주간 결과 제출', dueDate: '2026-12-05', owner: '김하늘' }],
      nextWeek: [
        { title: '겨울방학 늘봄학교 운영 계획 제출', dueDate: '2026-12-15', owner: '박서준' },
        { title: '겨울 현장체험학습 실시', dueDate: '2026-12-18', owner: '김하늘' },
      ],
      docsMissing: [
        { title: '겨울방학 늘봄학교 운영 계획', dueDate: '2026-12-15', owner: '박서준' },
        { title: '현장체험학습 결과 보고서', dueDate: '2026-12-24', owner: '김하늘' },
      ],
      byOwner: [
        { name: '김하늘', count: 3, high: 2 },
        { name: '박서준', count: 2, high: 1 },
        { name: '이지은', count: 1, high: 1 },
      ],
    },
  },
];

function includesAny(text, needles) {
  return needles.some((needle) => text.includes(needle));
}

function budgetTotal(budget) {
  return (budget ?? []).reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
}

function evaluate(id, data) {
  if (id === 'docGenerate') {
    const content = data.contentMarkdown ?? '';
    const missing = ['목적', '추진 근거', '운영 개요', '세부 일정', '안전 계획', '소요 예산', '붙임'].filter(
      (section) => !content.includes(section),
    );
    const total = budgetTotal(data.budget);
    return {
      checks: [
        { name: 'titleOptions 3개', pass: (data.titleOptions ?? []).length === 3 },
        { name: '필수 항목 7개', pass: missing.length === 0, detail: missing.join(', ') || '모두 포함' },
        { name: '예산 합계 1,106,000원', pass: total === 1106000, detail: `합계 ${total.toLocaleString('ko-KR')}원` },
        { name: '유효 인용 1개 이상', pass: (data.citations ?? []).length >= 1, detail: `${(data.citations ?? []).length}개` },
        { name: '학부모 동의서 언급', pass: content.includes('동의서') },
        { name: '안전 요원 언급', pass: content.includes('안전 요원') },
      ],
    };
  }
  if (id === 'policyAsk') {
    const answer = data.answer ?? '';
    return {
      checks: [
        { name: '7일 기한 답변', pass: includesAny(answer, ['7일', '칠일', '7일 전']) },
        { name: '유효 인용 1개 이상', pass: (data.citations ?? []).length >= 1, detail: `${(data.citations ?? []).length}개` },
        { name: '제5조 2항 인용', pass: (data.citations ?? []).some((citation) => citation.clause?.includes('제5조')) },
        { name: '신뢰도 high/medium', pass: ['high', 'medium'].includes(data.confidence), detail: data.confidence },
      ],
    };
  }
  if (id === 'noticeExtract') {
    const task = data.tasks?.[0];
    const docs = task?.requiredDocuments ?? [];
    return {
      checks: [
        { name: '업무 1개 이상', pass: Boolean(task), detail: task?.title ?? '없음' },
        { name: '마감일 2026-12-15', pass: task?.dueDate === '2026-12-15', detail: task?.dueDate ?? '없음' },
        { name: '마감 시간 17:00', pass: task?.dueTime === '17:00', detail: task?.dueTime ?? '없음' },
        { name: '필요 서류 2개 이상', pass: docs.length >= 2, detail: docs.join(', ') || '없음' },
        { name: '원문 근거', pass: Boolean(task?.sourceQuote) },
      ],
    };
  }
  const narrative = data.narrative ?? '';
  return {
    checks: [
      { name: '브리핑 80자 이상', pass: narrative.length >= 80, detail: `${narrative.length}자` },
      { name: '이번 주 마감 언급', pass: includesAny(narrative, ['이번 주', '마감']) },
      { name: '지연 업무 언급', pass: includesAny(narrative, ['지연', '늦']) },
      { name: '다음 주 준비 언급', pass: includesAny(narrative, ['다음 주', '준비']) },
      { name: '문서 없는 일 언급', pass: includesAny(narrative, ['문서', '초안']) },
    ],
  };
}

async function main() {
  const statusResponse = await fetch(`${BASE_URL}/api/ai`, { headers: { Accept: 'application/json' } });
  const status = await statusResponse.json();
  if (!status.available) {
    console.error('원격 AI가 비활성화되어 있습니다. 서버의 AI_LOCAL_ONLY 설정을 확인해 주세요.');
    process.exit(2);
  }
  if (!GEMINI_API_KEY) {
    console.error('GEMINI_API_KEY 환경 변수에 Gemini API 키를 넣어 주세요.');
    process.exit(2);
  }
  const filter = process.argv[2];
  const cases = filter
    ? CASES.filter((testCase) => testCase.id === filter || testCase.label.includes(filter))
    : CASES;
  if (!cases.length) {
    console.error(`점검 대상을 찾지 못했습니다: ${filter}`);
    process.exit(2);
  }
  console.log(`원격 AI 품질 점검 · ${status.model} · Gemini BYOK · ${BASE_URL} · ${cases.length}개`);

  const results = [];
  for (const testCase of cases) {
    const started = Date.now();
    const response = await fetch(`${BASE_URL}/api/ai`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-byok-gemini-key': GEMINI_API_KEY },
      body: JSON.stringify({ task: testCase.task, input: testCase.input }),
    });
    const payload = await response.json();
    const elapsed = Date.now() - started;
    if (!response.ok) {
      results.push({
        id: testCase.id,
        label: testCase.label,
        pass: false,
        elapsed,
        error: payload?.error?.message ?? `HTTP ${response.status}`,
      });
      continue;
    }
    const evaluation = evaluate(testCase.id, payload.data);
    results.push({
      id: testCase.id,
      label: testCase.label,
      pass: evaluation.checks.every((check) => check.pass),
      elapsed,
      model: payload.model,
      provider: payload.provider,
      usage: payload.usage,
      checks: evaluation.checks,
      preview:
        testCase.id === 'docGenerate'
          ? payload.data.title
          : testCase.id === 'policyAsk'
            ? payload.data.answer.slice(0, 160)
            : testCase.id === 'noticeExtract'
              ? payload.data.tasks?.[0]?.title
              : payload.data.narrative.slice(0, 160),
    });
  }

  console.log(JSON.stringify({ model: status.model, results }, null, 2));
  const failed = results.filter((result) => !result.pass);
  if (failed.length) {
    console.error(`품질 점검 실패: ${failed.map((result) => result.label).join(', ')}`);
    process.exit(1);
  }
  console.log(`모든 원격 AI 품질 점검 통과 · ${results.length}/${results.length}`);
}

main().catch((error) => {
  console.error('품질 점검 실행 실패:', error instanceof Error ? error.message : error);
  process.exit(1);
});

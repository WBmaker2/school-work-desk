import type {
  BudgetItem,
  DocType,
  GeneratedDraft,
  GeneratedTone,
  ScheduleItem,
  Sensitivity,
  SourceChunk,
  SourceDocument,
} from '../../types';
import { addDaysISO, formatKoreanDate, scheduleToMarkdown, todayISO } from '../dates';
import { budgetToMarkdown, defaultPlanBudget, parseBudgetFromMemo, sumBudget } from '../budget';
import { findRelevantCitations } from './localPolicy';
import { truncate, wait } from '../utils';

export interface DraftGenerationInput {
  type: DocType;
  templateTitle: string;
  requiredSections: string[];
  schoolName: string;
  teacherName: string;
  memo: string;
  sensitivity: Sensitivity;
  masked: boolean;
  chunks: SourceChunk[];
  sources: SourceDocument[];
  tone?: 'formal' | 'concise' | 'warm';
}

const TOPIC_HINTS = [
  '현장체험학습',
  '체험학습',
  '운동회',
  '축제',
  '학예회',
  '급식',
  '독서',
  '안전 점검',
  '안전점검',
  '겨울방학',
  '늘봄',
  '캠프',
  '봉사활동',
  '진로',
  '상담',
  '연수',
  '수학여행',
  '체육대회',
  '학교폭력예방',
];

export function inferTopic(memo: string, templateTitle: string): string {
  for (const hint of TOPIC_HINTS) {
    if (memo.includes(hint)) return hint.replace('안전점검', '안전 점검');
  }
  const firstLine = memo.split(/\n|\./)[0]?.trim() ?? '';
  const cleaned = firstLine
    .replace(/\d{4}학년도|\d{4}년/g, '')
    .replace(/[0-9]+월\s*[0-9]+일/g, '')
    .replace(/(합니다|했습니다|입니다|하고|하려고|위해|대한|관한)/g, '')
    .replace(/[^\s가-힣]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (cleaned.length >= 4 && cleaned.length <= 24) return cleaned;
  return templateTitle
    .replace(/계획서|보고서|기안문|가정통신문|통지문|운영|양식/g, '')
    .trim() || '학교 업무';
}

function currentSchoolYear(): string {
  return String(new Date().getFullYear());
}

function buildTitleOptions(type: DocType, topic: string): string[] {
  const year = currentSchoolYear();
  const cleanTopic = topic.replace(/안내$/, '').trim();
  const options =
    type === 'plan'
      ? [
          `${year}학년도 ${cleanTopic} 계획서`,
          `${year}학년도 ${cleanTopic} 운영 계획`,
          `${cleanTopic} 추진 계획(안)`,
        ]
      : type === 'report'
        ? [
            `${year}학년도 ${cleanTopic} 결과 보고서`,
            `${cleanTopic} 운영 결과 보고`,
            `${cleanTopic} 추진 결과 및 개선 방안`,
          ]
        : type === 'letter'
          ? [`[가정통신문] ${cleanTopic} 안내`, `${cleanTopic} 안내 말씀`, `[안내] ${cleanTopic}`]
          : type === 'draft'
            ? [`${year}학년도 ${cleanTopic} 시행`, `[시행] ${cleanTopic}`, `${cleanTopic} 협조 요청`]
            : [`${cleanTopic} 안내`, `[통지] ${cleanTopic}`, `${cleanTopic} 일정 및 제출 안내`];
  return [...new Set(options)];
}

function inferVenue(memo: string): string {
  const explicit = memo.match(/(?:장소|방문지|체험지)\s*[:：]?\s*([^\n,.;]+)/);
  if (explicit) return truncate(explicit[1].trim(), 30);
  const known = [
    '국립과천과학관',
    '국립중앙과학관',
    '서울대공원',
    '롯데월드',
    '에버랜드',
    '국립민속박물관',
    '서울숲',
    '한강공원',
    '지역도서관',
    '학교 운동장',
    '과학관',
    '미술관',
    '박물관',
  ];
  return known.find((place) => memo.includes(place)) ?? '체험 장소(교사 확인)';
}

function inferEventDate(memo: string): string {
  const candidates = extractMemoDates(memo);
  if (!candidates.length) return addDaysISO(todayISO(), 14);
  const eventCandidate = candidates.find((candidate) =>
    /체험|행사|실시|방문|캠프|운동회|축제/.test(candidate.quote),
  );
  return (eventCandidate ?? candidates[0]).date;
}

function extractMemoDates(memo: string): Array<{ date: string; quote: string }> {
  const results: Array<{ date: string; quote: string }> = [];
  const seen = new Set<string>();
  const patterns: Array<{ regex: RegExp; build: (m: RegExpMatchArray) => string }> = [
    {
      regex: /(\d{4})\s*[.\-/년]\s*(\d{1,2})\s*[.\-/월]\s*(\d{1,2})\s*일?/g,
      build: (m) => `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`,
    },
    {
      regex: /(\d{1,2})\s*월\s*(\d{1,2})\s*일/g,
      build: (m) => `${new Date().getFullYear()}-${m[1].padStart(2, '0')}-${m[2].padStart(2, '0')}`,
    },
  ];
  for (const pattern of patterns) {
    pattern.regex.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = pattern.regex.exec(memo)) !== null) {
      const date = pattern.build(match);
      if (seen.has(date)) continue;
      seen.add(date);
      results.push({ date, quote: memo.slice(Math.max(0, match.index - 25), match.index + match[0].length + 25) });
    }
  }
  return results;
}

function buildSchedule(type: DocType, eventDate: string): ScheduleItem[] {
  if (type === 'plan') {
    return [
      { date: addDaysISO(eventDate, -9), item: '계획 확정 및 학교장 승인', note: '내부 결재' },
      { date: addDaysISO(eventDate, -7), item: '학부모 안내 및 동의서 배부', note: '제출 기한 확인' },
      { date: addDaysISO(eventDate, -3), item: '사전 안전 교육', note: '학생 대상 1시간 이상' },
      { date: eventDate, item: '현장체험학습 실시', note: '인솔·안전 요원 배치' },
      { date: addDaysISO(eventDate, 7), item: '결과 보고서 제출', note: '체험일로부터 7일 이내' },
    ];
  }
  if (type === 'report') {
    return [
      { date: addDaysISO(eventDate, -1), item: '결과 자료 취합', note: '사진·참여 인원·만족도' },
      { date: addDaysISO(eventDate, 2), item: '결과 보고서 초안 작성', note: '담당 교사' },
      { date: addDaysISO(eventDate, 5), item: '학교장 보고', note: '개선 사항 포함' },
    ];
  }
  return [];
}

function uniqueBudget(items: BudgetItem[]): BudgetItem[] {
  const seen = new Set<string>();
  return items.filter((item) => {
    if (seen.has(item.item)) return false;
    seen.add(item.item);
    return true;
  });
}

function citationLines(citations: GeneratedDraft['citations']): string[] {
  return citations.map((citation) => {
    const clause = citation.clause ? ` ${citation.clause}` : '';
    return `- 「${citation.title}」${clause}`;
  });
}

function planBody(input: {
  title: string;
  topic: string;
  schoolName: string;
  teacherName: string;
  memo: string;
  audience: string;
  venue: string;
  eventDate: string;
  budget: BudgetItem[];
  citations: GeneratedDraft['citations'];
  attachments: string[];
}): string {
  const { title, topic, schoolName, teacherName, memo, audience, venue, eventDate, budget, citations, attachments } = input;
  const safetyPeople = memo.match(/안전\s*요원\s*(\d+)\s*명/);
  const safetyCount = safetyPeople ? `${safetyPeople[1]}명` : '참여 인원 40명당 1명 이상';
  const purpose = `${audience}의 ${topic}을 안전하고 교육적으로 운영`;
  return `# ${title}

> ${purpose}하기 위한 추진 계획을 수립하고자 함

## 1. 목적

가. 교실 밖 실제 환경에서 배우는 체험 중심 교육활동을 운영한다.
나. ${audience}의 자율성과 공동체 역량을 기른다.
다. 사전 안전 교육과 충분한 인솔 인력을 통해 안전한 ${topic}을 추진한다.

## 2. 추진 근거

${citationLines(citations).join('\n') || `- ${schoolName} 2026학년도 교육과정 운영 계획`}
- ${schoolName} 학교안전관리 규정

## 3. 운영 개요

| 구분 | 내용 |
| --- | --- |
| 대상 | ${audience} |
| 일시 | ${formatKoreanDate(eventDate)}(예정) |
| 장소 | ${venue} |
| 인솔 | 담임교사 및 안전 요원 ${safetyCount} |
| 담당 | ${teacherName} |

## 4. 세부 일정

${scheduleToMarkdown(buildSchedule('plan', eventDate))}

## 5. 안전 계획

가. 출발 전 참여 인원을 확인하고, 인솔 교사와 안전 요원의 역할을 나눈다.
나. 참여 인원 40명당 안전 요원 1명 이상을 배치한다.
다. 학생을 대상으로 교통·화재·미아 발생 시 행동 요령을 사전 교육한다.
라. 비상 연락망과 응급처치 키트를 인솔 교사가 휴대한다.
마. 체험일 3일 전까지 학부모에게 일정과 준비물을 안내한다.

## 6. 소요 예산

${budget.length ? budgetToMarkdown(budget) : '예산 항목은 학교 예산 편성 후 확정한다.'}

## 7. 기대 효과

가. ${audience}이 교과에서 배운 내용을 실제 환경과 연결한다.
나. 학급 공동체 활동을 통해 협력과 배려를 배운다.
다. 운영 결과를 다음 학기 교육활동 계획에 반영한다.

## 붙임

${attachments.map((item, index) => `${index + 1}. ${item} 1부`).join('\n')}`;
}

function reportBody(input: {
  title: string;
  topic: string;
  schoolName: string;
  teacherName: string;
  eventDate: string;
  budget: BudgetItem[];
  citations: GeneratedDraft['citations'];
  attachments: string[];
}): string {
  const { title, topic, schoolName, teacherName, eventDate, budget, citations, attachments } = input;
  return `# ${title}

> ${topic}의 추진 결과를 정리하고 개선 사항을 도출하여 보고함

## 1. 개요

| 구분 | 내용 |
| --- | --- |
| 사업명 | ${topic} |
| 추진 일시 | ${formatKoreanDate(eventDate)} |
| 담당 | ${teacherName} |
| 대상 | ${schoolName} 학생 및 교직원 |

## 2. 추진 내용

가. 사전 계획을 수립하고 참여 인원과 안전 관리 방안을 확인하였다.
나. 행사 진행 중 안전 요원과 인솔 교사를 배치하여 학생을 관리하였다.
다. 참여 결과와 현장 의견을 수집하였다.

## 3. 결과

가. 계획한 일정과 프로그램을 정상적으로 운영하였다.
나. 참여 학생의 만족도와 현장 의견을 바탕으로 운영상 특이사항을 정리하였다.
다. 안전사고 없이 행사를 마무리하였다.

## 4. 개선점

가. 사전 안내 시 준비물과 집결 시간을 더 명확히 안내한다.
나. 참여 인원에 맞추어 안전 요원 배치를 탄력적으로 조정한다.
다. 결과 자료를 다음 학기 계획 수립에 반영한다.

## 5. 소요 예산

${budget.length ? budgetToMarkdown(budget) : '최종 집행 내역은 학교 예산 담당 부서와 확인한다.'}

## 6. 추진 근거

${citationLines(citations).join('\n') || `- ${schoolName} 2026학년도 교육과정 운영 계획`}

## 붙임

${attachments.map((item, index) => `${index + 1}. ${item} 1부`).join('\n')}`;
}

function draftBody(input: {
  title: string;
  topic: string;
  schoolName: string;
  teacherName: string;
  citations: GeneratedDraft['citations'];
  attachments: string[];
}): string {
  const { title, topic, schoolName, teacherName, citations, attachments } = input;
  return `# ${title}

## 수신

각 학년부장

## 경유

교무실

## 제목

${topic} 관련 협조 요청

## 본문

1. ${schoolName} 교육활동 운영에 협조해 주셔서 감사합니다.
2. ${topic}과 관련하여 아래와 같이 협조를 요청하니, 기한 내 제출하여 주시기 바랍니다.
   가. 제출 내용: ${topic} 관련 자료
   나. 제출 기한: 해당 업무 담당자 확인 후 기재
   다. 제출 방법: 교무실 문서함
3. 관련 근거는 다음과 같습니다.
${citationLines(citations).join('\n') || '   - 학교 교육과정 운영 계획'}

## 붙임

${attachments.map((item, index) => `${index + 1}. ${item} 1부`).join('\n')}

## 시행일

${formatKoreanDate(todayISO())}

담당: ${teacherName}`;
}

function letterContent(input: {
  title: string;
  topic: string;
  audience: string;
  eventDate: string;
  venue: string;
  tone?: 'formal' | 'concise' | 'warm';
  attachments: string[];
  citations: GeneratedDraft['citations'];
}): string {
  const { title, topic, audience, eventDate, venue, tone = 'formal', attachments, citations } = input;
  const intros = {
    formal: `학부모님께 안내드립니다. ${topic}와 관련하여 아래와 같이 안내하오니 확인해 주시기 바랍니다.`,
    concise: `${topic}와 관련하여 아래와 같이 안내드립니다.`,
    warm: `학부모님, 안녕하십니까. ${topic}를 준비하며 학부모님께 꼭 전하고 싶은 내용을 정리했습니다.`,
  };
  const closing = {
    formal: '바쁘시더라도 기한 내 제출과 확인에 협조해 주시기 바랍니다.',
    concise: '일정을 확인하신 후 기한 내 제출해 주세요.',
    warm: '아이들의 안전하고 즐거운 활동을 위해 학부모님의 협조를 부탁드립니다.',
  };
  return `# ${title}

## 대상

${audience} 학부모님

## 일시

${formatKoreanDate(eventDate)}(예정)

## 내용

${intros[tone]}

1. ${topic}는 ${formatKoreanDate(eventDate)}에 ${venue}에서 진행할 예정입니다.
2. 참여 전 준비물과 집결 시간은 담임교사가 별도로 안내합니다.
3. 참여를 원하는 경우 아래 제출 기한을 확인해 주세요.

## 유의 사항

- 학생의 건강 상태를 확인하시고, 참여가 어려우면 담임교사에게 미리 알려 주세요.
- 개인정보가 담긴 서류는 담임교사에게 직접 제출해 주세요.
- 일정은 학교 사정에 따라 변경될 수 있으며, 변경 시 별도 안내합니다.

${citationLines(citations).length ? `## 관련 근거\n\n${citationLines(citations).join('\n')}\n` : ''}
## 문의

${input.title.includes('가정') ? '담임교사 및 교무실' : '담임교사'}

${closing}

## 붙임

${attachments.length ? attachments.map((item, index) => `${index + 1}. ${item} 1부`).join('\n') : '없음'}`;
}

function noticeBody(input: {
  title: string;
  topic: string;
  teacherName: string;
  eventDate: string;
  venue: string;
  citations: GeneratedDraft['citations'];
  attachments: string[];
}): string {
  const { title, topic, teacherName, eventDate, venue, citations, attachments } = input;
  return `# ${title}

## 수신자

학생 및 학부모

## 내용

1. ${topic}와 관련하여 아래와 같이 안내드립니다.
2. 일시: ${formatKoreanDate(eventDate)}
3. 장소: ${venue}
4. 준비물: 담임교사 안내 참조

## 기한

${formatKoreanDate(eventDate)}까지

## 유의 사항

- 일정 변경 시 학교 홈페이지와 가정통신문으로 다시 안내합니다.
- 문의 사항은 담임교사에게 연락해 주세요.

## 문의

${teacherName} (${input.title.includes('가정') ? '교무실' : '담임교사'})

${citationLines(citations).length ? `## 관련 근거\n\n${citationLines(citations).join('\n')}\n` : ''}
## 붙임

${attachments.length ? attachments.map((item, index) => `${index + 1}. ${item} 1부`).join('\n') : '없음'}`;
}

function buildChecklist(type: DocType): GeneratedDraft['checklist'] {
  const base: Array<{ id: string; label: string; required: boolean }> = [
    { id: 'c1', label: '날짜·장소를 원본 공지와 대조', required: true },
    { id: 'c2', label: '민감정보 포함 여부 확인', required: true },
    { id: 'c3', label: 'HWPX 서식 검증 실행', required: true },
  ];
  const extra =
    type === 'plan'
      ? [
          { id: 'p1', label: '학교장 승인', required: true },
          { id: 'p2', label: '학부모 동의서 배부·회수', required: true },
          { id: 'p3', label: '안전 요원 배치 확인', required: true },
          { id: 'p4', label: '교육활동보험 가입', required: true },
          { id: 'p5', label: '예산 합계 확인', required: true },
        ]
      : type === 'report'
        ? [
            { id: 'r1', label: '참여 인원·결과 자료 취합', required: true },
            { id: 'r2', label: '개선점 작성', required: true },
            { id: 'r3', label: '학교장 보고', required: true },
          ]
        : type === 'draft'
          ? [
              { id: 'd1', label: '수신·경유 확인', required: true },
              { id: 'd2', label: '붙임 확인', required: true },
              { id: 'd3', label: '시행일 확인', required: true },
              { id: 'd4', label: '학교장 결재', required: true },
            ]
          : type === 'letter'
            ? [
                { id: 'l1', label: '대상·일시·장소 확인', required: true },
                { id: 'l2', label: '개인정보 마스킹 확인', required: true },
                { id: 'l3', label: '문의처 확인', required: true },
                { id: 'l4', label: '발송 전 교감 검토', required: true },
              ]
            : [
                { id: 'n1', label: '수신자 확인', required: true },
                { id: 'n2', label: '제출 기한 확인', required: true },
                { id: 'n3', label: '문의처 확인', required: true },
              ];
  return [...extra, ...base].map((item) => ({ ...item, checked: false }));
}

function letterVariants(input: Parameters<typeof letterContent>[0]): GeneratedTone[] {
  return [
    { tone: 'formal', label: '정중한', body: letterContent({ ...input, tone: 'formal' }) },
    { tone: 'concise', label: '간결한', body: letterContent({ ...input, tone: 'concise' }) },
    { tone: 'warm', label: '친근한', body: letterContent({ ...input, tone: 'warm' }) },
  ];
}

export async function generateLocalDraft(
  input: DraftGenerationInput,
  options: { delayMs?: number } = {},
): Promise<GeneratedDraft> {
  if (input.sensitivity === 'red') {
    throw new Error('RED_SENSITIVITY');
  }
  await wait(options.delayMs ?? 950);
  const memo = input.memo.trim();
  const topic = inferTopic(memo, input.templateTitle);
  const titleOptions = buildTitleOptions(input.type, topic);
  const title = titleOptions[0];
  const eventDate = inferEventDate(memo);
  const venue = inferVenue(memo);
  const audienceMatch = memo.match(/(\d)\s*학년/);
  const audience = audienceMatch ? `${audienceMatch[1]}학년` : /전교생|전체/.test(memo) ? '전교생' : '학생';
  const studentCount =
    memo.match(/학생\s*(\d+)\s*명/) ??
    memo.match(/(\d+)\s*명\s*(?:학생|어린이)/) ??
    memo.match(/학생\s*(\d+)\s*인/);
  const audienceWithCount = studentCount ? `${audience} ${studentCount[1]}명` : audience;
  const schedule = buildSchedule(input.type, eventDate);

  let budget = parseBudgetFromMemo(memo);
  if (input.type === 'plan' && !budget.length) budget = defaultPlanBudget();
  budget = uniqueBudget(budget);

  const citationQuery =
    input.type === 'plan'
      ? `${topic} 계획 안전 동의서 보험 안전 요원`
      : input.type === 'report'
        ? `${topic} 결과 보고`
        : input.type === 'letter' || input.type === 'notice'
          ? `${topic} 학부모 안내 동의서 개인정보`
          : `${topic} 공문서 시행 붙임`;
  const citations = findRelevantCitations(citationQuery, input.chunks, input.sources, 3);

  const attachments =
    input.type === 'plan'
      ? topic.includes('체험')
        ? ['학부모 동의서', '안전 계획 및 비상 연락망', '교육활동보험 가입 증빙']
        : ['세부 운영 계획', '안전 관리 계획']
      : input.type === 'report'
        ? ['결과 사진', '참여 인원 명단', '만족도 조사 결과']
        : input.type === 'draft'
          ? ['관련 공문 사본', '세부 추진 계획']
          : input.type === 'letter'
            ? ['참가 신청서', '개인정보 수집·이용 동의서']
            : ['관련 안내문'];

  let contentMarkdown: string;
  let toneVariants: GeneratedTone[] | undefined;
  if (input.type === 'plan') {
    contentMarkdown = planBody({
      title,
      topic,
      schoolName: input.schoolName,
      teacherName: input.teacherName,
      memo,
      audience: audienceWithCount,
      venue,
      eventDate,
      budget,
      citations,
      attachments,
    });
  } else if (input.type === 'report') {
    contentMarkdown = reportBody({
      title,
      topic,
      schoolName: input.schoolName,
      teacherName: input.teacherName,
      eventDate,
      budget,
      citations,
      attachments,
    });
  } else if (input.type === 'draft') {
    contentMarkdown = draftBody({
      title,
      topic,
      schoolName: input.schoolName,
      teacherName: input.teacherName,
      citations,
      attachments,
    });
  } else if (input.type === 'letter') {
    const variants = letterVariants({
      title,
      topic,
      audience: audienceWithCount,
      eventDate,
      venue,
      attachments,
      citations,
    });
    toneVariants = variants;
    const chosen = variants.find((variant) => variant.tone === (input.tone ?? 'formal')) ?? variants[0];
    contentMarkdown = chosen.body;
  } else {
    contentMarkdown = noticeBody({
      title,
      topic,
      teacherName: input.teacherName,
      eventDate,
      venue,
      citations,
      attachments,
    });
  }

  const notes: string[] = [];
  if (!memo) notes.push('메모가 비어 있어 기본 문안으로 작성했습니다. 구체적인 대상·일시를 넣으면 초안이 좋아집니다.');
  const memoDates = extractMemoDates(memo);
  if (memoDates.length > 1) notes.push(`메모에 날짜 후보가 ${memoDates.length}개 있습니다. 일정을 확인해 주세요.`);
  if (!memoDates.length) notes.push('메모에서 날짜를 찾지 못해 기본 일정으로 작성했습니다. 날짜를 반드시 확인하세요.');
  if (budget.length) notes.push(`예산 ${budget.length}개 항목의 합계 ${sumBudget(budget).toLocaleString('ko-KR')}원을 코드로 계산했습니다.`);
  if (citations.length) notes.push(`규정 인용 ${citations.length}건을 출처와 함께 넣었습니다. 답변의 적용 조건을 확인하세요.`);
  if (input.masked) notes.push('AI에 보내기 전에 이름·연락처 등 개인정보를 마스킹했습니다.');
  if (/예시 금액/.test(JSON.stringify(budget))) notes.push('예산은 예시 금액입니다. 실제 견적과 학교 예산에 맞게 수정하세요.');
  notes.push('최종 발송·결재 전에 담당자가 내용과 서식을 확인해야 합니다.');

  return {
    titleOptions,
    title,
    topic,
    contentMarkdown,
    schedule,
    budget,
    attachments,
    citations,
    checklist: buildChecklist(input.type),
    toneVariants,
    notes,
  };
}

export function estimateDraftTokens(input: DraftGenerationInput, content: string): { tokensIn: number; tokensOut: number } {
  const base = input.memo.length + input.requiredSections.join(' ').length + 900;
  return {
    tokensIn: Math.max(800, Math.round(base / 2.1)),
    tokensOut: Math.max(600, Math.round(content.length / 2.1)),
  };
}

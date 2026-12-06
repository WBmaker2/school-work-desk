#!/usr/bin/env node
/**
 * OpenAI 호환 모의 AI 서버.
 * 실제 OpenCode 키 없이 원격 AI 경로(요청 → 서버 검증 → UI)를 검증할 때만 사용한다.
 */
import http from 'node:http';

const PORT = Number(process.env.MOCK_AI_PORT ?? 9099);

function json(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
  });
  res.end(body);
}

function extractInput(userContent) {
  const match = String(userContent ?? '').match(/\[INPUT_DATA\]\s*([\s\S]*?)\s*\[\/INPUT_DATA\]/);
  if (!match) return {};
  try {
    return JSON.parse(match[1]);
  } catch {
    return {};
  }
}

function firstQuote(evidence) {
  if (!Array.isArray(evidence) || !evidence.length) return null;
  const item = evidence[0];
  const sentence = String(item.text ?? '')
    .split(/(?<=[.!?])\s+/)
    .map((part) => part.trim())
    .find((part) => part.length >= 12);
  return {
    sourceId: item.sourceId,
    clause: item.clause,
    page: item.page,
    quote: sentence ?? String(item.text ?? '').slice(0, 160),
  };
}

function docResponse(input) {
  const title = `[모의 원격] ${input.templateTitle ?? '학교 문서'}`;
  const required = Array.isArray(input.requiredSections) && input.requiredSections.length
    ? input.requiredSections
    : ['목적', '운영 개요', '안전 계획', '붙임'];
  const content = [
    `# ${title}`,
    '',
    '> 원격 AI 연결 경로를 검증하기 위한 모의 초안입니다.',
    '',
    ...required.flatMap((section, index) => [
      `## ${index + 1}. ${section}`,
      '',
      `${section}에 대한 모의 내용입니다. 실제 제출 전에 교사가 확인해야 합니다.`,
      '',
    ]),
    '## 붙임',
    '',
    '1. 학부모 동의서 1부',
  ].join('\n');
  const valid = firstQuote(input.evidence);
  return {
    titleOptions: [title, `${input.templateTitle} 모의 운영 계획`, `${input.templateTitle} 추진 계획(안)`],
    title,
    topic: input.templateTitle ?? '학교 업무',
    contentMarkdown: content,
    schedule: [{ date: '2026-12-20', item: '모의 일정', note: '교사 확인' }],
    budget: [{ item: '모의 차량비', amount: 300000, note: '모의 금액' }],
    attachments: ['학부모 동의서'],
    citations: [
      ...(valid ? [valid] : []),
      { sourceId: 'fake-remote-source', clause: '제99조', quote: '이 인용은 모의 서버가 만든 가짜 출처입니다.' },
    ],
    checklist: required.map((section) => ({ label: `${section} 확인`, required: true })),
    notes: ['모의 원격 AI 응답입니다. 실제 API 연결 경로 검증용입니다.'],
    toneVariants:
      input.type === 'letter'
        ? [
            { tone: 'formal', label: '정중한', body: content },
            { tone: 'concise', label: '간결한', body: content.replace('모의 내용입니다.', '간결한 모의 내용입니다.') },
            { tone: 'warm', label: '친근한', body: content.replace('모의 내용입니다.', '친근한 모의 내용입니다.') },
          ]
        : undefined,
  };
}

function policyResponse(input) {
  const valid = firstQuote(input.evidence);
  if (!valid) {
    return {
      answer: '자료에서 근거를 찾지 못했습니다.',
      citations: [],
      conditions: [],
      exceptions: [],
      confidence: 'none',
      needsHumanCheck: true,
    };
  }
  return {
    answer: '제공된 근거에 따르면 해당 업무는 정해진 기한과 절차를 확인해 처리해야 합니다. 실제 적용 전에 담당자에게 확인하세요.',
    citations: [
      valid,
      { sourceId: 'fake-remote-source', clause: '제99조', quote: '가짜 인용은 서버에서 제거되어야 합니다.' },
    ],
    conditions: ['모의 적용 조건'],
    exceptions: ['모의 예외'],
    confidence: 'high',
    needsHumanCheck: false,
  };
}

function noticeResponse(input) {
  const candidate = Array.isArray(input.dateCandidates) ? input.dateCandidates[0] : null;
  return {
    noticeTitle: input.title ?? '모의 공지',
    publisher: input.publisher ?? '모의 발행처',
    receivedAt: input.receivedAt ?? '2026-12-06',
    tasks: candidate
      ? [
          {
            title: input.title ?? '모의 공지 업무',
            dueDate: candidate.date,
            dueTime: candidate.time,
            submissionTo: '모의 제출처',
            format: 'HWPX 1부',
            requiredDocuments: ['계획서'],
            priority: 'medium',
            sourceQuote: candidate.quote ?? '모의 공지 원문',
          },
        ]
      : [],
    ambiguities: candidate ? ['모의 서버 응답입니다. 날짜를 확인하세요.'] : ['마감일을 찾지 못했습니다.'],
  };
}

function briefingResponse(input) {
  return {
    narrative: `${input.weekLabel ?? '이번 주'}에는 마감 ${input.dueThisWeek?.length ?? 0}개, 지연 ${input.delayed?.length ?? 0}개, 문서가 필요한 일 ${input.docsMissing?.length ?? 0}개가 있습니다. 모의 원격 브리핑입니다.`,
    highlights: ['모의 원격 AI 브리핑'],
  };
}

const server = http.createServer(async (req, res) => {
  if (req.method !== 'POST' || !req.url?.endsWith('/chat/completions')) {
    return json(res, 404, { error: { message: 'Not found' } });
  }
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  let body;
  try {
    body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    return json(res, 400, { error: { message: 'Bad JSON' } });
  }
  const messages = Array.isArray(body.messages) ? body.messages : [];
  const system = messages.find((message) => message.role === 'system')?.content ?? '';
  const user = messages.find((message) => message.role === 'user')?.content ?? '';
  const task = String(system).match(/\[TASK:([a-zA-Z]+)\]/)?.[1] ?? '';
  const input = extractInput(user);
  let data;
  if (task === 'docGenerate') data = docResponse(input);
  else if (task === 'policyAsk') data = policyResponse(input);
  else if (task === 'noticeExtract') data = noticeResponse(input);
  else if (task === 'briefingGenerate') data = briefingResponse(input);
  else data = { error: 'unknown task' };

  const tokensIn = Math.max(1, Math.round((String(system).length + String(user).length) / 4));
  const content = JSON.stringify(data);
  const tokensOut = Math.max(1, Math.round(content.length / 4));
  console.log(`[mock-ai] ${task || 'unknown'} in=${tokensIn} out=${tokensOut}`);
  return json(res, 200, {
    id: `mock-${Date.now()}`,
    object: 'chat.completion',
    model: body.model ?? 'deepseek-v4.1-flash',
    choices: [{ index: 0, message: { role: 'assistant', content }, finish_reason: 'stop' }],
    usage: { prompt_tokens: tokensIn, completion_tokens: tokensOut, total_tokens: tokensIn + tokensOut },
  });
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`모의 AI 서버: http://127.0.0.1:${PORT}/v1`);
});

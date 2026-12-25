import { execFile } from 'node:child_process';
import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { buildSeedData } from '../src/data/seed';
import { askPolicy, searchChunks } from '../src/lib/ai/localPolicy';

const run = promisify(execFile);
const APP_BASE = (process.env.REAL_APP_BASE ?? 'https://school-work-desk-app.web.app').replace(/\/+$/, '');
const HWPX_PATH =
  process.env.REAL_HWPX ?? '/Volumes/ External Drive 256G/Download-Ex/2026학년도 겨울 현장체험학습 계획서.hwpx';

const seed = buildSeedData();

type Check = { name: string; pass: boolean; detail?: string };

async function hwpxChecks(): Promise<{ checks: Check[]; summary: Record<string, unknown> }> {
  const filename = path.basename(HWPX_PATH);
  const fileBase64 = (await readFile(HWPX_PATH)).toString('base64');
  const inspectResponse = await fetch(`${APP_BASE}/api/hwpx`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'inspect', fileBase64, filename }),
  });
  const inspection = await inspectResponse.json();
  const labels = [...new Set((inspection.fields ?? []).map((field: { label: string }) => field.label))];
  const values = {
    대상: '3학년 3개 반, 학생 69명',
    일시: '2026. 12. 19.(토) 09:00 ~ 16:00',
    장소: '국립중앙과학관',
    인솔: '담임교사 3명, 안전 요원 2명',
    이동: '전세버스 3대',
  };
  const fillResponse = await fetch(`${APP_BASE}/api/hwpx`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'fill', fileBase64, filename, values, preview: true }),
  });
  const preview = await fillResponse.json();
  const checks: Check[] = [
    { name: '실제 HWPX 라벨 탐지', pass: inspectResponse.ok && labels.length >= 10, detail: `${labels.length}개 라벨` },
    {
      name: '실제 HWPX 값 채우기',
      pass: fillResponse.ok && preview.filledCount >= 5 && preview.validation?.pass === true,
      detail: `${preview.filledCount}개 값 · 구조 검증 ${preview.validation?.pass ? '통과' : '실패'}`,
    },
    { name: 'SVG 조판 미리보기', pass: typeof preview.svg === 'string' && preview.svg.length > 1000, detail: `${preview.svg?.length ?? 0} bytes` },
  ];

  let downloadOk = false;
  let textCheck: Check = { name: '채운 HWPX 텍스트 확인', pass: false };
  const workdir = await mkdtemp(path.join(tmpdir(), 'school-real-hwpx-'));
  try {
    const downloadResponse = await fetch(`${APP_BASE}/api/hwpx`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'fill', fileBase64, filename, values, preview: false }),
    });
    const blob = Buffer.from(await downloadResponse.arrayBuffer());
    downloadOk = downloadResponse.ok && blob.length > 1000 && downloadResponse.headers.get('X-Hwpx-Validation') === 'pass';
    const filledPath = path.join(workdir, 'filled.hwpx');
    await writeFile(filledPath, blob);
    const markdownPath = path.join(workdir, 'filled.md');
    const cli = path.join(process.cwd(), 'node_modules', 'kordoc', 'dist', 'cli.js');
    await run(process.execPath, [cli, filledPath, '-o', markdownPath, '--silent'], { timeout: 120000 });
    const markdown = await readFile(markdownPath, 'utf8');
    const structure = ['## 목적', '## 운영 개요', '## 세부 일정', '## 안전 계획', '## 소요 예산', '## 붙임'].every((heading) =>
      markdown.includes(heading),
    );
    const changed = ['3학년 3개 반, 학생 69명', '국립중앙과학관', '전세버스 3대'].every((value) => markdown.includes(value));
    const oldValueGone = !markdown.includes('3학년 2개 반, 학생 46명') && !markdown.includes('국립과천과학관');
    textCheck = {
      name: '채운 HWPX 텍스트 확인',
      pass: downloadOk && structure && changed && oldValueGone,
      detail: `구조 ${structure ? '유지' : '깨짐'} · 새 값 ${changed ? '반영' : '누락'} · 이전 값 ${oldValueGone ? '교체' : '남음'}`,
    };
  } finally {
    await run('rm', ['-rf', workdir]).catch(() => undefined);
  }
  checks.push(textCheck);

  return {
    checks,
    summary: {
      filename,
      labels: labels.slice(0, 30),
      filledCount: preview.filledCount,
      validation: preview.validation,
      downloadOk,
    },
  };
}

const QUESTIONS = [
  {
    id: 'consent',
    question: '현장체험학습 학부모 동의율은 몇 퍼센트인가요?',
    expected: /70%|90%/,
  },
  {
    id: 'assistant',
    question: '보조인력은 몇 명당 1명 배치해야 하나요?',
    expected: /50명/,
  },
  {
    id: 'settlement',
    question: '현장체험학습 경비 정산은 언제까지 해야 하나요?',
    expected: /10일/,
  },
  {
    id: 'committee',
    question: '숙박형 현장체험학습 활성화위원회는 몇 명으로 구성하나요?',
    expected: /7명|10명/,
  },
  {
    id: 'inspection',
    question: '사전답사는 언제 생략할 수 있나요?',
    expected: /생략|학교운영위원회/,
  },
  {
    id: 'background',
    question: '안전요원의 성범죄 경력 조회는 언제 하나요?',
    expected: /채용 전|경력/,
  },
];

async function policyChecks(): Promise<{ checks: Check[]; results: Array<Record<string, unknown>> }> {
  const checks: Check[] = [];
  const results: Array<Record<string, unknown>> = [];
  for (const item of QUESTIONS) {
    const answer = askPolicy(item.question, seed.chunks, seed.sources);
    const citedGuide = answer.citations.some((citation) => citation.sourceId === 'reg-seoul-fieldtrip-2026');
    checks.push({
      name: `로컬 검색 · ${item.id}`,
      pass: item.expected.test(answer.answer) && answer.citations.length > 0 && citedGuide,
      detail: `${answer.confidence} · 출처 ${answer.citations.length}건 · ${answer.citations[0]?.clause ?? '없음'}`,
    });
    results.push({
      id: item.id,
      confidence: answer.confidence,
      answer: answer.answer,
      citations: answer.citations,
    });
  }

  const notFound = askPolicy('급식실 냉장고 온도 기준은 몇 도인가요?', seed.chunks, seed.sources);
  checks.push({
    name: '로컬 검색 · 자료에 없는 질문',
    pass: notFound.confidence === 'none' && notFound.citations.length === 0,
    detail: notFound.confidence,
  });

  // 실제 배포 Functions의 원격 AI에 실제 길라잡이 evidence를 보내 인용 검증까지 확인한다.
  for (const item of QUESTIONS.slice(0, 4)) {
    const evidence = searchChunks(item.question, seed.chunks, seed.sources, 4).map(({ chunk, source }) => ({
      sourceId: source.id,
      title: source.title,
      clause: chunk.clause,
      page: chunk.page,
      text: chunk.text,
    }));
    let lastError = '';
    let lastPayload: { model?: string; provider?: string; data?: { answer?: string; citations?: unknown[] } } | null = null;
    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        const response = await fetch(`${APP_BASE}/api/ai`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(process.env.GEMINI_API_KEY?.trim() ? { 'x-byok-gemini-key': process.env.GEMINI_API_KEY.trim() } : {}),
          },
          body: JSON.stringify({ task: 'policyAsk', input: { question: item.question, sensitivity: 'green', evidence } }),
        });
        lastPayload = await response.json();
        if (response.ok) {
          lastError = '';
          break;
        }
        lastError = (lastPayload as { error?: { message?: string } } | null)?.error?.message ?? `HTTP ${response.status}`;
      } catch (error) {
        lastError = error instanceof Error ? error.message : '요청 실패';
      }
      await new Promise((resolve) => setTimeout(resolve, 2500));
    }
    checks.push({
      name: `원격 AI · ${item.id}`,
      pass:
        !lastError &&
        item.expected.test(lastPayload?.data?.answer ?? '') &&
        (lastPayload?.data?.citations?.length ?? 0) > 0,
      detail: lastError
        ? lastError
        : `${lastPayload?.model ?? 'unknown'} · 출처 ${lastPayload?.data?.citations?.length ?? 0}건 · ${lastPayload?.provider ?? 'unknown'}`,
    });
  }

  return { checks, results };
}

async function main() {
  const hwpx = await hwpxChecks();
  const policy = await policyChecks();
  const checks = [...hwpx.checks, ...policy.checks];
  const failed = checks.filter((check) => !check.pass);
  console.log(
    JSON.stringify(
      {
        base: APP_BASE,
        hwpx: hwpx.summary,
        policy: policy.results.map((item) => ({
          id: item.id,
          confidence: item.confidence,
          answer: String(item.answer).slice(0, 120),
          citations: (item.citations as Array<{ clause?: string; page?: number }>).length,
        })),
        checks,
        passed: checks.length - failed.length,
        total: checks.length,
      },
      null,
      2,
    ),
  );
  if (failed.length) process.exit(1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});

import type { ChecklistItem, DocumentDraft, FormatCheck, FormatCheckIssue } from '../types';

export interface FormatCheckContext {
  requiredSections: string[];
  preset: string;
}

const DATE_ISO = /\b(20\d{2})-(\d{2})-(\d{2})\b/g;

export function checkDraftFormat(draft: DocumentDraft, context: FormatCheckContext): FormatCheck {
  const issues: FormatCheckIssue[] = [];
  const rules: FormatCheck['rules'] = {
    numbering: 'pass',
    margins: 'pass',
    font: 'pass',
    date: 'pass',
    attachments: 'pass',
  };
  const content = draft.contentMarkdown.trim();
  const headings = [...content.matchAll(/^##\s+(.+)$/gm)].map((match) => match[1].trim());
  const normalizedHeadings = headings.map((heading) => heading.replace(/^[0-9가-힣]+[.)]\s*/, '').trim());

  if (!content) {
    issues.push({
      severity: 'major',
      field: 'content',
      message: '문서 본문이 비어 있습니다.',
      fix: 'AI 초안을 만들거나 본문을 작성하세요.',
    });
    rules.numbering = 'fail';
  }

  const missingSections = context.requiredSections.filter((section) => {
    const clean = section.replace(/\s+/g, '');
    return !normalizedHeadings.some((heading) => heading.replace(/\s+/g, '').includes(clean));
  });
  if (missingSections.length) {
    issues.push({
      severity: 'major',
      field: 'sections',
      message: `필수 항목이 빠졌습니다: ${missingSections.join(', ')}`,
      fix: '문서실 템플릿의 필수 항목을 추가하세요.',
    });
    rules.numbering = 'warn';
  }

  if (['plan', 'report'].includes(draft.type)) {
    const unnumbered = headings.filter(
      (heading) => /^[가-힣]/.test(heading) && !/^\d/.test(heading) && !heading.startsWith('붙임'),
    );
    if (unnumbered.length > 0) {
      issues.push({
        severity: 'minor',
        field: 'numbering',
        message: '상위 항목부호가 없는 제목이 있습니다.',
        fix: '`## 1. 목적`처럼 상위 항목에 번호를 붙이세요.',
      });
      rules.numbering = 'warn';
    }
  }

  if (draft.type === 'draft' && !/^##\s*(수신|경유|제목|본문|붙임|시행일)/m.test(content)) {
    issues.push({
      severity: 'major',
      field: 'official-format',
      message: '기안문의 기본 항목(수신·본문·붙임·시행일)이 보이지 않습니다.',
      fix: '기안문 템플릿의 기본 항목을 복원하세요.',
    });
    rules.numbering = 'warn';
  }

  const isoMatches = [...content.matchAll(DATE_ISO)].map((match) => match[0]);
  if (isoMatches.length) {
    issues.push({
      severity: 'minor',
      field: 'date',
      message: `본문에 ISO 형식 날짜(${isoMatches.slice(0, 3).join(', ')})가 있습니다.`,
      fix: '공문서 날짜는 `2026. 12. 11.` 형식으로 바꾸세요.',
    });
    rules.date = 'warn';
  }
  if (/[0-9]{1,2}월\s*[0-9]{1,2}일/.test(content)) {
    issues.push({
      severity: 'minor',
      field: 'date',
      message: '`12월 11일`처럼 구어체 날짜 표기가 섞여 있습니다.',
      fix: '공문서 날짜 표기(`2026. 12. 11.`)로 통일하세요.',
    });
    rules.date = 'warn';
  }

  const attachmentsPresent = /##\s*붙임/.test(content) || draft.attachments.length > 0;
  if (['plan', 'report', 'draft'].includes(draft.type) && !attachmentsPresent) {
    issues.push({
      severity: 'major',
      field: 'attachments',
      message: '붙임 목록이 없습니다.',
      fix: '문서 끝에 `## 붙임`과 첨부 목록을 추가하세요.',
    });
    rules.attachments = 'fail';
  }
  if (draft.attachments.length > 0) {
    const missingAttachmentText = draft.attachments.filter((attachment) => !content.includes(attachment.replace(/\s+/g, ' ').trim()));
    if (missingAttachmentText.length) {
      issues.push({
        severity: 'minor',
        field: 'attachments',
        message: `붙임 목록과 본문이 일치하지 않습니다: ${missingAttachmentText.join(', ')}`,
        fix: '본문 하단 붙임 목록을 문서 정보의 붙임과 같게 맞추세요.',
      });
      rules.attachments = rules.attachments === 'fail' ? 'fail' : 'warn';
    }
  }

  const hasTallTitle = draft.title.length > 60;
  if (hasTallTitle) {
    issues.push({
      severity: 'minor',
      field: 'title',
      message: '제목이 60자를 넘습니다.',
      fix: '제목을 핵심 사업명 중심으로 줄이세요.',
    });
  }

  if (/TODO|TBD|○○○|미정|확인 후/.test(content)) {
    issues.push({
      severity: 'minor',
      field: 'placeholder',
      message: '확인 전 자리표시자 또는 미정 표현이 남아 있습니다.',
      fix: '제출 전에 실제 날짜·담당·금액으로 바꾸세요.',
    });
  }

  const incomplete = draft.checklist.filter((item) => item.required && !item.checked);
  if (incomplete.length) {
    issues.push({
      severity: 'minor',
      field: 'checklist',
      message: `필수 확인 항목 ${incomplete.length}개가 남아 있습니다.`,
      fix: incomplete.map((item) => item.label).join(', '),
    });
  }

  if (!['plan', 'report', 'draft', 'letter', 'notice'].includes(draft.type)) {
    issues.push({ severity: 'info', field: 'type', message: '문서 유형을 확인하세요.' });
  }

  issues.push({
    severity: 'info',
    field: 'margins',
    message: `HWPX 생성 시 kordoc \`${context.preset}\` 프리셋이 여백(위 20mm·아래 10mm·좌우 20mm)과 명조 15pt를 적용합니다.`,
  });

  const penalty = issues.reduce((sum, issue) => {
    if (issue.severity === 'major') return sum + 15;
    if (issue.severity === 'minor') return sum + 5;
    return sum;
  }, 0);
  const score = Math.max(0, Math.min(100, 100 - penalty));

  return {
    score,
    issues,
    rules,
    checkedAt: new Date().toISOString(),
  };
}

export function formatCheckSummary(check: FormatCheck): string {
  const major = check.issues.filter((issue) => issue.severity === 'major').length;
  const minor = check.issues.filter((issue) => issue.severity === 'minor').length;
  if (!major && !minor) return '형식상 문제를 찾지 못했습니다.';
  return `고칠 항목 ${major + minor}개 · 점수 ${check.score}점`;
}

export function checklistProgress(checklist: ChecklistItem[]): { done: number; total: number; percent: number } {
  const total = checklist.length;
  const done = checklist.filter((item) => item.checked).length;
  return { done, total, percent: total ? Math.round((done / total) * 100) : 0 };
}

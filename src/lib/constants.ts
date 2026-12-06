import type { DocType, Role, Sensitivity, SourceType, TaskPriority, TaskStatus } from '../types';

export const APP_NAME = '학교 업무 데스크';
export const DEFAULT_SCHOOL_ID = 'school-default';
export const ONE_DAY = 24 * 60 * 60 * 1000;

export const DOC_TYPE_META: Record<
  DocType,
  { label: string; short: string; description: string; preset: string; accent: string }
> = {
  plan: {
    label: '계획서',
    short: '계획',
    description: '현장체험학습, 운동회, 축제 등 행사와 사업의 추진 계획',
    preset: '계획서',
    accent: 'navy',
  },
  report: {
    label: '보고서',
    short: '보고',
    description: '행사 결과, 점검 결과, 추진 경과를 정리하는 문서',
    preset: '보고서',
    accent: 'navy',
  },
  draft: {
    label: '기안문',
    short: '기안',
    description: '학교 내부 시행·협조·보고를 위한 공문서',
    preset: '기안문',
    accent: 'navy',
  },
  letter: {
    label: '가정통신문',
    short: '가정통신',
    description: '학부모에게 전달하는 안내, 동의서, 설문',
    preset: '통지',
    accent: 'amber',
  },
  notice: {
    label: '통지문',
    short: '통지',
    description: '개별 학생·학부모에게 보내는 알림',
    preset: '통지',
    accent: 'amber',
  },
};

export const SENSITIVITY_META: Record<
  Sensitivity,
  { label: string; short: string; description: string; ai: string }
> = {
  green: {
    label: '초록 · 공개 가능',
    short: '초록',
    description: '공개 공문, 빈 서식, 일반 규정, 학교 소개',
    ai: 'AI 사용 가능',
  },
  yellow: {
    label: '노랑 · 내부용',
    short: '노랑',
    description: '내부 초안, 교직원 이름, 예산 초안, 행사 계획',
    ai: '이름·연락처 마스킹 후 사용',
  },
  red: {
    label: '빨강 · AI 전송 금지',
    short: '빨강',
    description: '학생 개인정보, 건강, 상담, 징계, 인사 기록',
    ai: 'AI 전송 차단',
  },
};

export const ROLE_META: Record<Role, { label: string; description: string }> = {
  teacher: { label: '교사', description: '내 문서·질문·마감을 관리합니다' },
  staff: { label: '부장·행정', description: '같은 학교의 문서·규정·마감을 봅니다' },
  admin: { label: '관리자', description: '멤버·자료·감사·사용량을 관리합니다' },
};

export const SOURCE_TYPE_META: Record<SourceType, { label: string; short: string }> = {
  regulation: { label: '학교 규정', short: '규정' },
  guideline: { label: '교육청 지침', short: '지침' },
  manual: { label: '안전 매뉴얼', short: '매뉴얼' },
  curriculum: { label: '교육과정', short: '교육과정' },
};

export const TASK_STATUS_META: Record<TaskStatus, { label: string; icon: string }> = {
  todo: { label: '할 일', icon: 'checkbox' },
  doing: { label: '진행 중', icon: 'loader' },
  done: { label: '완료', icon: 'check' },
};

export const PRIORITY_META: Record<TaskPriority, { label: string }> = {
  high: { label: '높음' },
  medium: { label: '보통' },
  low: { label: '낮음' },
};

export const CONFIDENCE_META = {
  high: { label: '근거를 찾았습니다', tone: 'success' },
  medium: { label: '담당자 확인 권장', tone: 'warn' },
  low: { label: '확인 필요', tone: 'warn' },
  none: { label: '자료에서 찾지 못했습니다', tone: 'muted' },
} as const;

export const DOC_STATUS_META = {
  draft: { label: '작성 중', tone: 'info' },
  review: { label: '검토 중', tone: 'warn' },
  exported: { label: '내보냄', tone: 'success' },
  archived: { label: '보관', tone: 'muted' },
} as const;

export const AUDIT_ACTION_META: Record<string, { label: string; tone: string }> = {
  login: { label: '로그인', tone: 'muted' },
  logout: { label: '로그아웃', tone: 'muted' },
  'draft.create': { label: '문서 생성', tone: 'info' },
  'draft.update': { label: '문서 수정', tone: 'info' },
  'draft.delete': { label: '문서 삭제', tone: 'danger' },
  'draft.snapshot': { label: '본문 기록', tone: 'teal' },
  'draft.restore': { label: '본문 복원', tone: 'amber' },
  'ai.generate': { label: 'AI 초안', tone: 'navy' },
  'ai.check': { label: '서식 체크', tone: 'navy' },
  'ai.ask': { label: '규정 질문', tone: 'teal' },
  'ai.extract': { label: '공지 추출', tone: 'amber' },
  'ai.briefing': { label: '주간 브리핑', tone: 'amber' },
  'doc.export': { label: 'HWPX 내보내기', tone: 'success' },
  'task.create': { label: '업무 추가', tone: 'amber' },
  'task.update': { label: '업무 변경', tone: 'amber' },
  'task.delete': { label: '업무 삭제', tone: 'danger' },
  'policy.feedback': { label: '답변 피드백', tone: 'teal' },
  'source.create': { label: '규정 자료 추가', tone: 'teal' },
  'source.delete': { label: '규정 자료 삭제', tone: 'danger' },
  'template.create': { label: 'HWPX 양식 저장', tone: 'navy' },
  'template.delete': { label: 'HWPX 양식 삭제', tone: 'danger' },
  'quality.feedback': { label: 'AI 품질 피드백', tone: 'teal' },
  'settings.update': { label: '설정 변경', tone: 'muted' },
  'data.reset': { label: '데이터 초기화', tone: 'danger' },
};

export const AI_OPERATION_META = {
  docGenerate: { label: '문서 초안', price: 'high' },
  docCheck: { label: '누락·서식 체크', price: 'high' },
  docCompare: { label: '신구대조표', price: 'high' },
  policyAsk: { label: '규정 Q&A', price: 'high' },
  noticeExtract: { label: '공지 추출', price: 'low' },
  briefingGenerate: { label: '주간 브리핑', price: 'low' },
} as const;

export const KOREAN_WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'] as const;

export const NAV_ROOMS = [
  {
    id: 'desk',
    to: '/desk',
    label: '대시보드',
    short: '데스크',
    description: '세 방의 오늘을 한눈에',
    accent: 'ink',
  },
  {
    id: 'doc',
    to: '/doc',
    label: '문서실',
    short: '문서',
    description: '초안·서식·HWPX',
    accent: 'navy',
  },
  {
    id: 'policy',
    to: '/policy',
    label: '규정 레이더',
    short: '규정',
    description: '근거·출처·인용',
    accent: 'teal',
  },
  {
    id: 'deadline',
    to: '/deadline',
    label: '마감 레이더',
    short: '마감',
    description: '공지·일정·브리핑',
    accent: 'amber',
  },
] as const;

export const UPDATE_LOG_URL = '/docs/UPDATELOG.md';

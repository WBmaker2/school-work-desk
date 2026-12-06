import type {
  AiUsageRecord,
  AppSettings,
  AuditLog,
  DocumentDraft,
  DocumentTemplate,
  HwpxFormTemplate,
  Member,
  Notice,
  QualityFeedback,
  PolicyQuery,
  School,
  SourceChunk,
  SourceDocument,
  Task,
} from '../types';
import { DEFAULT_SCHOOL_ID } from '../lib/constants';
import { REAL_FIELDTRIP_CHUNKS, REAL_FIELDTRIP_SOURCE } from './realFieldTripGuide';
import {
  addDaysISO,
  formatKoreanDate,
  nextWeekdayISO,
  nowISO,
  todayISO,
} from '../lib/dates';

export interface SeedData {
  school: School;
  members: Member[];
  templates: DocumentTemplate[];
  formTemplates: HwpxFormTemplate[];
  sources: SourceDocument[];
  chunks: SourceChunk[];
  drafts: DocumentDraft[];
  policyQueries: PolicyQuery[];
  notices: Notice[];
  tasks: Task[];
  qualityFeedback: QualityFeedback[];
  auditLogs: AuditLog[];
  usage: AiUsageRecord[];
  settings: AppSettings;
}

export function buildDocumentTemplates(createdAt: string = nowISO()): DocumentTemplate[] {
  return [
    {
      id: 'tpl-plan-fieldtrip',
      schoolId: DEFAULT_SCHOOL_ID,
      type: 'plan',
      title: '현장체험학습 계획서',
      description: '체험 목적, 일정, 안전 계획, 예산, 학부모 동의까지 한 번에 정리합니다.',
      requiredSections: ['목적', '추진 근거', '운영 개요', '세부 일정', '안전 계획', '소요 예산', '붙임'],
      hwpxPreset: '계획서',
      sensitivity: 'yellow',
      updatedAt: createdAt,
    },
    {
      id: 'tpl-plan-event',
      schoolId: DEFAULT_SCHOOL_ID,
      type: 'plan',
      title: '학교 행사 운영 계획서',
      description: '운동회, 축제, 학예회 같은 교내 행사의 운영 계획에 맞춘 서식입니다.',
      requiredSections: ['목적', '추진 방향', '운영 개요', '세부 일정', '안전 관리', '소요 예산', '붙임'],
      hwpxPreset: '계획서',
      sensitivity: 'green',
      updatedAt: createdAt,
    },
    {
      id: 'tpl-report-result',
      schoolId: DEFAULT_SCHOOL_ID,
      type: 'report',
      title: '사업 결과 보고서',
      description: '행사·점검·연수 결과를 개요, 추진 내용, 결과, 개선점 순서로 정리합니다.',
      requiredSections: ['개요', '추진 내용', '결과', '개선점', '붙임'],
      hwpxPreset: '보고서',
      sensitivity: 'green',
      updatedAt: createdAt,
    },
    {
      id: 'tpl-draft-official',
      schoolId: DEFAULT_SCHOOL_ID,
      type: 'draft',
      title: '시행 기안문',
      description: '수신·경유, 본문, 붙임, 시행일을 갖춘 학교 내부 시행 공문입니다.',
      requiredSections: ['수신', '본문', '붙임', '시행일'],
      hwpxPreset: '기안문',
      sensitivity: 'green',
      updatedAt: createdAt,
    },
    {
      id: 'tpl-letter-family',
      schoolId: DEFAULT_SCHOOL_ID,
      type: 'letter',
      title: '가정통신문',
      description: '학부모 안내문. 정중한·간결한·친근한 세 가지 어조로 초안을 만듭니다.',
      requiredSections: ['제목', '대상', '일시', '내용', '유의 사항', '문의'],
      hwpxPreset: '통지',
      sensitivity: 'yellow',
      updatedAt: createdAt,
    },
    {
      id: 'tpl-notice-personal',
      schoolId: DEFAULT_SCHOOL_ID,
      type: 'notice',
      title: '개별 통지문',
      description: '학생·학부모 한 명에게 보내는 일정 변경, 제출 요청, 안내 통지입니다.',
      requiredSections: ['수신자', '내용', '기한', '문의'],
      hwpxPreset: '통지',
      sensitivity: 'yellow',
      updatedAt: createdAt,
    },
  ];
}

export function buildSeedData(): SeedData {
  const today = todayISO();
  const createdAt = nowISO();
  const dueFieldTrip = nextWeekdayISO(today, 4);
  const dueSafety = nextWeekdayISO(today, 1);
  const dueSurvey = nextWeekdayISO(today, 5);
  const delayedReport = addDaysISO(today, -2);
  const dueAfterSchool = nextWeekdayISO(today, 9);
  const dueTraining = nextWeekdayISO(today, 11);
  const dueWinterCamp = nextWeekdayISO(today, 13);
  const receivedYesterday = addDaysISO(today, -1);
  const receivedTwoDaysAgo = addDaysISO(today, -2);
  const receivedThreeDaysAgo = addDaysISO(today, -3);

  const members: Member[] = [
    {
      uid: 'u-kim',
      schoolId: DEFAULT_SCHOOL_ID,
      role: 'teacher',
      displayName: '김하늘',
      department: '3학년 담임',
      email: 'haneul.kim@hansam.es.kr',
      createdAt,
    },
    {
      uid: 'u-park',
      schoolId: DEFAULT_SCHOOL_ID,
      role: 'staff',
      displayName: '박서준',
      department: '교무행정실',
      email: 'seojun.park@hansam.es.kr',
      createdAt,
    },
    {
      uid: 'u-lee',
      schoolId: DEFAULT_SCHOOL_ID,
      role: 'admin',
      displayName: '이지은',
      department: '교감실',
      email: 'jieun.lee@hansam.es.kr',
      createdAt,
    },
    {
      uid: 'u-choi',
      schoolId: DEFAULT_SCHOOL_ID,
      role: 'teacher',
      displayName: '최유진',
      department: '6학년 부장',
      email: 'yujin.choi@hansam.es.kr',
      createdAt,
    },
    {
      uid: 'u-jung',
      schoolId: DEFAULT_SCHOOL_ID,
      role: 'teacher',
      displayName: '정민호',
      department: '4학년 담임',
      email: 'minho.jung@hansam.es.kr',
      createdAt,
    },
  ];

  const school: School = {
    id: DEFAULT_SCHOOL_ID,
    name: '한샘초등학교',
    district: '서울특별시동부교육지원청',
    createdAt,
  };

  const templates = buildDocumentTemplates(createdAt);

  const sources: SourceDocument[] = [
    {
      id: 'reg-2026-003',
      schoolId: DEFAULT_SCHOOL_ID,
      type: 'guideline',
      title: '2026학년도 현장체험학습 운영 지침',
      publisher: '서울특별시교육청',
      documentNumber: '서울교육-2026-41',
      effectiveDate: '2026-03-01',
      department: '체험교육과',
      sensitivity: 'green',
      pageCount: 12,
      chunkCount: 5,
      summary: '현장체험학습의 계획 수립, 학부모 동의, 안전 요원, 보험, 사후 보고 기준을 정한 교육청 지침입니다.',
      updatedAt: createdAt,
    },
    {
      id: 'reg-2026-001',
      schoolId: DEFAULT_SCHOOL_ID,
      type: 'regulation',
      title: '한샘초등학교 문서관리 규정',
      publisher: '한샘초등학교운영위원회',
      documentNumber: '한샘운위-2026-01',
      effectiveDate: '2026-03-01',
      department: '교무실',
      sensitivity: 'green',
      pageCount: 8,
      chunkCount: 4,
      summary: '학교 문서의 작성, 결재, 보존, 공개, 민감정보 관리 기준을 정한 자체 규정입니다.',
      updatedAt: createdAt,
    },
    {
      id: 'manual-2026-002',
      schoolId: DEFAULT_SCHOOL_ID,
      type: 'manual',
      title: '학교 시설 안전 점검 매뉴얼',
      publisher: '서울특별시교육청',
      documentNumber: '서울교육-2026-08',
      effectiveDate: '2026-02-15',
      department: '학교안전지원과',
      sensitivity: 'green',
      pageCount: 24,
      chunkCount: 3,
      summary: '월별 안전 점검 항목, 놀이시설 점검 주기, 점검 결과 보고 절차를 담은 매뉴얼입니다.',
      updatedAt: createdAt,
    },
    {
      id: 'guide-2026-007',
      schoolId: DEFAULT_SCHOOL_ID,
      type: 'curriculum',
      title: '2026학년도 교육과정 편성·운영 지침',
      publisher: '서울특별시교육청',
      documentNumber: '서울교육-2026-12',
      effectiveDate: '2026-02-01',
      department: '교육과정과',
      sensitivity: 'green',
      pageCount: 36,
      chunkCount: 3,
      summary: '수업일수, 창의적 체험활동, 교외 체험학습 운영 기준을 정리한 교육과정 지침입니다.',
      updatedAt: createdAt,
    },
    {
      id: 'reg-privacy-2026',
      schoolId: DEFAULT_SCHOOL_ID,
      type: 'guideline',
      title: '학생 개인정보 보호 및 AI 활용 지침',
      publisher: '교육부',
      documentNumber: '교육부-2026-17',
      effectiveDate: '2026-01-01',
      department: '교육데이터정책과',
      sensitivity: 'green',
      pageCount: 10,
      chunkCount: 4,
      summary: '학생 개인정보의 수집·이용·파기와 생성형 AI 입력 제한 기준을 안내합니다.',
      updatedAt: createdAt,
    },
    {
      id: 'reg-school-safety',
      schoolId: DEFAULT_SCHOOL_ID,
      type: 'regulation',
      title: '한샘초등학교 학교안전관리 규정',
      publisher: '한샘초등학교운영위원회',
      documentNumber: '한샘운위-2025-08',
      effectiveDate: '2025-09-01',
      department: '안전생활부',
      sensitivity: 'green',
      pageCount: 14,
      chunkCount: 3,
      summary: '학교 행사, 급식, 통학, 시설 안전 관리의 책임과 절차를 정한 학교 자체 규정입니다.',
      updatedAt: createdAt,
    },
  ];

  const chunks: SourceChunk[] = [
    {
      id: 'chunk-ft-1',
      sourceId: 'reg-2026-003',
      heading: '제5조 학부모 동의 및 사전 안내',
      clause: '제5조 2항',
      page: 3,
      text: '현장체험학습을 실시하려는 학교는 체험일 7일 전까지 학부모 동의서를 제출받아야 한다. 동의서에는 체험 장소, 일시, 교통수단, 인솔자, 안전 관리 계획을 포함하고, 체험일 3일 전까지 학부모에게 일정과 준비물을 안내하여야 한다.',
      answer: '현장체험학습은 체험일 7일 전까지 학부모 동의서를 받아야 합니다. 동의서에는 장소·일시·교통수단·인솔자·안전 관리 계획을 포함하고, 일정과 준비물은 체험일 3일 전까지 안내해야 합니다.',
      conditions: ['체험일 7일 전까지 동의서 제출', '체험일 3일 전까지 일정·준비물 안내'],
      exceptions: ['긴급 재난으로 일정을 변경한 경우 별도 안내 지침 적용'],
      keywords: ['현장체험학습', '학부모', '동의서', '사전', '안내', '준비물', '체험일'],
    },
    {
      id: 'chunk-ft-2',
      sourceId: 'reg-2026-003',
      heading: '제4조 계획 수립 및 심의',
      clause: '제4조 1항',
      page: 2,
      text: '학교는 학기 초에 연간 현장체험학습 계획을 수립하고, 체험일 30일 전까지 세부 추진 계획을 마련하여야 한다. 학교운영위원회 심의 대상인 경우 심의 결과를 계획에 반영하고, 예산·안전·교육과정 운영 내용을 함께 점검한다.',
      answer: '현장체험학습은 학기 초 연간 계획을 수립하고, 체험일 30일 전까지 세부 추진 계획을 마련해야 합니다. 학교운영위원회 심의 대상이면 심의 결과를 반영해야 합니다.',
      conditions: ['체험일 30일 전 세부 계획', '학교운영위원회 심의 대상 여부 확인'],
      exceptions: [],
      keywords: ['현장체험학습', '계획', '30일', '운영위원회', '심의', '예산'],
    },
    {
      id: 'chunk-ft-3',
      sourceId: 'reg-2026-003',
      heading: '제7조 안전 요원 배치',
      clause: '제7조 1항',
      page: 4,
      text: '현장체험학습에는 참여 인원 40명당 1명 이상의 안전 요원을 배치하여야 한다. 안전 요원은 사전 안전 교육을 이수하고, 비상 연락망과 응급처치 절차를 숙지하여야 한다. 인솔 교사는 체험 시작 전 참여 학생을 대상으로 안전 교육을 1시간 이상 실시한다.',
      answer: '현장체험학습에는 참여 인원 40명당 1명 이상의 안전 요원을 배치하고, 안전 요원은 사전 안전 교육을 이수해야 합니다. 인솔 교사는 체험 전 학생에게 안전 교육을 1시간 이상 해야 합니다.',
      conditions: ['참여 인원 40명당 안전 요원 1명 이상', '사전 안전 교육 1시간 이상'],
      exceptions: ['교통·숙박이 포함된 체험은 별도 안전 계획 수립'],
      keywords: ['안전 요원', '안전요원', '인원', '40명', '안전 교육', '인솔', '비상 연락망'],
    },
    {
      id: 'chunk-ft-4',
      sourceId: 'reg-2026-003',
      heading: '제9조 보험 가입',
      clause: '제9조 1항',
      page: 5,
      text: '학교는 현장체험학습 실시 전까지 참여 학생 전원을 대상으로 교육활동보험 또는 이에 준하는 보험에 가입하여야 한다. 보험 가입 증빙은 체험일 3일 전까지 계획서에 첨부하고, 보장 범위와 청구 절차를 인솔 교사에게 안내한다.',
      answer: '체험 전 참여 학생 전원을 대상으로 교육활동보험 또는 이에 준하는 보험에 가입하고, 가입 증빙을 체험일 3일 전까지 계획서에 첨부해야 합니다.',
      conditions: ['참여 학생 전원 보험 가입', '체험일 3일 전 증빙 첨부'],
      exceptions: ['학교 단위 연간 보험에 이미 가입된 경우 보장 범위 확인 후 갈음 가능'],
      keywords: ['보험', '교육활동보험', '가입', '증빙', '보장', '안전'],
    },
    {
      id: 'chunk-ft-5',
      sourceId: 'reg-2026-003',
      heading: '제12조 결과 보고 및 환류',
      clause: '제12조 2항',
      page: 7,
      text: '현장체험학습을 마친 학교는 체험일로부터 7일 이내에 결과 보고서를 작성하여 학교장에게 보고하고, 교육청 요청이 있는 경우 제출하여야 한다. 결과 보고서에는 참여 인원, 주요 활동, 안전 관리 결과, 개선 사항을 포함한다.',
      answer: '체험을 마친 뒤 7일 이내에 결과 보고서를 작성해 학교장에게 보고해야 합니다. 참여 인원, 주요 활동, 안전 관리 결과, 개선 사항을 포함합니다.',
      conditions: ['체험일로부터 7일 이내 결과 보고'],
      exceptions: ['교육청 별도 제출 요청 시 지정 기한 우선'],
      keywords: ['결과 보고', '결과보고서', '7일', '학교장', '보고', '개선'],
    },
    {
      id: 'chunk-doc-1',
      sourceId: 'reg-2026-001',
      heading: '제3조 공문서 작성 원칙',
      clause: '제3조 1항',
      page: 2,
      text: '학교 공문서는 항목부호 8단계(1., 가., 1), 가), (1), (가), ①, ㉮)를 지켜 작성하고, 둘째 줄부터는 첫 줄의 내용에 맞추어 내어쓰기한다. 본문은 명조 15pt, 여백은 위 20mm, 아래 10mm, 좌우 20mm를 기준으로 한다.',
      answer: '학교 공문서는 항목부호 8단계를 지키고, 둘째 줄 내어쓰기와 본문 명조 15pt, 여백(위 20mm·아래 10mm·좌우 20mm)을 기준으로 작성합니다.',
      conditions: ['항목부호 8단계 준수', '본문 명조 15pt', '여백 기준 준수'],
      exceptions: ['별지 서식이나 표지는 해당 서식의 규정을 우선'],
      keywords: ['공문서', '항목부호', '내어쓰기', '여백', '명조', '서식', '기안문'],
    },
    {
      id: 'chunk-doc-2',
      sourceId: 'reg-2026-001',
      heading: '제6조 문서의 보존 기간',
      clause: '제6조 1항',
      page: 4,
      text: '문서의 보존 기간은 별표에 따르되, 일반 업무 문서는 1년, 감사 및 계약 관련 문서는 5년, 인사·징계 관련 문서는 10년으로 한다. 보존 기간이 끝난 문서는 관리자의 확인을 거쳐 파기한다.',
      answer: '일반 업무 문서는 1년, 감사·계약 문서는 5년, 인사·징계 문서는 10년 보존합니다. 보존 기간이 끝나면 관리자 확인을 거쳐 파기합니다.',
      conditions: ['별표 보존 기간 확인', '파기 전 관리자 확인'],
      exceptions: ['진행 중인 민원·감사와 관련된 문서는 종결 시까지 보존'],
      keywords: ['보존', '보존기간', '문서', '파기', '1년', '5년', '10년'],
    },
    {
      id: 'chunk-doc-3',
      sourceId: 'reg-2026-001',
      heading: '제8조 민감정보 문서 관리',
      clause: '제8조 2항',
      page: 5,
      text: '학생의 건강, 상담, 징계, 성적과 교직원의 인사 기록이 포함된 문서는 민감문서로 분류한다. 민감문서는 접근 권한을 담당자와 관리자로 제한하고, 외부 생성형 AI 서비스에 입력하거나 업로드하여서는 안 된다.',
      answer: '학생 건강·상담·징계·성적과 교직원 인사 기록이 담긴 문서는 민감문서입니다. 접근 권한을 담당자와 관리자로 제한하고, 외부 생성형 AI에 입력하거나 업로드하면 안 됩니다.',
      conditions: ['담당자·관리자만 접근', 'AI 입력·업로드 금지'],
      exceptions: [],
      keywords: ['민감', '민감정보', '개인정보', '상담', '건강', '징계', '성적', '인사', 'AI'],
    },
    {
      id: 'chunk-doc-4',
      sourceId: 'reg-2026-001',
      heading: '제10조 문서의 공개',
      clause: '제10조 1항',
      page: 6,
      text: '학교 문서의 공개는 정보공개 청구 절차에 따른다. 개인정보가 포함된 부분은 비공개 처리할 수 있으며, 공개 여부를 판단할 때 학생과 교직원의 권리 침해 여부를 함께 검토한다.',
      answer: '학교 문서 공개는 정보공개 청구 절차에 따릅니다. 개인정보가 포함된 부분은 비공개할 수 있고, 학생·교직원의 권리 침해 여부를 함께 검토합니다.',
      conditions: ['정보공개 청구 절차 준수', '개인정보 비공개 검토'],
      exceptions: ['법령에서 공개를 금지한 정보는 비공개'],
      keywords: ['공개', '정보공개', '청구', '비공개', '개인정보'],
    },
    {
      id: 'chunk-safety-1',
      sourceId: 'manual-2026-002',
      heading: '2. 월별 시설 안전 점검',
      clause: '2장 1절',
      page: 6,
      text: '학교 시설 안전 점검은 매월 1회 실시하고, 점검 결과를 학교장에게 보고한다. 점검 항목은 건물 외벽, 계단 난간, 운동장 놀이시설, 소방 설비, 전기 설비를 포함한다. 위험 요소가 발견되면 즉시 사용을 중지하고 보수 계획을 수립한다.',
      answer: '학교 시설 안전 점검은 매월 1회 실시하고 결과를 학교장에게 보고합니다. 외벽·난간·놀이시설·소방·전기 설비를 확인하고, 위험 요소는 즉시 사용 중지 후 보수 계획을 세웁니다.',
      conditions: ['매월 1회 점검', '점검 결과 학교장 보고'],
      exceptions: ['재해·사고 발생 시 즉시 특별 점검'],
      keywords: ['안전 점검', '시설', '점검표', '매월', '놀이시설', '소방', '전기'],
    },
    {
      id: 'chunk-safety-2',
      sourceId: 'manual-2026-002',
      heading: '3. 놀이시설 점검 주기',
      clause: '3장 2절',
      page: 9,
      text: '놀이시설은 매주 1회 자체 점검, 매월 1회 정밀 점검, 연 1회 안전검사기관의 정기 검사를 실시한다. 자체 점검 결과는 점검표에 기록하고, 파손·날카로운 모서리·고정 불량이 있으면 즉시 통행을 제한한다.',
      answer: '놀이시설은 매주 자체 점검, 매월 정밀 점검, 연 1회 정기 검사를 합니다. 파손이나 고정 불량이 있으면 즉시 통행을 제한해야 합니다.',
      conditions: ['주 1회 자체 점검', '월 1회 정밀 점검', '연 1회 정기 검사'],
      exceptions: ['사고 발생 시 검사 주기와 무관하게 즉시 점검'],
      keywords: ['놀이시설', '점검', '주기', '매주', '정밀', '정기 검사'],
    },
    {
      id: 'chunk-safety-3',
      sourceId: 'manual-2026-002',
      heading: '5. 점검 결과 보고',
      clause: '5장 1절',
      page: 14,
      text: '안전 점검 결과는 점검일로부터 3일 이내에 학교장에게 보고하고, 보수 필요 항목은 예산과 일정을 포함한 조치 계획을 함께 제출한다. 조치가 완료되면 사진과 함께 완료 보고를 한다.',
      answer: '안전 점검 결과는 점검일로부터 3일 이내에 학교장에게 보고하고, 보수 필요 항목은 예산·일정을 포함한 조치 계획과 함께 제출합니다.',
      conditions: ['점검일로부터 3일 이내 보고', '조치 계획 첨부'],
      exceptions: ['긴급 위험은 보고 전 즉시 조치 후 사후 보고'],
      keywords: ['안전 점검', '결과', '보고', '3일', '조치 계획', '보수'],
    },
    {
      id: 'chunk-curriculum-1',
      sourceId: 'guide-2026-007',
      heading: '3. 수업일수 및 교외 체험학습',
      clause: '3장 1절',
      page: 8,
      text: '초등학교 수업일수는 연간 190일 이상으로 편성한다. 교외 체험학습은 학교장이 승인한 경우 수업일수에 포함할 수 있으며, 연간 허용 일수와 신청 절차는 학교 학칙으로 정한다.',
      answer: '초등학교 수업일수는 연간 190일 이상 편성합니다. 교외 체험학습은 학교장 승인 시 수업일수에 포함할 수 있고, 연간 허용 일수와 신청 절차는 학교 학칙으로 정합니다.',
      conditions: ['학교장 승인', '학교 학칙의 허용 일수 준수'],
      exceptions: ['천재지변 등 부득이한 경우 별도 처리'],
      keywords: ['수업일수', '190일', '교외 체험학습', '학교장 승인', '학칙'],
    },
    {
      id: 'chunk-curriculum-2',
      sourceId: 'guide-2026-007',
      heading: '5. 창의적 체험활동 편성',
      clause: '5장 2절',
      page: 14,
      text: '창의적 체험활동은 자율활동, 동아리활동, 봉사활동, 진로활동으로 편성한다. 학교는 학생의 안전과 교육적 효과를 고려하여 체험활동의 장소와 시기를 정하고, 사전 안전 교육을 포함한 운영 계획을 수립한다.',
      answer: '창의적 체험활동은 자율·동아리·봉사·진로활동으로 편성합니다. 체험활동의 장소와 시기를 정할 때 안전과 교육적 효과를 고려하고, 사전 안전 교육을 포함한 운영 계획을 세웁니다.',
      conditions: ['사전 안전 교육 포함', '교육적 효과 검토'],
      exceptions: [],
      keywords: ['창의적 체험활동', '자율활동', '동아리', '봉사', '진로', '안전 교육'],
    },
    {
      id: 'chunk-curriculum-3',
      sourceId: 'guide-2026-007',
      heading: '8. 교육과정 운영 평가',
      clause: '8장 1절',
      page: 24,
      text: '학교는 학기별로 교육과정 운영 현황을 점검하고, 그 결과를 학교운영위원회에 보고한다. 점검 결과는 다음 학기 교육과정 편성에 반영하고, 필요한 경우 학부모에게 안내한다.',
      answer: '학교는 학기별로 교육과정 운영 현황을 점검해 학교운영위원회에 보고하고, 결과를 다음 학기 편성에 반영합니다.',
      conditions: ['학기별 점검', '학교운영위원회 보고'],
      exceptions: [],
      keywords: ['교육과정', '운영 평가', '학기', '운영위원회', '점검'],
    },
    {
      id: 'chunk-privacy-1',
      sourceId: 'reg-privacy-2026',
      heading: '제4조 개인정보의 수집·이용',
      clause: '제4조 1항',
      page: 2,
      text: '학교는 교육 목적에 필요한 최소한의 학생 개인정보만 수집하여야 하며, 수집 목적과 보유 기간을 학생과 학부모에게 알려야 한다. 수집한 개인정보는 목적 외로 이용하거나 제3자에게 제공하지 않는다.',
      answer: '교육 목적에 필요한 최소한의 학생 개인정보만 수집하고, 수집 목적과 보유 기간을 학생·학부모에게 알려야 합니다. 목적 외 이용이나 제3자 제공은 금지됩니다.',
      conditions: ['최소 수집', '목적·보유 기간 고지'],
      exceptions: ['법령에 따라 제공이 요구되는 경우'],
      keywords: ['개인정보', '수집', '최소', '보유 기간', '학부모', '제3자'],
    },
    {
      id: 'chunk-privacy-2',
      sourceId: 'reg-privacy-2026',
      heading: '제7조 생성형 AI 활용 제한',
      clause: '제7조 2항',
      page: 4,
      text: '학생의 이름, 학번, 연락처, 건강, 상담, 징계, 성적이 포함된 자료는 외부 생성형 AI 서비스에 입력할 수 없다. 불가피하게 AI를 활용하는 경우 개인정보를 마스킹한 뒤 담당 교사의 확인을 거쳐야 하며, 입력 내용과 결과를 감사 목적으로 기록한다.',
      answer: '학생 이름·학번·연락처·건강·상담·징계·성적이 담긴 자료는 외부 생성형 AI에 입력할 수 없습니다. AI를 쓰려면 개인정보를 마스킹한 뒤 담당 교사가 확인해야 합니다.',
      conditions: ['개인정보 마스킹', '담당 교사 확인', '감사 기록'],
      exceptions: ['학생 개인정보가 없는 공개 자료'],
      keywords: ['AI', '생성형 AI', '개인정보', '마스킹', '학생', '건강', '상담', '성적', '감사'],
    },
    {
      id: 'chunk-privacy-3',
      sourceId: 'reg-privacy-2026',
      heading: '제9조 보유 기간과 파기',
      clause: '제9조 1항',
      page: 5,
      text: '학생 개인정보의 보유 기간은 수집 목적 달성 시까지로 하며, 보유 기간이 끝나면 지체 없이 파기한다. 파기 시에는 복구할 수 없는 방법을 사용하고, 파기 결과를 개인정보 관리대장에 기록한다.',
      answer: '학생 개인정보는 수집 목적을 달성할 때까지 보유하고, 기간이 끝나면 지체 없이 복구할 수 없는 방법으로 파기합니다. 파기 결과는 관리대장에 기록합니다.',
      conditions: ['목적 달성 시 파기', '파기 결과 기록'],
      exceptions: ['법령에서 보존을 요구하는 경우 해당 기간 보존'],
      keywords: ['개인정보', '보유', '파기', '관리대장', '보존'],
    },
    {
      id: 'chunk-privacy-4',
      sourceId: 'reg-privacy-2026',
      heading: '제11조 학부모 동의',
      clause: '제11조 1항',
      page: 6,
      text: '학생의 개인정보를 수집하거나 제3자에게 제공할 때에는 학부모의 동의를 받아야 한다. 다만, 학교 교육활동에 필수적이고 법령에 근거가 있는 경우에는 예외로 할 수 있으며, 이 경우에도 학생과 학부모에게 알려야 한다.',
      answer: '학생 개인정보를 수집하거나 제3자에게 제공할 때는 학부모 동의를 받아야 합니다. 교육활동에 필수적이고 법령 근거가 있으면 예외일 수 있지만, 학생·학부모에게 알려야 합니다.',
      conditions: ['학부모 동의', '예외 시 고지'],
      exceptions: ['교육활동 필수 + 법령 근거'],
      keywords: ['학부모', '동의', '개인정보', '제3자', '교육활동'],
    },
    {
      id: 'chunk-school-safety-1',
      sourceId: 'reg-school-safety',
      heading: '제5조 학교 행사 안전 관리',
      clause: '제5조 1항',
      page: 3,
      text: '학교 행사를 운영할 때에는 행사 전 안전 점검, 참여 인원 관리, 비상 연락망 편성, 응급처치 준비를 포함한 안전 계획을 수립한다. 행사 중 사고가 발생하면 즉시 학생을 대피시키고 학교장에게 보고한다.',
      answer: '학교 행사 전에는 안전 점검, 참여 인원 관리, 비상 연락망, 응급처치를 포함한 안전 계획을 세워야 합니다. 사고가 나면 즉시 대피시키고 학교장에게 보고합니다.',
      conditions: ['안전 계획 수립', '비상 연락망 편성'],
      exceptions: [],
      keywords: ['학교 행사', '안전', '안전 계획', '비상 연락망', '응급처치', '운동회'],
    },
    {
      id: 'chunk-school-safety-2',
      sourceId: 'reg-school-safety',
      heading: '제8조 급식 안전 관리',
      clause: '제8조 2항',
      page: 5,
      text: '급식 담당자는 매일 식재료 검수와 검식을 실시하고, 검식 결과를 기록한다. 급식 중 이상이 발견되면 즉시 급식을 중단하고 보건실과 학교장에게 알린다.',
      answer: '급식 담당자는 매일 식재료 검수와 검식을 하고 결과를 기록합니다. 이상이 발견되면 급식을 중단하고 보건실과 학교장에게 알려야 합니다.',
      conditions: ['매일 검수·검식', '결과 기록'],
      exceptions: ['식중독 의심 시 보건당국 신고'],
      keywords: ['급식', '검식', '검수', '안전', '식중독', '보건실'],
    },
    {
      id: 'chunk-school-safety-3',
      sourceId: 'reg-school-safety',
      heading: '제12조 통학 안전',
      clause: '제12조 1항',
      page: 8,
      text: '학교는 통학로 안전 점검을 학기별 1회 실시하고, 위험 구간을 지방자치단체에 통보한다. 교통안전 지도는 학기 초에 실시하고, 학부모와 지역 관계기관의 협조를 받을 수 있다.',
      answer: '통학로 안전 점검은 학기별 1회 실시하고 위험 구간을 지자체에 통보합니다. 교통안전 지도는 학기 초에 실시합니다.',
      conditions: ['학기별 1회 점검', '위험 구간 통보'],
      exceptions: [],
      keywords: ['통학', '통학로', '교통안전', '안전 점검', '학기'],
    },
  ];

  const drafts: DocumentDraft[] = [
    {
      id: 'draft-fieldtrip',
      schoolId: DEFAULT_SCHOOL_ID,
      authorUid: 'u-kim',
      templateId: 'tpl-plan-fieldtrip',
      title: '2026학년도 겨울 현장체험학습 계획서',
      titleOptions: [
        '2026학년도 겨울 현장체험학습 계획서',
        '2026학년도 3학년 겨울 현장체험학습 운영 계획',
        '겨울 현장체험학습 추진 계획(안)',
      ],
      type: 'plan',
      topic: '겨울 현장체험학습',
      sensitivity: 'yellow',
      status: 'draft',
      contentMarkdown: `# 2026학년도 겨울 현장체험학습 계획서

> 학생의 안전한 체험 중심 교육활동 운영을 위해 추진 계획을 수립하고자 함

## 1. 목적

가. 교실 밖 실제 환경에서 배우는 체험 중심 교육과정을 운영한다.
나. 학생의 진로 탐색과 공동체 역량을 기른다.
다. 사전 안전 교육과 충분한 인솔 인력을 통해 안전한 체험학습을 추진한다.

## 2. 추진 근거

- 2026학년도 현장체험학습 운영 지침(서울특별시교육청)
- 2026학년도 교육과정 편성·운영 지침
- 한샘초등학교 학교안전관리 규정

## 3. 운영 개요

| 구분 | 내용 |
| --- | --- |
| 대상 | 3학년 2개 반, 학생 46명 |
| 일시 | 2026. 12. 18.(금) 09:00 ~ 15:30 |
| 장소 | 국립과천과학관 |
| 인솔 | 담임교사 2명, 안전 요원 2명 |
| 이동 | 전세버스 2대 |

## 4. 세부 일정

| 일시 | 내용 | 비고 |
| --- | --- | --- |
| 12. 15.(화) | 사전 안전 교육 | 각 학급 |
| 12. 18.(금) 09:00 | 학교 출발 | 안전 교육 후 탑승 |
| 12. 18.(금) 10:30 | 과학관 전시 관람 | 조별 활동 |
| 12. 18.(금) 13:00 | 체험 프로그램 | 2개 조 순환 |
| 12. 18.(금) 15:30 | 학교 도착 | 인원 확인 |

## 5. 안전 계획

가. 참여 인원 40명당 안전 요원 1명 이상을 배치한다.
나. 체험일 3일 전까지 학부모에게 일정과 준비물을 안내한다.
다. 체험 시작 전 학생을 대상으로 교통·화재·미아 발생 시 행동 요령을 교육한다.
라. 비상 연락망과 응급처치 키트를 인솔 교사가 휴대한다.

## 6. 소요 예산

| 항목 | 금액(원) | 비고 |
| --- | --- | --- |
| 전세버스 | 600,000 | 2대 |
| 입장료 | 184,000 | 학생 46명 |
| 체험 프로그램 | 230,000 | 2개 조 |
| 교육활동보험 | 92,000 | 참여 학생 전원 |
| 합계 | 1,106,000 |  |

## 7. 기대 효과

가. 학생이 교과에서 배운 내용을 실제 환경과 연결한다.
나. 학급 공동체 활동을 통해 협력과 배려를 배운다.
다. 안전한 체험학습 운영 경험을 다음 학기 계획에 반영한다.

## 붙임

1. 학부모 동의서 1부
2. 안전 계획 및 비상 연락망 1부
3. 교육활동보험 가입 증빙 1부`,
      schedule: [
        { date: addDaysISO(today, 9), item: '학부모 안내 및 동의서 배부', note: '체험일 7일 전' },
        { date: addDaysISO(today, 12), item: '사전 안전 교육', note: '각 학급' },
        { date: addDaysISO(today, 15), item: '현장체험학습 실시', note: '국립과천과학관' },
        { date: addDaysISO(today, 22), item: '결과 보고서 제출', note: '체험일로부터 7일 이내' },
      ],
      budget: [
        { item: '전세버스', amount: 600000, note: '2대' },
        { item: '입장료', amount: 184000, note: '학생 46명' },
        { item: '체험 프로그램', amount: 230000, note: '2개 조' },
        { item: '교육활동보험', amount: 92000, note: '참여 학생 전원' },
      ],
      attachments: ['학부모 동의서', '안전 계획 및 비상 연락망', '교육활동보험 가입 증빙'],
      citations: [
        {
          sourceId: 'reg-2026-003',
          title: '2026학년도 현장체험학습 운영 지침',
          clause: '제5조 2항',
          page: 3,
          quote: '현장체험학습을 실시하려는 학교는 체험일 7일 전까지 학부모 동의서를 제출받아야 한다.',
        },
        {
          sourceId: 'reg-2026-003',
          title: '2026학년도 현장체험학습 운영 지침',
          clause: '제7조 1항',
          page: 4,
          quote: '현장체험학습에는 참여 인원 40명당 1명 이상의 안전 요원을 배치하여야 한다.',
        },
        {
          sourceId: 'reg-2026-003',
          title: '2026학년도 현장체험학습 운영 지침',
          clause: '제9조 1항',
          page: 5,
          quote: '학교는 현장체험학습 실시 전까지 참여 학생 전원을 대상으로 교육활동보험 또는 이에 준하는 보험에 가입하여야 한다.',
        },
      ],
      checklist: [
        { id: 'c1', label: '학교장 승인', checked: true, required: true },
        { id: 'c2', label: '학부모 동의서 배부·회수', checked: false, required: true },
        { id: 'c3', label: '안전 요원 2명 확보', checked: true, required: true },
        { id: 'c4', label: '교육활동보험 가입', checked: true, required: true },
        { id: 'c5', label: '체험일 3일 전 학부모 안내', checked: false, required: true },
        { id: 'c6', label: '결과 보고서 7일 이내 제출', checked: false, required: false },
      ],
      versions: [],
      snapshots: [],
      memo: '3학년 전체가 12월 18일 국립과천과학관으로 겨울 현장체험학습을 갑니다. 버스 2대, 안전 요원 2명, 보험 가입 포함. 학부모 동의서와 결과 보고서까지 챙겨야 합니다.',
      aiGenerated: true,
      generationMasked: true,
      createdAt: addDaysISO(today, -3),
      updatedAt: addDaysISO(today, -1),
    },
    {
      id: 'draft-family-letter',
      schoolId: DEFAULT_SCHOOL_ID,
      authorUid: 'u-kim',
      templateId: 'tpl-letter-family',
      title: '12월 학부모 안내 가정통신문',
      titleOptions: [
        '[가정통신문] 12월 학사 일정 및 겨울철 안전 안내',
        '12월 학부모 안내 말씀',
        '[안내] 겨울철 건강·안전과 학사 일정',
      ],
      type: 'letter',
      topic: '12월 학사 일정 및 겨울철 안전',
      sensitivity: 'green',
      status: 'review',
      contentMarkdown: `# [가정통신문] 12월 학사 일정 및 겨울철 안전 안내

## 대상

3학년 2개 반 학부모님

## 일시

2026. 12. 8.(화) ~ 12. 31.(목)

## 내용

학부모님, 안녕하십니까. 한 해를 마무리하는 12월을 맞아 학사 일정과 겨울철 안전 수칙을 안내드립니다.

1. 12월 18일(금) 3학년 겨울 현장체험학습이 국립과천과학관에서 진행됩니다.
2. 12월 24일(목)은 학급별 겨울 활동의 날로 운영합니다.
3. 12월 31일(목)까지 겨울방학 생활 계획을 가정에서 함께 세워 주세요.

## 유의 사항

- 등교 전 학생 건강 상태를 확인해 주세요.
- 체험학습 동의서는 12월 11일(금)까지 제출해 주세요.
- 미세먼지가 심한 날에는 실외 활동을 조정합니다.

## 문의

3학년 담임교사 (교무실 02-000-0000)`,
      schedule: [],
      budget: [],
      attachments: [],
      citations: [
        {
          sourceId: 'reg-2026-003',
          title: '2026학년도 현장체험학습 운영 지침',
          clause: '제5조 2항',
          page: 3,
          quote: '현장체험학습을 실시하려는 학교는 체험일 7일 전까지 학부모 동의서를 제출받아야 한다.',
        },
      ],
      checklist: [
        { id: 'l1', label: '학부모 대상 정보만 포함', checked: true, required: true },
        { id: 'l2', label: '문의처 확인', checked: false, required: true },
        { id: 'l3', label: '일정·제출 기한 확인', checked: true, required: true },
      ],
      versions: [],
      snapshots: [],
      memo: '12월 학사 일정과 겨울철 안전 수칙을 학부모님께 안내. 체험학습 동의서 제출 기한 강조.',
      aiGenerated: true,
      generationMasked: false,
      createdAt: addDaysISO(today, -1),
      updatedAt: addDaysISO(today, -1),
    },
    {
      id: 'draft-fieldtrip-last-year',
      schoolId: DEFAULT_SCHOOL_ID,
      authorUid: 'u-kim',
      templateId: 'tpl-plan-fieldtrip',
      title: '2025학년도 현장체험학습 계획서',
      titleOptions: ['2025학년도 현장체험학습 계획서'],
      type: 'plan',
      topic: '현장체험학습',
      sensitivity: 'yellow',
      status: 'archived',
      contentMarkdown: `# 2025학년도 현장체험학습 계획서

> 학생의 체험 중심 교육활동 운영을 위한 계획을 수립하고자 함

## 1. 목적

가. 교실 밖 체험을 통해 배움을 넓힌다.
나. 학급 공동체의 협력을 기른다.

## 2. 운영 개요

| 구분 | 내용 |
| --- | --- |
| 대상 | 3학년 학생 44명 |
| 일시 | 2025. 4. 18.(금) |
| 장소 | 서울대공원 |
| 인솔 | 담임교사 2명 |

## 3. 세부 일정

| 일시 | 내용 | 비고 |
| --- | --- | --- |
| 2025. 4. 15. | 사전 안전 교육 | 각 학급 |
| 2025. 4. 18. | 현장체험학습 | 서울대공원 |

## 4. 안전 계획

가. 담임교사가 학생을 인솔한다.
나. 비상 연락망을 준비한다.

## 5. 소요 예산

| 항목 | 금액(원) | 비고 |
| --- | --- | --- |
| 전세버스 | 500,000 | 2대 |
| 입장료 | 150,000 | 학생 44명 |
| 합계 | 650,000 |  |

## 붙임

1. 학부모 동의서 1부
2. 안전 계획 1부`,
      schedule: [
        { date: addDaysISO(today, -200), item: '사전 안전 교육', note: '각 학급' },
        { date: addDaysISO(today, -197), item: '현장체험학습 실시', note: '서울대공원' },
      ],
      budget: [
        { item: '전세버스', amount: 500000, note: '2대' },
        { item: '입장료', amount: 150000, note: '학생 44명' },
      ],
      attachments: ['학부모 동의서', '안전 계획'],
      citations: [
        {
          sourceId: 'reg-2026-003',
          title: '2026학년도 현장체험학습 운영 지침',
          clause: '제5조 2항',
          page: 3,
          quote: '현장체험학습을 실시하려는 학교는 체험일 7일 전까지 학부모 동의서를 제출받아야 한다.',
        },
      ],
      checklist: [
        { id: 'old1', label: '학교장 승인', checked: true, required: true },
        { id: 'old2', label: '학부모 동의서 배부·회수', checked: true, required: true },
      ],
      versions: [
        {
          id: 'ver-last-year',
          label: 'v1 · 최종본',
          createdAt: addDaysISO(today, -195),
          format: 'hwpx',
          filename: '2025학년도_현장체험학습_계획서.hwpx',
          validation: 'pass',
        },
      ],
      snapshots: [],
      memo: '2025학년도 3학년 현장체험학습 계획서 최종본입니다.',
      aiGenerated: true,
      generationMasked: false,
      createdAt: addDaysISO(today, -210),
      updatedAt: addDaysISO(today, -195),
    },
  ];

  const fieldtripSeed = drafts.find((draft) => draft.id === 'draft-fieldtrip');
  if (fieldtripSeed) {
    fieldtripSeed.snapshots = [
      {
        id: 'snap-fieldtrip-v1',
        label: 'v1 · 예산 확정 전',
        createdAt: `${addDaysISO(today, -2)}T09:20:00+09:00`,
        authorUid: 'u-kim',
        source: 'manual',
        title: '2026학년도 겨울 현장체험학습 계획서',
        contentMarkdown: fieldtripSeed.contentMarkdown
          .replace('| 체험 프로그램 | 230,000 | 2개 조 |', '| 체험 프로그램 | 336,000 | 2개 조 |')
          .replace('| 합계 | 1,106,000 |  |', '| 합계 | 1,212,000 |  |')
          .replace('라. 비상 연락망과 응급처치 키트를 인솔 교사가 휴대한다.\n', ''),
      },
    ];
  }

  const policyQueries: PolicyQuery[] = [
    {
      id: 'q-seed-1',
      schoolId: DEFAULT_SCHOOL_ID,
      uid: 'u-kim',
      question: '현장체험학습 학부모 동의서는 언제까지 받아야 하나요?',
      answer:
        '현장체험학습은 체험일 7일 전까지 학부모 동의서를 받아야 합니다. 동의서에는 장소·일시·교통수단·인솔자·안전 관리 계획을 포함하고, 일정과 준비물은 체험일 3일 전까지 안내해야 합니다.',
      citations: [
        {
          sourceId: 'reg-2026-003',
          title: '2026학년도 현장체험학습 운영 지침',
          clause: '제5조 2항',
          page: 3,
          quote: '현장체험학습을 실시하려는 학교는 체험일 7일 전까지 학부모 동의서를 제출받아야 한다.',
        },
      ],
      conditions: ['체험일 7일 전까지 동의서 제출', '체험일 3일 전까지 일정·준비물 안내'],
      exceptions: ['긴급 재난으로 일정을 변경한 경우 별도 안내 지침 적용'],
      confidence: 'high',
      needsHumanCheck: false,
      feedback: 'helpful',
      createdAt: addDaysISO(today, -1),
    },
    {
      id: 'q-seed-2',
      schoolId: DEFAULT_SCHOOL_ID,
      uid: 'u-park',
      question: '학생 상담 기록을 AI에 입력해도 되나요?',
      answer:
        '학생 상담 기록은 민감정보에 해당하여 외부 생성형 AI에 입력할 수 없습니다. 접근 권한을 담당자와 관리자로 제한하고, AI를 활용해야 하는 경우에도 개인정보를 마스킹한 뒤 담당 교사의 확인을 거쳐야 합니다.',
      citations: [
        {
          sourceId: 'reg-privacy-2026',
          title: '학생 개인정보 보호 및 AI 활용 지침',
          clause: '제7조 2항',
          page: 4,
          quote: '학생의 이름, 학번, 연락처, 건강, 상담, 징계, 성적이 포함된 자료는 외부 생성형 AI 서비스에 입력할 수 없다.',
        },
      ],
      conditions: ['개인정보 마스킹', '담당 교사 확인', '감사 기록'],
      exceptions: [],
      confidence: 'high',
      needsHumanCheck: false,
      feedback: 'helpful',
      createdAt: addDaysISO(today, -2),
    },
  ];

  const notices: Notice[] = [
    {
      id: 'notice-fieldtrip',
      schoolId: DEFAULT_SCHOOL_ID,
      title: '2026학년도 겨울 현장체험학습 계획 제출 안내',
      publisher: '동부교육지원청 체험교육팀',
      receivedAt: receivedTwoDaysAgo,
      rawText: `2026학년도 겨울 현장체험학습 계획 제출 안내

1. 관련: 2026학년도 현장체험학습 운영 지침
2. 제출 대상: 관내 초등학교 3~6학년
3. 제출 기한: ${formatKoreanDate(dueFieldTrip, { withWeekday: true })} 17:00까지
4. 제출 서류: 현장체험학습 계획서 1부, 안전 계획 1부, 학부모 동의서 서식 1부
5. 제출 형식: 한글(HWPX) 1부와 PDF 1부를 함께 제출
6. 제출처: 동부교육지원청 체험교육팀
7. 유의 사항: 참여 인원 40명당 안전 요원 1명 이상 배치 결과를 계획서에 포함하여 주시기 바랍니다.

문의: 체험교육팀 02-000-0000`,
      sensitivity: 'green',
      status: 'confirmed',
      extractedTaskIds: ['t-fieldtrip'],
      createdAt: receivedTwoDaysAgo,
    },
    {
      id: 'notice-safety',
      schoolId: DEFAULT_SCHOOL_ID,
      title: '12월 학교 시설 안전 점검표 제출',
      publisher: '한샘초등학교 교무실',
      receivedAt: receivedThreeDaysAgo,
      rawText: `12월 학교 시설 안전 점검표 제출

- 제출 기한: ${formatKoreanDate(dueSafety, { withWeekday: true })} 17:00
- 제출 서류: 12월 시설 안전 점검표 1부
- 점검 항목: 건물 외벽, 계단 난간, 운동장 놀이시설, 소방 설비, 전기 설비
- 제출처: 교무실 박서준
- 유의: 위험 요소 발견 시 즉시 사용 중지 및 사진 첨부

문의: 교무행정실 02-000-0001`,
      sensitivity: 'green',
      status: 'confirmed',
      extractedTaskIds: ['t-safety'],
      createdAt: receivedThreeDaysAgo,
    },
    {
      id: 'notice-survey',
      schoolId: DEFAULT_SCHOOL_ID,
      title: '2026년 급식 만족도 설문 참여 안내',
      publisher: '서울특별시교육청 학교급식과',
      receivedAt: receivedYesterday,
      rawText: `2026년 급식 만족도 설문 참여 안내

1. 참여 기간: ${formatKoreanDate(addDaysISO(today, 1))} ~ ${formatKoreanDate(dueSurvey)}
2. 참여 대상: 학생, 학부모, 교직원
3. 참여 방법: 학교 급식 만족도 설문 시스템 접속 후 응답
4. 제출 기한: ${formatKoreanDate(dueSurvey, { withWeekday: true })} 18:00
5. 요청 사항: 학부모 참여 안내 가정통신문 발송 및 참여율 제고 협조

문의: 학교급식과 02-000-0002`,
      sensitivity: 'green',
      status: 'confirmed',
      extractedTaskIds: ['t-survey'],
      createdAt: receivedYesterday,
    },
    {
      id: 'notice-afterschool',
      schoolId: DEFAULT_SCHOOL_ID,
      title: '2026학년도 겨울방학 늘봄학교 운영 계획 제출 안내',
      publisher: '동부교육지원청 늘봄교육팀',
      receivedAt: receivedYesterday,
      rawText: `2026학년도 겨울방학 늘봄학교 운영 계획 제출 안내

1. 운영 기간: 2026. 12. 28.(월) ~ 2027. 1. 15.(금)
2. 제출 기한: ${formatKoreanDate(dueAfterSchool, { withWeekday: true })} 17:00까지
3. 제출 서류: 겨울방학 늘봄학교 운영 계획서 1부, 강사 명단 1부, 안전 관리 계획 1부
4. 제출 형식: HWPX 1부, PDF 1부
5. 제출처: 동부교육지원청 늘봄교육팀
6. 유의 사항: 돌봄이 필요한 학생 우선 선정 결과와 프로그램별 안전 관리 방안을 포함해 주세요.

문의: 늘봄교육팀 02-000-0003`,
      sensitivity: 'yellow',
      status: 'new',
      extractedTaskIds: [],
      createdAt: receivedYesterday,
    },
    {
      id: 'notice-wintercamp',
      schoolId: DEFAULT_SCHOOL_ID,
      title: '겨울방학 캠프 참가 신청 및 안전계획 제출',
      publisher: '서울특별시교육청 창의교육과',
      receivedAt: receivedTwoDaysAgo,
      rawText: `겨울방학 캠프 참가 신청 및 안전계획 제출

1. 신청 기한: ${formatKoreanDate(dueWinterCamp, { withWeekday: true })} 17:00
2. 제출 서류: 참가 신청서 1부, 안전계획서 1부, 보험 가입 확인서 1부
3. 제출 형식: HWPX 1부
4. 제출처: 창의교육과
5. 문의: 02-000-0004

※ 안전계획서에는 비상 연락망과 인솔자 배치 계획을 포함해 주시기 바랍니다.`,
      sensitivity: 'green',
      status: 'new',
      extractedTaskIds: [],
      createdAt: receivedTwoDaysAgo,
    },
  ];

  const tasks: Task[] = [
    {
      id: 't-fieldtrip',
      schoolId: DEFAULT_SCHOOL_ID,
      title: '겨울 현장체험학습 계획서 제출',
      dueDate: dueFieldTrip,
      dueTime: '17:00',
      ownerUid: 'u-kim',
      status: 'todo',
      priority: 'high',
      sourceNoticeId: 'notice-fieldtrip',
      linkedDraftId: 'draft-fieldtrip',
      sourceQuote: `${formatKoreanDate(dueFieldTrip)}(금) 17:00까지 현장체험학습 계획서 1부, 안전 계획 1부, 학부모 동의서 서식 1부를 제출`,
      submissionTo: '동부교육지원청 체험교육팀',
      format: 'HWPX 1부, PDF 1부',
      requiredDocuments: ['현장체험학습 계획서', '안전 계획', '학부모 동의서 서식'],
      createdAt: receivedTwoDaysAgo,
      updatedAt: receivedTwoDaysAgo,
    },
    {
      id: 't-safety',
      schoolId: DEFAULT_SCHOOL_ID,
      title: '12월 학교 시설 안전 점검표 제출',
      dueDate: dueSafety,
      dueTime: '17:00',
      ownerUid: 'u-park',
      status: 'todo',
      priority: 'high',
      sourceNoticeId: 'notice-safety',
      sourceQuote: `${formatKoreanDate(dueSafety)}(월) 17:00까지 12월 시설 안전 점검표 1부 제출`,
      submissionTo: '교무실 박서준',
      format: 'HWPX 1부',
      requiredDocuments: ['12월 시설 안전 점검표'],
      createdAt: receivedThreeDaysAgo,
      updatedAt: receivedThreeDaysAgo,
    },
    {
      id: 't-survey',
      schoolId: DEFAULT_SCHOOL_ID,
      title: '급식 만족도 설문 학부모 안내 및 참여 독려',
      dueDate: dueSurvey,
      dueTime: '18:00',
      ownerUid: 'u-kim',
      status: 'todo',
      priority: 'medium',
      sourceNoticeId: 'notice-survey',
      sourceQuote: `${formatKoreanDate(dueSurvey)}(금) 18:00까지 학부모 참여 안내 및 참여율 제고`,
      submissionTo: '학교급식과 설문 시스템',
      requiredDocuments: ['가정통신문', '학부모 참여 안내'],
      createdAt: receivedYesterday,
      updatedAt: receivedYesterday,
    },
    {
      id: 't-weekly-report',
      schoolId: DEFAULT_SCHOOL_ID,
      title: '주간 업무보고 제출',
      dueDate: delayedReport,
      dueTime: '18:00',
      ownerUid: 'u-kim',
      status: 'todo',
      priority: 'high',
      sourceQuote: '매주 금요일 18시까지 주간 업무보고 제출',
      submissionTo: '교무실',
      requiredDocuments: ['주간 업무보고'],
      notes: '지난주 보고 누락분입니다. 늦어도 다음 주 초까지 제출하세요.',
      createdAt: addDaysISO(today, -9),
      updatedAt: addDaysISO(today, -2),
    },
    {
      id: 't-afterschool',
      schoolId: DEFAULT_SCHOOL_ID,
      title: '겨울방학 늘봄학교 강사 배치·안전 관리 확인',
      dueDate: dueAfterSchool,
      dueTime: '17:00',
      ownerUid: 'u-choi',
      status: 'todo',
      priority: 'medium',
      sourceQuote: '강사 명단과 프로그램별 안전 관리 방안 확인',
      submissionTo: '늘봄교육팀',
      format: 'HWPX 1부, PDF 1부',
      requiredDocuments: ['강사 명단', '안전 관리 계획'],
      createdAt: receivedYesterday,
      updatedAt: receivedYesterday,
    },
    {
      id: 't-training',
      schoolId: DEFAULT_SCHOOL_ID,
      title: '교직원 심폐소생술 안전 연수 참석',
      dueDate: dueTraining,
      dueTime: '15:00',
      ownerUid: 'u-kim',
      status: 'todo',
      priority: 'low',
      submissionTo: '보건실',
      notes: '연수 이수 후 수료증을 교무실에 제출합니다.',
      createdAt: addDaysISO(today, -5),
      updatedAt: addDaysISO(today, -5),
    },
    {
      id: 't-done',
      schoolId: DEFAULT_SCHOOL_ID,
      title: '12월 급식 위생 점검 참관',
      dueDate: addDaysISO(today, -4),
      dueTime: '11:00',
      ownerUid: 'u-park',
      status: 'done',
      priority: 'medium',
      submissionTo: '급식실',
      createdAt: addDaysISO(today, -8),
      updatedAt: addDaysISO(today, -4),
    },
    {
      id: 't-nextweek',
      schoolId: DEFAULT_SCHOOL_ID,
      title: '겨울방학 안전 점검 계획 수립',
      dueDate: nextWeekdayISO(today, 17),
      dueTime: '17:00',
      ownerUid: 'u-park',
      status: 'todo',
      priority: 'medium',
      requiredDocuments: ['안전 점검 계획'],
      createdAt: addDaysISO(today, -1),
      updatedAt: addDaysISO(today, -1),
    },
  ];

  const qualityFeedback: QualityFeedback[] = [
    {
      id: 'qf-seed-1',
      uid: 'u-kim',
      targetType: 'draft',
      targetId: 'draft-fieldtrip',
      targetTitle: '2026학년도 겨울 현장체험학습 계획서',
      rating: 'helpful',
      comment: '일정, 예산, 안전 계획을 한 번에 잡아 주어 문서 작성 시간이 줄었습니다.',
      createdAt: addDaysISO(today, -1),
    },
    {
      id: 'qf-seed-2',
      uid: 'u-park',
      targetType: 'notice',
      targetId: 'notice-survey',
      targetTitle: '2026년 급식 만족도 설문 참여 안내',
      rating: 'not_helpful',
      comment: '참여 기간과 제출 마감일을 더 명확히 구분해 주세요.',
      createdAt: addDaysISO(today, -2),
    },
  ];

  const auditLogs: AuditLog[] = [
    {
      id: 'log-1',
      schoolId: DEFAULT_SCHOOL_ID,
      actorUid: 'u-kim',
      actorName: '김하늘',
      action: 'ai.generate',
      targetType: 'draft',
      targetId: 'draft-fieldtrip',
      targetTitle: '2026학년도 겨울 현장체험학습 계획서',
      model: 'local-rule-v1',
      tokensIn: 2480,
      tokensOut: 1640,
      detail: '민감도 노랑 · 마스킹 후 초안 생성',
      createdAt: addDaysISO(today, -3),
    },
    {
      id: 'log-2',
      schoolId: DEFAULT_SCHOOL_ID,
      actorUid: 'u-park',
      actorName: '박서준',
      action: 'ai.extract',
      targetType: 'notice',
      targetId: 'notice-fieldtrip',
      targetTitle: '2026학년도 겨울 현장체험학습 계획 제출 안내',
      model: 'local-rule-v1',
      tokensIn: 1200,
      tokensOut: 540,
      detail: '업무 3건 후보 추출 · 교사 확인 대기',
      createdAt: receivedTwoDaysAgo,
    },
    {
      id: 'log-3',
      schoolId: DEFAULT_SCHOOL_ID,
      actorUid: 'u-kim',
      actorName: '김하늘',
      action: 'ai.ask',
      targetType: 'policy',
      targetTitle: '현장체험학습 학부모 동의서는 언제까지 받아야 하나요?',
      model: 'local-rule-v1',
      tokensIn: 1900,
      tokensOut: 320,
      detail: '출처 1건 · 신뢰도 높음',
      createdAt: addDaysISO(today, -1),
    },
    {
      id: 'log-4',
      schoolId: DEFAULT_SCHOOL_ID,
      actorUid: 'u-kim',
      actorName: '김하늘',
      action: 'doc.export',
      targetType: 'draft',
      targetId: 'draft-family-letter',
      targetTitle: '12월 학부모 안내 가정통신문',
      detail: 'HWPX 구조 검증 통과',
      createdAt: addDaysISO(today, -1),
    },
    {
      id: 'log-5',
      schoolId: DEFAULT_SCHOOL_ID,
      actorUid: 'u-park',
      actorName: '박서준',
      action: 'task.update',
      targetType: 'task',
      targetId: 't-done',
      targetTitle: '12월 급식 위생 점검 참관',
      detail: '완료 처리',
      createdAt: addDaysISO(today, -4),
    },
    {
      id: 'log-6',
      schoolId: DEFAULT_SCHOOL_ID,
      actorUid: 'u-kim',
      actorName: '김하늘',
      action: 'login',
      targetType: 'session',
      detail: '로그인',
      createdAt: addDaysISO(today, -1),
    },
  ];

  const usage: AiUsageRecord[] = [
    {
      id: 'usage-1',
      schoolId: DEFAULT_SCHOOL_ID,
      uid: 'u-kim',
      date: addDaysISO(today, -3),
      operation: 'docGenerate',
      tokensIn: 2480,
      tokensOut: 1640,
      costUsd: 0.005,
      createdAt: addDaysISO(today, -3),
    },
    {
      id: 'usage-2',
      schoolId: DEFAULT_SCHOOL_ID,
      uid: 'u-park',
      date: receivedTwoDaysAgo,
      operation: 'noticeExtract',
      tokensIn: 1200,
      tokensOut: 540,
      costUsd: 0.001,
      createdAt: receivedTwoDaysAgo,
    },
    {
      id: 'usage-3',
      schoolId: DEFAULT_SCHOOL_ID,
      uid: 'u-kim',
      date: addDaysISO(today, -1),
      operation: 'policyAsk',
      tokensIn: 1900,
      tokensOut: 320,
      costUsd: 0.002,
      createdAt: addDaysISO(today, -1),
    },
    {
      id: 'usage-4',
      schoolId: DEFAULT_SCHOOL_ID,
      uid: 'u-kim',
      date: today,
      operation: 'docCheck',
      tokensIn: 1200,
      tokensOut: 260,
      costUsd: 0.0015,
      createdAt: createdAt,
    },
    {
      id: 'usage-5',
      schoolId: DEFAULT_SCHOOL_ID,
      uid: 'u-choi',
      date: today,
      operation: 'policyAsk',
      tokensIn: 1500,
      tokensOut: 280,
      costUsd: 0.0018,
      createdAt: createdAt,
    },
  ];

  const settings: AppSettings = {
    fontScale: 100,
    dailyAiQuota: 40,
    retentionYears: 1,
    aiProvider: 'auto',
  };

  return {
    school,
    members,
    templates,
    formTemplates: [],
    sources: [...sources, REAL_FIELDTRIP_SOURCE],
    chunks: [...chunks, ...REAL_FIELDTRIP_CHUNKS],
    drafts,
    policyQueries,
    notices,
    tasks,
    qualityFeedback,
    auditLogs,
    usage,
    settings,
  };
}

export function buildInitialData(): SeedData {
  const createdAt = nowISO();
  return {
    school: {
      id: DEFAULT_SCHOOL_ID,
      name: '우리 학교',
      district: '교육지원청',
      createdAt,
    },
    members: [],
    templates: buildDocumentTemplates(createdAt),
    formTemplates: [],
    sources: [],
    chunks: [],
    drafts: [],
    policyQueries: [],
    notices: [],
    tasks: [],
    qualityFeedback: [],
    auditLogs: [],
    usage: [],
    settings: {
      fontScale: 100,
      dailyAiQuota: 40,
      retentionYears: 1,
      aiProvider: 'auto',
    },
  };
}

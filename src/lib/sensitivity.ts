import type { Sensitivity } from '../types';

const RED_SIGNALS: Array<{ pattern: RegExp; label: string }> = [
  { pattern: /주민등록|주민번호|외국인등록번호/, label: '주민등록번호' },
  { pattern: /건강\s*(상태|기록|검사)|병력|진단|복약|투약|치료\s*기록|정신\s*건강|장애\s*정도|의료\s*정보/, label: '건강·의료 정보' },
  { pattern: /상담\s*(기록|일지|내용)|학부모\s*상담|개인\s*상담|고민\s*상담/, label: '상담 기록' },
  { pattern: /징계|선도\s*위원회|폭력\s*사건|아동\s*학대|가정\s*폭력|학교폭력\s*사건/, label: '징계·사건 기록' },
  { pattern: /인사\s*(기록|평정)|교원\s*인사|근무\s*성적|징계\s*요구|급여\s*명세|호봉/, label: '인사 기록' },
  { pattern: /성적\s*(표|기록|관리)|생활기록부|수행평가\s*점수/, label: '학생 성적' },
];

const YELLOW_SIGNALS: Array<{ pattern: RegExp; label: string }> = [
  { pattern: /01[016789][-.\s]?\d{3,4}[-.\s]?\d{4}/, label: '휴대전화 번호' },
  { pattern: /0\d{1,2}[-.\s]?\d{3,4}[-.\s]?\d{4}/, label: '전화번호' },
  { pattern: /[\w.+-]+@[\w-]+\.[\w.]+/, label: '이메일' },
  { pattern: /\d{1,2}\s*학년\s*\d{1,2}\s*반\s*\d{1,2}\s*번/, label: '학번' },
  { pattern: /(이름|성명|담당자|교사|학생|학부모)\s*[:：]\s*[가-힣]{2,4}/, label: '이름' },
  { pattern: /예산|계약\s*금액|견적|업체|단가|집행\s*내역/, label: '예산·계약 정보' },
  { pattern: /교직원\s*(명단|연락처)|비상\s*연락망/, label: '교직원 연락처' },
  { pattern: /(서울|부산|대구|인천|광주|대전|울산|경기|강원|충북|충남|전북|전남|경북|경남|제주)[^\n]{0,20}(로|길|동)\s*\d+/, label: '주소' },
];

export interface SensitivityAssessment {
  level: Sensitivity;
  reasons: string[];
}

export function assessSensitivity(text: string, fallback: Sensitivity = 'green'): SensitivityAssessment {
  const reasons: string[] = [];
  for (const signal of RED_SIGNALS) {
    if (signal.pattern.test(text)) reasons.push(signal.label);
  }
  if (reasons.length > 0) return { level: 'red', reasons };

  for (const signal of YELLOW_SIGNALS) {
    if (signal.label === '전화번호' && reasons.includes('휴대전화 번호')) continue;
    if (signal.pattern.test(text) && !reasons.includes(signal.label)) reasons.push(signal.label);
  }
  if (reasons.length > 0) return { level: 'yellow', reasons };
  if (fallback === 'yellow') return { level: 'yellow', reasons: ['템플릿 기본 등급이 내부용입니다'] };
  if (fallback === 'red') return { level: 'red', reasons: ['선택한 기본 등급이 AI 전송 금지입니다'] };
  return { level: 'green', reasons: [] };
}

export function canSendToAi(level: Sensitivity): boolean {
  return level !== 'red';
}

export interface MaskSummaryItem {
  type: string;
  count: number;
}

export interface MaskResult {
  masked: string;
  items: MaskSummaryItem[];
  hadChanges: boolean;
}

function bump(items: MaskSummaryItem[], type: string): void {
  const found = items.find((item) => item.type === type);
  if (found) found.count += 1;
  else items.push({ type, count: 1 });
}

export function maskText(input: string, extraNames: string[] = []): MaskResult {
  let masked = input;
  const items: MaskSummaryItem[] = [];

  const countAndReplace = (regex: RegExp, type: string, replacement: string | ((...args: string[]) => string)) => {
    masked = masked.replace(regex, (...args) => {
      bump(items, type);
      return typeof replacement === 'function' ? replacement(...(args as string[])) : replacement;
    });
  };

  countAndReplace(/\d{6}\s*[-–]\s*\d{7}/g, '주민등록번호', '******-*******');
  countAndReplace(/01[016789][-.\s]?\d{3,4}[-.\s]?\d{4}/g, '휴대전화', '010-****-****');
  countAndReplace(/0\d{1,2}[-.\s]?\d{3,4}[-.\s]?\d{4}/g, '전화번호', '02-***-****');
  countAndReplace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '이메일', '***@***.***');
  countAndReplace(
    /(\d{1,2})\s*학년\s*(\d{1,2})\s*반\s*(\d{1,2})\s*번/g,
    '학번',
    (_all: string, grade: string, cls: string, num: string) => `${grade}학년 ${cls}반 ${'○'.repeat(num.length)}번`,
  );

  const seenNames = new Set<string>();
  for (const name of extraNames) {
    const clean = name.trim();
    if (clean.length < 2 || clean.length > 5 || seenNames.has(clean)) continue;
    seenNames.add(clean);
    const regex = new RegExp(clean, 'g');
    if (regex.test(masked)) {
      masked = masked.replace(regex, `${clean[0]}${'○'.repeat(clean.length - 1)}`);
      bump(items, '이름');
    }
  }

  countAndReplace(
    /((?:이름|성명|담당자|교사|학생|학부모)\s*[:：]\s*)([가-힣]{2,4})/g,
    '이름',
    (_all: string, label: string, name: string) => `${label}${name[0]}${'○'.repeat(name.length - 1)}`,
  );

  countAndReplace(
    /((?:서울|부산|대구|인천|광주|대전|울산|경기|강원|충북|충남|전북|전남|경북|경남|제주)[^\n]{0,20}(?:로|길|동)\s*)\d+/g,
    '주소',
    (_all: string, prefix: string) => `${prefix}○○○`,
  );

  return { masked, items, hadChanges: items.length > 0 };
}

export function maskingPreview(text: string, extraNames: string[] = []): MaskResult & { originalLength: number } {
  const result = maskText(text, extraNames);
  return { ...result, originalLength: text.length };
}

export function sensitivityRank(level: Sensitivity): number {
  return level === 'red' ? 3 : level === 'yellow' ? 2 : 1;
}

export function highestSensitivity(levels: Sensitivity[]): Sensitivity {
  return levels.reduce<Sensitivity>((highest, level) => (sensitivityRank(level) > sensitivityRank(highest) ? level : highest), 'green');
}

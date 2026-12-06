import { describe, expect, it } from 'vitest';
import { assessSensitivity, canSendToAi, maskText, highestSensitivity } from './sensitivity';

describe('sensitivity', () => {
  it('detects red student records', () => {
    const result = assessSensitivity('3학년 학생 건강 기록과 상담 일지를 정리했습니다.');
    expect(result.level).toBe('red');
    expect(result.reasons.length).toBeGreaterThan(0);
    expect(canSendToAi(result.level)).toBe(false);
  });

  it('detects yellow contact details', () => {
    const result = assessSensitivity('담당자 김하늘 010-1234-5678로 연락 주세요.');
    expect(result.level).toBe('yellow');
    expect(canSendToAi(result.level)).toBe(true);
    expect(result.reasons).not.toContain('전화번호');
  });

  it('keeps a public regulation green', () => {
    const result = assessSensitivity('현장체험학습 운영 지침의 안전 요원 배치 기준입니다.');
    expect(result.level).toBe('green');
  });

  it('masks phone, email, student number and names', () => {
    const text = '김하늘 담당 010-1234-5678, haneul@example.com, 3학년 2반 15번';
    const masked = maskText(text, ['김하늘']);
    expect(masked.masked).not.toContain('010-1234-5678');
    expect(masked.masked).not.toContain('haneul@example.com');
    expect(masked.masked).not.toContain('15번');
    expect(masked.masked).toContain('김○○');
    expect(masked.items.length).toBeGreaterThanOrEqual(4);
    expect(masked.hadChanges).toBe(true);
  });

  it('picks the highest sensitivity', () => {
    expect(highestSensitivity(['green', 'yellow', 'red', 'green'])).toBe('red');
    expect(highestSensitivity(['green', 'yellow'])).toBe('yellow');
  });
});

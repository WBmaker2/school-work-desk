import { describe, expect, it } from 'vitest';
import { buildSeedData } from '../data/seed';
import {
  filledFilename,
  isOpenField,
  normalizeFieldLabel,
  suggestTemplateValues,
  suggestedValuesForEmptyFields,
  uniqueFields,
} from './hwpxFill';

const seed = buildSeedData();
const draft = seed.drafts.find((item) => item.id === 'draft-fieldtrip')!;

describe('HWPX form fill helpers', () => {
  it('normalizes labels for matching', () => {
    expect(normalizeFieldLabel('  안전 요원 ')).toBe('안전요원');
    expect(normalizeFieldLabel('일시:')).toBe('일시');
  });

  it('recognizes blank and placeholder values', () => {
    expect(isOpenField('')).toBe(true);
    expect(isOpenField('   ')).toBe(true);
    expect(isOpenField('{{학교명}}')).toBe(true);
    expect(isOpenField('한샘초등학교')).toBe(false);
  });

  it('deduplicates repeated labels and counts occurrences', () => {
    const fields = uniqueFields([
      { label: '학교명', value: '' },
      { label: '학교명 ', value: '' },
      { label: '대상', value: '3학년' },
    ]);
    expect(fields).toHaveLength(2);
    expect(fields[0].occurrences).toBe(2);
  });

  it('suggests only structured values from a draft', () => {
    const suggestions = suggestTemplateValues(
      [
        { label: '학교명', value: '' },
        { label: '담당', value: '' },
        { label: '일시', value: '' },
        { label: '대상', value: '' },
        { label: '장소', value: '' },
        { label: '예상 예산', value: '' },
        { label: '안전 요원', value: '' },
        { label: '비상 연락처', value: '' },
      ],
      { schoolName: '한샘초등학교', teacherName: '김하늘', department: '3학년 담임', draft },
    );
    expect(suggestions['학교명']).toBe('한샘초등학교');
    expect(suggestions['담당']).toBe('김하늘');
    expect(suggestions['대상']).toContain('46명');
    expect(suggestions['장소']).toBe('국립과천과학관');
    expect(suggestions['예상 예산']).toBe('1,106,000원');
    expect(suggestions['안전 요원']).toBe('2명');
    expect(suggestions['일시']).toBeTruthy();
    expect(suggestions['비상 연락처']).toBeUndefined();
  });

  it('does not overwrite values already typed by the teacher', () => {
    const values = suggestedValuesForEmptyFields(
      [{ label: '학교명', value: '' }, { label: '담당', value: '' }],
      { 학교명: '직접 입력한 학교', 담당: '' },
      { schoolName: '한샘초등학교', teacherName: '김하늘', department: '3학년 담임' },
    );
    expect(values['학교명']).toBe('직접 입력한 학교');
    expect(values['담당']).toBe('김하늘');
  });

  it('builds a safe filled filename', () => {
    expect(filledFilename('현장체험학습_계획서.hwpx')).toBe('현장체험학습_계획서_채움.hwpx');
  });
});

import type { BudgetItem } from '../types';
import { formatWon } from './dates';

const AMOUNT_PATTERN = /([\d][\d,.]*)\s*(만\s*원|만원|원)/;

export function parseBudgetFromMemo(memo: string): BudgetItem[] {
  const items: BudgetItem[] = [];
  const clauses = memo.split(/\n|·|;|\.(?=\s|$)|,(?!\d)/);
  for (const rawClause of clauses) {
    const line = rawClause.trim();
    if (!line || /합계|총액|총예산|계\s*[:：]/.test(line)) continue;
    const matches = [...line.matchAll(new RegExp(AMOUNT_PATTERN.source, 'g'))];
    for (const match of matches) {
      const numeric = Number(match[1].replace(/,/g, ''));
      if (!Number.isFinite(numeric) || numeric <= 0) continue;
      const amount = match[2].includes('만') ? numeric * 10000 : numeric;
      let label = line.slice(0, match.index).replace(/^[-–•*\d.\s:：]+/, '').trim();
      label = label.replace(/(예산|비용|금액|소요)\s*[:：]?$/, '').trim();
      if (label.length < 2) {
        const after = line.slice((match.index ?? 0) + match[0].length).replace(/^[\s,·-]+/, '').trim();
        label = after.slice(0, 20) || '항목';
      }
      if (items.some((item) => item.item === label)) continue;
      items.push({ item: label.slice(0, 28), amount, note: '메모에서 추출' });
    }
  }
  return items.slice(0, 10);
}

export function sumBudget(items: BudgetItem[]): number {
  return items.reduce((total, item) => total + (Number.isFinite(item.amount) ? item.amount : 0), 0);
}

export function budgetToMarkdown(items: BudgetItem[]): string {
  if (!items.length) return '';
  const rows = items.map((item) => `| ${item.item} | ${item.amount.toLocaleString('ko-KR')} | ${item.note ?? '-'} |`);
  rows.push(`| 합계 | ${sumBudget(items).toLocaleString('ko-KR')} |  |`);
  return ['| 항목 | 금액(원) | 비고 |', '| --- | --- | --- |', ...rows].join('\n');
}

export function defaultPlanBudget(): BudgetItem[] {
  return [
    { item: '전세버스', amount: 600000, note: '예시 금액 · 실제 견적 확인' },
    { item: '입장료·체험비', amount: 400000, note: '예시 금액 · 인원에 따라 조정' },
    { item: '교육활동보험', amount: 92000, note: '예시 금액 · 학생 전원' },
    { item: '간식·준비물', amount: 120000, note: '예시 금액' },
  ];
}

export function budgetSummaryLine(items: BudgetItem[]): string {
  if (!items.length) return '예산 없음';
  return `${items.length}개 항목 · 합계 ${formatWon(sumBudget(items))}`;
}

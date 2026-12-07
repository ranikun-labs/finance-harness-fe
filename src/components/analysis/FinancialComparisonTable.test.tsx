import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { FinancialComparisonTable } from '@/components/analysis/FinancialComparisonTable';
import { DEMO_ANALYSIS } from '@/features/analysis/demoData';
import { formatKrwEok } from '@/features/analysis/format';
import { I18nProvider } from '@/i18n/I18nContext';

const COMPANY = '예시 기업 A';
const periods = [
  DEMO_ANALYSIS.priorYear,
  DEMO_ANALYSIS.previousQuarter,
  DEMO_ANALYSIS.current,
].filter((p): p is NonNullable<typeof p> => p !== undefined);

function renderTable(locale: 'ko' | 'en' = 'ko') {
  return render(
    <I18nProvider locale={locale}>
      <FinancialComparisonTable companyName={COMPANY} periods={periods} />
    </I18nProvider>,
  );
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function rowCells(label: string): HTMLElement[] {
  const tr = screen.getByRole('rowheader', { name: new RegExp(escapeRegex(label)) }).closest('tr');
  if (!tr) throw new Error(`row ${label} not found`);
  return within(tr).getAllByRole('cell');
}

describe('FinancialComparisonTable (RPL-298 스키마)', () => {
  it('OK 기간의 화면 값은 입력 원 단위를 억 원으로만 바꾼 값과 같다', () => {
    renderTable();
    const current = DEMO_ANALYSIS.current;
    const [revenue, profit] = rowCells(current.reportedPeriodLabel ?? '');
    expect(revenue).toHaveTextContent(formatKrwEok(current.revenueKrw) ?? 'x');
    // 영업손실(음수)은 부호를 유지한다.
    expect(profit).toHaveTextContent(formatKrwEok(current.operatingProfitKrw) ?? 'x');
    expect(profit.textContent).toContain('-');
  });

  it('status가 OK가 아니면 수치는 전부 "미확인"이며 0으로 보이지 않는다', () => {
    renderTable();
    const [revenue, profit] = rowCells('2025 Q3');
    expect(revenue).toHaveTextContent('미확인');
    expect(profit).toHaveTextContent('미확인');
    expect(revenue.textContent).not.toMatch(/^0/);
  });

  it('순이익 행을 만들지 않는다', () => {
    renderTable();
    expect(screen.queryByText(/순이익/)).toBeNull();
  });

  it('표에 캡션과 열·행 헤더가 있다', () => {
    renderTable();
    const table = screen.getByRole('table', { name: `${COMPANY} 분기 실적 비교표` });
    expect(within(table).getAllByRole('columnheader')).toHaveLength(3);
    expect(within(table).getAllByRole('rowheader')).toHaveLength(periods.length);
  });

  it('영문 locale에서도 캡션과 열 이름이 영문이다', () => {
    renderTable('en');
    expect(
      screen.getByRole('table', { name: /Quarterly financial comparison/ }),
    ).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Revenue' })).toBeInTheDocument();
  });
});

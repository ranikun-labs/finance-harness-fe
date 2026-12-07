import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { FinancialComparisonTable } from '@/components/analysis/FinancialComparisonTable';
import { DEMO_ANALYSIS } from '@/features/analysis/demoData';
import { I18nProvider } from '@/i18n/I18nContext';

const COMPANY = '예시 기업 A';
const periods = [
  DEMO_ANALYSIS.priorYear,
  DEMO_ANALYSIS.previousQuarter,
  DEMO_ANALYSIS.current,
].filter((p): p is NonNullable<typeof p> => p != null);

function renderTable(list = periods, locale: 'ko' | 'en' = 'ko') {
  return render(
    <I18nProvider locale={locale}>
      <FinancialComparisonTable companyName={COMPANY} periods={list} />
    </I18nProvider>,
  );
}

/** 표(데스크톱 형태) 안의 행 셀. 카드 형태와 섞이지 않도록 table 안에서만 찾는다. */
function tableRowCells(label: string): HTMLElement[] {
  const table = screen.getByRole('table', { name: `${COMPANY} 분기 실적 비교표` });
  const rowHeader = within(table).getByRole('rowheader', { name: new RegExp(label) });
  const tr = rowHeader.closest('tr');
  if (!tr) throw new Error(`row ${label} not found`);
  return within(tr).getAllByRole('cell');
}

describe('FinancialComparisonTable (RPL-298 스키마)', () => {
  it('리터럴 값으로 억 원 표시를 단언한다(원→억 변환 경로 포함)', () => {
    renderTable();
    const [revenue, profit] = tableRowCells('2026 Q3');
    expect(revenue.textContent).toBe('1,180.2');
    expect(profit.textContent).toBe('-21.5');
    const [prevRevenue, prevProfit] = tableRowCells('2026 Q2');
    expect(prevRevenue.textContent).toBe('1,234.5');
    expect(prevProfit.textContent).toBe('210.4');
  });

  it('열 헤더에 단위 "억 원"이 표시된다', () => {
    renderTable();
    expect(screen.getByRole('columnheader', { name: /매출액 \(억 원\)/ })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: /영업이익 \(억 원\)/ })).toBeInTheDocument();
  });

  it('status가 OK가 아닌 기간은 수치 전부 "미확인"이며 0이 아니다', () => {
    renderTable();
    const [revenue, profit] = tableRowCells('2025 Q3');
    expect(revenue.textContent).toBe('미확인');
    expect(profit.textContent).toBe('미확인');
  });

  it('조회되지 않은 기간(null)은 행을 만들지 않고 크래시하지 않는다', () => {
    renderTable([DEMO_ANALYSIS.current]);
    const table = screen.getByRole('table', { name: `${COMPANY} 분기 실적 비교표` });
    expect(within(table).getAllByRole('rowheader')).toHaveLength(1);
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
    renderTable(periods, 'en');
    expect(
      screen.getByRole('table', { name: /Quarterly financial comparison/ }),
    ).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: /Revenue/ })).toBeInTheDocument();
  });
});

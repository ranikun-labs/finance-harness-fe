import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { FinancialComparisonTable } from '@/components/analysis/FinancialComparisonTable';
import { DEMO_ANALYSIS } from '@/features/analysis/demoData';
import { formatMetric } from '@/features/analysis/format';
import { I18nProvider } from '@/i18n/I18nContext';

const { companyName, periods } = DEMO_ANALYSIS;

function renderTable(locale: 'ko' | 'en' = 'ko') {
  return render(
    <I18nProvider locale={locale}>
      <FinancialComparisonTable companyName={companyName} periods={periods} />
    </I18nProvider>,
  );
}

describe('FinancialComparisonTable', () => {
  it('화면 값은 입력 값과 같다(계산·반올림으로 바뀌지 않는다)', () => {
    renderTable();
    for (const row of periods) {
      const rowHeader = screen.getByRole('rowheader', { name: new RegExp(row.period) });
      const tr = rowHeader.closest('tr');
      if (!tr) throw new Error('row not found');
      const cells = within(tr).getAllByRole('cell');
      const expected = [
        row.revenue,
        row.operatingIncome,
        row.operatingMargin,
        row.revenueQoq,
        row.revenueYoy,
      ];
      expected.forEach((metric, index) => {
        const text = formatMetric(metric);
        if (text === null) {
          expect(cells[index]).toHaveTextContent('값 없음');
        } else {
          expect(cells[index]).toHaveTextContent(text);
        }
      });
    }
  });

  it('값이 없으면 0으로 보이지 않고 "값 없음"을 스크린리더에 제공한다', () => {
    renderTable();
    const noValue = screen.getAllByText('값 없음');
    expect(noValue.length).toBeGreaterThan(0);
    for (const node of noValue) {
      expect(node.textContent).toBe('값 없음');
    }
  });

  it('표에 캡션과 열·행 헤더가 있다', () => {
    renderTable();
    const table = screen.getByRole('table', { name: `${companyName} 분기 실적 비교표` });
    expect(within(table).getAllByRole('columnheader')).toHaveLength(6);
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

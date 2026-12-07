import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { MetricBarChart } from '@/components/analysis/MetricBarChart';
import { formatEok } from '@/features/analysis/format';
import { I18nProvider } from '@/i18n/I18nContext';

const items = [
  { label: '2026 Q2 (3개월)', value: 1234.5 },
  { label: '2026 Q3 (3개월)', value: null },
  { label: '2026 FY (12개월)', value: -12.3 },
];

function renderChart(list = items) {
  return render(
    <I18nProvider locale="ko">
      <MetricBarChart
        title="매출액 추이"
        description="막대 차트 설명"
        items={list}
        formatValue={formatEok}
        unavailableLabel="미확인"
      />
    </I18nProvider>,
  );
}

describe('MetricBarChart', () => {
  it('차트는 이름과 설명을 가진 이미지로 노출되고 값 텍스트가 리터럴과 같다', () => {
    const { container } = renderChart();
    expect(screen.getByRole('img', { name: '매출액 추이 막대 차트 설명' })).toBeInTheDocument();
    expect(container.textContent).toContain('1,234.5');
    expect(container.textContent).toContain('-12.3');
  });

  it('결측 항목: 막대(rect)와 0 라벨을 그리지 않고 "미확인"으로 둔다', () => {
    const nullOnly = [{ label: '2026 Q3 (3개월)', value: null }];
    const { container } = renderChart(nullOnly);
    expect(container.querySelectorAll('rect')).toHaveLength(0);
    expect(container.textContent).toContain('미확인');
    expect(container.textContent).not.toMatch(/\b0(\.0)?\b/);
  });

  it('결측 항목에도 기간 라벨을 항상 그린다', () => {
    const { container } = renderChart();
    expect(container.textContent).toContain('2026 Q3 (3개월)');
    expect(container.querySelectorAll('rect')).toHaveLength(2);
  });
});

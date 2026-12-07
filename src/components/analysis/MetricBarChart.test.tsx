import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { MetricBarChart } from '@/components/analysis/MetricBarChart';
import { I18nProvider } from '@/i18n/I18nContext';

const items = [
  { label: '2026 H1', value: 1234.5 },
  { label: '2026 Q3', value: null },
  { label: '2026 Q4', value: -12.3 },
];

const format = (v: number) => v.toFixed(1);

describe('MetricBarChart', () => {
  it('차트는 이름과 설명을 가진 이미지로 노출되고 값 텍스트가 입력과 같다', () => {
    const { container } = render(
      <I18nProvider locale="ko">
        <MetricBarChart
          title="매출액 추이"
          description="막대 차트 설명"
          items={items}
          formatValue={format}
          unavailableLabel="미확인"
        />
      </I18nProvider>,
    );
    expect(screen.getByRole('img', { name: '매출액 추이 막대 차트 설명' })).toBeInTheDocument();
    expect(container.textContent).toContain('1234.5');
    expect(container.textContent).toContain('-12.3');
  });

  it('결측 항목은 막대를 그리지 않고 "미확인"으로 둔다(rect 수 = 값 있는 항목 수)', () => {
    const { container } = render(
      <I18nProvider locale="ko">
        <MetricBarChart
          title="t"
          description="d"
          items={items}
          formatValue={format}
          unavailableLabel="미확인"
        />
      </I18nProvider>,
    );
    expect(container.querySelectorAll('rect')).toHaveLength(2);
    expect(container.textContent).toContain('미확인');
  });
});

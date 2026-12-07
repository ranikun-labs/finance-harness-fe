import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { MetricBarChart } from '@/components/analysis/MetricBarChart';
import { formatMetric } from '@/features/analysis/format';
import { I18nProvider } from '@/i18n/I18nContext';

const items = [
  { label: '2026 2Q', value: 1234.5 },
  { label: '2026 3Q', value: null },
  { label: '2026 4Q', value: -12.3 },
];

describe('MetricBarChart', () => {
  it('차트는 이름과 설명을 가진 이미지로 노출되고 값 텍스트가 입력과 같다', () => {
    const { container } = render(
      <I18nProvider locale="ko">
        <MetricBarChart
          title="매출액 추이"
          description="막대 차트 설명"
          unit="KRW_EOK"
          items={items}
        />
      </I18nProvider>,
    );
    const img = screen.getByRole('img', { name: '매출액 추이 막대 차트 설명' });
    expect(img).toBeInTheDocument();
    for (const item of items) {
      const text = formatMetric({ value: item.value, unit: 'KRW_EOK' });
      if (text !== null) expect(container.textContent).toContain(text);
    }
  });

  it('값이 없는 항목은 막대를 그리지 않는다(rect 수 = 값 있는 항목 수)', () => {
    const { container } = render(
      <I18nProvider locale="ko">
        <MetricBarChart title="t" description="d" unit="KRW_EOK" items={items} />
      </I18nProvider>,
    );
    expect(container.querySelectorAll('rect')).toHaveLength(2);
  });
});

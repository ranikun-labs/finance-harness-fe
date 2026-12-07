import type { MetricValue } from '@/features/analysis/types';

const NUMBER_FORMAT = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 1 });

/**
 * 값이 없으면 `null`을 돌려준다. 호출부는 `null`을 "값 없음"으로 표시하며 0으로 바꾸지 않는다.
 * 음수는 부호를 그대로 둔다(영업손실·감소율).
 */
export function formatMetric(metric: MetricValue): string | null {
  if (metric.value === null || !Number.isFinite(metric.value)) return null;
  const body = NUMBER_FORMAT.format(metric.value);
  return metric.unit === 'PERCENT' ? `${body}%` : body;
}

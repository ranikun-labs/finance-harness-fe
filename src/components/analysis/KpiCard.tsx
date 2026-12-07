import { Card } from '@/components/ui/card';
import { formatMetric } from '@/features/analysis/format';
import type { MetricValue } from '@/features/analysis/types';

interface KpiCardProps {
  label: string;
  metric: MetricValue;
  /** 기준 기간 등 짧은 보조 문구. 값의 출처 블록은 별도로 둔다. */
  caption: string;
  noValueLabel: string;
}

export function KpiCard({ label, metric, caption, noValueLabel }: KpiCardProps) {
  const text = formatMetric(metric);
  return (
    <Card className="p-4">
      <p className="type-meta text-text-secondary m-0">{label}</p>
      <p className="type-key-value text-foreground m-0 mt-1 tabular-nums">
        {text ?? <span className="text-text-tertiary">{noValueLabel}</span>}
      </p>
      <p className="type-meta text-text-tertiary m-0 mt-1">{caption}</p>
    </Card>
  );
}

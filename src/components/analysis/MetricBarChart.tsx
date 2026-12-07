import { useId } from 'react';

export interface MetricBarItem {
  label: string;
  /** 표시 단위로 이미 바꾼 값. `null`은 결측이며 막대를 그리지 않는다. */
  value: number | null;
}

interface MetricBarChartProps {
  title: string;
  /** 스크린리더용 요약. 값 목록은 표(FinancialComparisonTable)가 같은 순서로 담당한다. */
  description: string;
  items: MetricBarItem[];
  formatValue: (value: number) => string;
  unavailableLabel: string;
}

const WIDTH = 320;
const HEIGHT = 180;
const PAD_TOP = 24;
const PAD_BOTTOM = 28;

/**
 * 외부 차트 라이브러리 없이 SVG로 그린 막대 차트.
 * 막대 색은 `--primary` 토큰만 쓰고, 값은 막대 위 텍스트로 함께 보여 색에만 의존하지 않는다.
 * 결측 항목은 막대 없이 "미확인"으로 둔다(0으로 그리지 않는다).
 */
export function MetricBarChart({
  title,
  description,
  items,
  formatValue,
  unavailableLabel,
}: MetricBarChartProps) {
  const titleId = useId();
  const descId = useId();
  const values = items.map((item) => item.value).filter((v): v is number => v !== null);
  const max = Math.max(0, ...values);
  const min = Math.min(0, ...values);
  const span = max - min || 1;
  const plotHeight = HEIGHT - PAD_TOP - PAD_BOTTOM;
  const slot = WIDTH / Math.max(items.length, 1);
  const barWidth = Math.min(44, slot * 0.56);
  const zeroY = PAD_TOP + (max / span) * plotHeight;

  return (
    <figure className="m-0">
      <figcaption className="type-content-title mb-2">{title}</figcaption>
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        role="img"
        aria-labelledby={`${titleId} ${descId}`}
        className="h-auto w-full"
      >
        <title id={titleId}>{title}</title>
        <desc id={descId}>{description}</desc>
        <line x1={0} x2={WIDTH} y1={zeroY} y2={zeroY} stroke="var(--border)" strokeWidth={1} />
        {items.map((item, index) => {
          const center = slot * index + slot / 2;
          if (item.value === null) {
            return (
              <text
                key={item.label}
                x={center}
                y={zeroY - 6}
                textAnchor="middle"
                fontSize={11}
                fill="var(--text-tertiary)"
              >
                {unavailableLabel}
              </text>
            );
          }
          const y1 = PAD_TOP + ((max - Math.max(item.value, 0)) / span) * plotHeight;
          const y2 = PAD_TOP + ((max - Math.min(item.value, 0)) / span) * plotHeight;
          const barTop = Math.min(y1, y2);
          const barHeight = Math.max(Math.abs(y2 - y1), 1);
          const labelY = item.value >= 0 ? barTop - 6 : barTop + barHeight + 12;
          return (
            <g key={item.label}>
              <rect
                x={center - barWidth / 2}
                y={barTop}
                width={barWidth}
                height={barHeight}
                rx={3}
                fill="var(--primary)"
              />
              <text
                x={center}
                y={labelY}
                textAnchor="middle"
                fontSize={11}
                fontWeight={600}
                fill="var(--text-body)"
              >
                {formatValue(item.value)}
              </text>
              <text
                x={center}
                y={HEIGHT - 8}
                textAnchor="middle"
                fontSize={11}
                fill="var(--text-secondary)"
              >
                {item.label}
              </text>
            </g>
          );
        })}
      </svg>
    </figure>
  );
}

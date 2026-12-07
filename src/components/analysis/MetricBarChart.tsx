import { useId } from 'react';

export interface MetricBarItem {
  /** 기간 라벨. 결측 항목에도 항상 그린다. */
  label: string;
  /** 표시 단위로 이미 바꾼 값. `null`은 결측이며 막대와 0 라벨을 그리지 않는다. */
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
/** 아래쪽 여백: 음수 막대의 값 라벨과 기간 라벨이 겹치지 않도록 넉넉히 둔다. */
const PAD_BOTTOM = 40;

/**
 * 외부 차트 라이브러리 없이 SVG로 그린 막대 차트.
 * 막대 색은 `--primary` 토큰만 쓰고, 값은 막대 위 텍스트로 함께 보여 색에만 의존하지 않는다.
 * 결측 항목은 막대와 0 라벨 없이 "미확인"으로 두고, 기간 라벨은 항상 그린다.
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
  const yOf = (value: number) => PAD_TOP + ((max - value) / span) * plotHeight;
  const zeroY = yOf(0);
  const slot = WIDTH / Math.max(items.length, 1);
  const barWidth = Math.min(44, slot * 0.56);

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
          const axisLabel = (
            <text
              x={center}
              y={HEIGHT - 6}
              textAnchor="middle"
              fontSize={11}
              fill="var(--text-secondary)"
            >
              {item.label}
            </text>
          );
          if (item.value === null) {
            return (
              <g key={item.label}>
                <text
                  x={center}
                  y={zeroY - 6}
                  textAnchor="middle"
                  fontSize={11}
                  fill="var(--text-tertiary)"
                >
                  {unavailableLabel}
                </text>
                {axisLabel}
              </g>
            );
          }
          const top = Math.min(yOf(item.value), zeroY);
          const bottom = Math.max(yOf(item.value), zeroY);
          const barHeight = Math.max(bottom - top, 1);
          // 양수는 막대 위, 음수는 막대 아래(축 라벨 위)에 값을 둔다.
          const valueY = item.value >= 0 ? top - 6 : bottom + 14;
          return (
            <g key={item.label}>
              <rect
                x={center - barWidth / 2}
                y={top}
                width={barWidth}
                height={barHeight}
                rx={3}
                fill="var(--primary)"
              />
              <text
                x={center}
                y={valueY}
                textAnchor="middle"
                fontSize={11}
                fontWeight={600}
                fill="var(--text-body)"
              >
                {formatValue(item.value)}
              </text>
              {axisLabel}
            </g>
          );
        })}
      </svg>
    </figure>
  );
}

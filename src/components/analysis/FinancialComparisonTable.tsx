import { Badge } from '@/components/ui/badge';
import type { PeriodRow } from '@/features/analysis/types';
import { formatMetric } from '@/features/analysis/format';
import { useTranslation } from '@/i18n/I18nContext';
import type { MetricValue } from '@/features/analysis/types';

interface FinancialComparisonTableProps {
  companyName: string;
  periods: PeriodRow[];
}

function MetricCell({ metric }: { metric: MetricValue }) {
  const { t } = useTranslation();
  const text = formatMetric(metric);
  if (text === null) {
    // 값이 없을 때 0이나 "-"만 두면 읽는 사람이 "0"으로 오해할 수 있어 문구를 함께 둔다.
    return (
      <span className="text-text-tertiary">
        <span aria-hidden="true">—</span>
        <span className="sr-only">{t('analysis.noValue')}</span>
      </span>
    );
  }
  return <>{text}</>;
}

/**
 * 분기 실적 비교표. 값은 입력 그대로 표시하고 계산·변환하지 않는다.
 * 좁은 폭에서는 이 컴포넌트 안에서만 가로 스크롤한다(페이지 전체 가로 스크롤 금지).
 */
export function FinancialComparisonTable({ companyName, periods }: FinancialComparisonTableProps) {
  const { t } = useTranslation();
  return (
    <div className="relative -mx-1 overflow-x-auto">
      <table className="type-supporting w-full min-w-[640px] border-collapse text-right">
        <caption className="sr-only">
          {t('analysis.tableCaption', { company: companyName })}
        </caption>
        <thead>
          <tr className="text-text-secondary border-border border-b">
            <th scope="col" className="px-2 py-2 text-left font-semibold">
              {t('analysis.colPeriod')}
            </th>
            <th scope="col" className="px-2 py-2 font-semibold">
              {t('analysis.colRevenue')}
            </th>
            <th scope="col" className="px-2 py-2 font-semibold">
              {t('analysis.colOperatingIncome')}
            </th>
            <th scope="col" className="px-2 py-2 font-semibold">
              {t('analysis.colOperatingMargin')}
            </th>
            <th scope="col" className="px-2 py-2 font-semibold">
              {t('analysis.colQoq')}
            </th>
            <th scope="col" className="px-2 py-2 font-semibold">
              {t('analysis.colYoy')}
            </th>
          </tr>
        </thead>
        <tbody>
          {periods.map((row) => (
            <tr key={row.period} className="text-text-body border-border border-b last:border-0">
              <th scope="row" className="px-2 py-3 text-left font-semibold">
                <span className="block">{row.period}</span>
                <span className="mt-1 flex flex-wrap gap-1">
                  <Badge tone="neutral">{t(`analysis.basis.${row.basis}`)}</Badge>
                  <Badge tone={row.status === 'confirmed' ? 'success' : 'warning'}>
                    {t(`analysis.reportStatus.${row.status}`)}
                  </Badge>
                </span>
              </th>
              <td className="px-2 py-3 tabular-nums">
                <MetricCell metric={row.revenue} />
              </td>
              <td className="px-2 py-3 tabular-nums">
                <MetricCell metric={row.operatingIncome} />
              </td>
              <td className="px-2 py-3 tabular-nums">
                <MetricCell metric={row.operatingMargin} />
              </td>
              <td className="px-2 py-3 tabular-nums">
                <MetricCell metric={row.revenueQoq} />
              </td>
              <td className="px-2 py-3 tabular-nums">
                <MetricCell metric={row.revenueYoy} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

import { Badge } from '@/components/ui/badge';
import { formatKrwEok } from '@/features/analysis/format';
import type { DartPeriodFigures } from '@/features/analysis/types';
import { useTranslation } from '@/i18n/I18nContext';

interface FinancialComparisonTableProps {
  companyName: string;
  /** 현재·직전 분기·전년 동기 기간 순서. 없는 기간은 호출부가 빼서 넘긴다. */
  periods: DartPeriodFigures[];
}

/** 결측·실패(status가 OK가 아님 포함)는 0이 아니라 "미확인"으로 둔다. */
function FigureCell({ figures, value }: { figures: DartPeriodFigures; value: number | undefined }) {
  const { t } = useTranslation();
  const text = figures.status === 'OK' ? formatKrwEok(value) : null;
  if (text === null) {
    return <span className="text-text-tertiary">{t('analysis.noValue')}</span>;
  }
  return <>{text}</>;
}

function periodLabel(figures: DartPeriodFigures): string {
  return figures.reportedPeriodLabel ?? `${figures.bsnsYear} ${figures.period}`;
}

/**
 * 실적 비교표. 값은 스키마 입력(원 단위)을 억 원으로만 바꿔 보여주고 계산하지 않는다.
 * 순이익 행은 스키마에 없으므로 만들지 않는다. 좁은 폭에서는 이 표 안에서만 가로 스크롤한다.
 */
export function FinancialComparisonTable({ companyName, periods }: FinancialComparisonTableProps) {
  const { t } = useTranslation();
  return (
    <div className="relative -mx-1 overflow-x-auto">
      <table className="type-supporting w-full min-w-[480px] border-collapse text-right">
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
          </tr>
        </thead>
        <tbody>
          {periods.map((figures) => (
            <tr
              key={`${figures.bsnsYear}-${figures.period}`}
              className="text-text-body border-border border-b last:border-0"
            >
              <th scope="row" className="px-2 py-3 text-left font-semibold">
                <span className="block">{periodLabel(figures)}</span>
                <span className="mt-1 flex flex-wrap gap-1">
                  <Badge tone="neutral">
                    {t(
                      figures.basis === 'CONSOLIDATED'
                        ? 'analysis.basis.consolidated'
                        : 'analysis.basis.separate',
                    )}
                  </Badge>
                </span>
              </th>
              <td className="px-2 py-3 tabular-nums">
                <FigureCell figures={figures} value={figures.revenueKrw} />
              </td>
              <td className="px-2 py-3 tabular-nums">
                <FigureCell figures={figures} value={figures.operatingProfitKrw} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

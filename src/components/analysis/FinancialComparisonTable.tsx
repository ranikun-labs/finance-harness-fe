import { Badge } from '@/components/ui/badge';
import { figureKrw, formatEok, krwToEok, periodParts } from '@/features/analysis/format';
import type { DartPeriodFigures } from '@/features/analysis/types';
import { useTranslation } from '@/i18n/I18nContext';

interface FinancialComparisonTableProps {
  companyName: string;
  /** 비교할 기간 목록(전년 동기 → 직전 분기 → 현재 순). 조회되지 않은 기간은 호출부가 뺀다. */
  periods: DartPeriodFigures[];
}

/** 결측·비-OK 기간은 0이 아니라 "미확인"으로 둔다. 원 단위 → 억 원 변환만 한다. */
function useFigureText() {
  const { t } = useTranslation();
  return (figures: DartPeriodFigures, field: 'revenueKrw' | 'operatingProfitKrw'): string => {
    const eok = krwToEok(figureKrw(figures, field));
    return eok === null ? t('analysis.noValue') : formatEok(eok);
  };
}

function usePeriodText() {
  const { t } = useTranslation();
  return (figures: DartPeriodFigures) => t('analysis.periodLabel', periodParts(figures));
}

/**
 * 실적 비교. 넓은 화면은 표, 좁은 화면(sm 미만)은 기간별 카드로 보여 숫자 열이 첫 화면 밖으로 밀리지 않게 한다.
 * 두 형태는 같은 데이터를 쓰며, 스크린리더에는 현재 보이는 형태만 노출된다(`hidden`은 접근성 트리에서 제외).
 * 순이익 행은 스키마에 없으므로 만들지 않는다.
 */
export function FinancialComparisonTable({ companyName, periods }: FinancialComparisonTableProps) {
  const { t } = useTranslation();
  const figureText = useFigureText();
  const periodText = usePeriodText();
  const revenueHeader = `${t('analysis.colRevenue')} (${t('analysis.unitEok')})`;
  const profitHeader = `${t('analysis.colOperatingIncome')} (${t('analysis.unitEok')})`;

  return (
    <>
      <ul className="m-0 flex list-none flex-col gap-3 p-0 sm:hidden">
        {periods.map((figures) => (
          <li
            key={`${figures.bsnsYear}-${figures.period}`}
            className="bg-inset rounded-inset flex flex-col gap-2 p-3"
          >
            <p className="type-supporting text-text-body m-0 font-semibold">
              {periodText(figures)}{' '}
              <Badge tone="neutral">
                {t(
                  figures.basis === 'CONSOLIDATED'
                    ? 'analysis.basis.consolidated'
                    : 'analysis.basis.separate',
                )}
              </Badge>
            </p>
            <dl className="type-supporting m-0 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 tabular-nums">
              <dt className="text-text-secondary">{revenueHeader}</dt>
              <dd className="m-0 text-right">{figureText(figures, 'revenueKrw')}</dd>
              <dt className="text-text-secondary">{profitHeader}</dt>
              <dd className="m-0 text-right">{figureText(figures, 'operatingProfitKrw')}</dd>
            </dl>
          </li>
        ))}
      </ul>

      <div className="relative -mx-1 hidden overflow-x-auto sm:block">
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
                {revenueHeader}
              </th>
              <th scope="col" className="px-2 py-2 font-semibold">
                {profitHeader}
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
                  <span className="block">{periodText(figures)}</span>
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
                <td className="px-2 py-3 tabular-nums">{figureText(figures, 'revenueKrw')}</td>
                <td className="px-2 py-3 tabular-nums">
                  {figureText(figures, 'operatingProfitKrw')}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

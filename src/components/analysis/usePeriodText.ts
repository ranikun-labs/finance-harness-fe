import { periodLabelParts } from '@/features/analysis/format';
import type { DartPeriodFigures } from '@/features/analysis/types';
import { useTranslation } from '@/i18n/I18nContext';

/**
 * 기간 라벨 단일 원본. `valueScope`·`fiscalQuarter`로만 만든다.
 * 예: QUARTER_3M + Q2 → "2026 Q2 (3개월)", ANNUAL_12M → "2026 연간".
 */
export function usePeriodText(): (figures: DartPeriodFigures) => string {
  const { t } = useTranslation();
  return (figures) => {
    const parts = periodLabelParts(figures);
    if (parts.kind === 'annual') return t('analysis.periodAnnual', { year: parts.year });
    if (parts.kind === 'unknown') return t('analysis.periodUnknown', { year: parts.year });
    return t('analysis.periodLabel', parts);
  };
}

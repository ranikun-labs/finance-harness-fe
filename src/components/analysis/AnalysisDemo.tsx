import { useState } from 'react';

import { ClaimList } from '@/components/analysis/ClaimList';
import {
  DisclosureTimeline,
  type DisclosureTimelineItem,
} from '@/components/analysis/DisclosureTimeline';
import { FinancialComparisonTable } from '@/components/analysis/FinancialComparisonTable';
import { KpiCard } from '@/components/analysis/KpiCard';
import { MetricBarChart } from '@/components/analysis/MetricBarChart';
import { RetrievalProgress } from '@/components/analysis/RetrievalProgress';
import { SourceBlock } from '@/components/analysis/SourceBlock';
import { Card } from '@/components/ui/card';
import { formatKrwEok, formatPct } from '@/features/analysis/format';
import type {
  AnalysisClaim,
  DartEarningsAnalysis,
  DartPeriodFigures,
  RetrievalStep,
} from '@/features/analysis/types';
import { useTranslation } from '@/i18n/I18nContext';

interface AnalysisDemoProps {
  companyName: string;
  result: DartEarningsAnalysis;
  steps: RetrievalStep[];
  claims: AnalysisClaim[];
}

/** 스키마의 기간 순서: 전년 동기 → 직전 분기 → 현재. 없는 기간은 뺀다. */
function orderedPeriods(result: DartEarningsAnalysis): DartPeriodFigures[] {
  return [result.priorYear, result.previousQuarter, result.current].filter(
    (p): p is DartPeriodFigures => p !== undefined,
  );
}

function shortLabel(figures: DartPeriodFigures): string {
  return `${figures.bsnsYear} ${figures.period}`;
}

/**
 * 분석 결과 화면 조합 예시(데모). 라우트에는 연결하지 않는다.
 * 계산은 여기서 하지 않으며, 값은 스키마의 `*Pct`·원 단위 값을 표시 단위로만 바꾼다.
 */
export function AnalysisDemo({
  companyName,
  result,
  steps: initialSteps,
  claims,
}: AnalysisDemoProps) {
  const { t } = useTranslation();
  const [steps, setSteps] = useState(initialSteps);
  const periods = orderedPeriods(result);
  const resultOk = result.status === 'OK';
  const current = result.current;
  const confirmed = (text: string | null) => (resultOk ? text : null);

  const timeline: DisclosureTimelineItem[] = periods
    .filter((p) => p.rceptNo)
    .map((p) => ({
      receiptNumber: p.rceptNo ?? '',
      receiptDate: p.rceptDate,
      title: p.reportedPeriodLabel ?? shortLabel(p),
      sourceUrl: p.originalUrl,
    }));

  const revenueItems = periods.map((p) => ({
    label: shortLabel(p),
    value: p.status === 'OK' && p.revenueKrw !== undefined ? p.revenueKrw / 100_000_000 : null,
  }));
  const profitItems = periods.map((p) => ({
    label: shortLabel(p),
    value:
      p.status === 'OK' && p.operatingProfitKrw !== undefined
        ? p.operatingProfitKrw / 100_000_000
        : null,
  }));
  const formatEok = (v: number) => formatKrwEok(v * 100_000_000) ?? '';
  const unavailable = t('analysis.noValue');

  return (
    <div className="flex flex-col gap-6">
      <p className="type-meta text-text-tertiary m-0">{t('analysis.demoNotice')}</p>

      {resultOk ? null : (
        <p className="type-supporting text-warning bg-warning-bg rounded-inset m-0 p-3">
          {t(`analysis.resultStatus.${result.status}`)}
        </p>
      )}

      <section className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <KpiCard
          label={`${t('analysis.colOperatingMargin')} · ${shortLabel(current)}`}
          value={confirmed(formatPct(result.operatingMarginPct))}
          caption={t(
            current.basis === 'CONSOLIDATED'
              ? 'analysis.basis.consolidated'
              : 'analysis.basis.separate',
          )}
          unavailableLabel={unavailable}
        />
        <KpiCard
          label={`${t('analysis.colQoq')} · ${t('analysis.metricRevenue')}`}
          value={confirmed(formatPct(result.revenueQoqPct))}
          caption={shortLabel(current)}
          unavailableLabel={unavailable}
        />
        <KpiCard
          label={`${t('analysis.colYoy')} · ${t('analysis.metricRevenue')}`}
          value={confirmed(formatPct(result.revenueYoyPct))}
          caption={shortLabel(current)}
          unavailableLabel={unavailable}
        />
      </section>

      <Card className="p-5">
        <h2 className="type-section-title m-0 mb-4">{t('analysis.tableTitle')}</h2>
        <FinancialComparisonTable companyName={companyName} periods={periods} />
      </Card>

      <Card className="grid grid-cols-1 gap-6 p-5 md:grid-cols-2">
        <MetricBarChart
          title={t('analysis.chartTitle', { metric: t('analysis.metricRevenue') })}
          description={t('analysis.chartAria', { metric: t('analysis.metricRevenue') })}
          items={revenueItems}
          formatValue={formatEok}
          unavailableLabel={unavailable}
        />
        <MetricBarChart
          title={t('analysis.chartTitle', { metric: t('analysis.metricOperatingIncome') })}
          description={t('analysis.chartAria', { metric: t('analysis.metricOperatingIncome') })}
          items={profitItems}
          formatValue={formatEok}
          unavailableLabel={unavailable}
        />
      </Card>

      <Card className="p-5">
        <h2 className="type-section-title m-0 mb-4">{t('analysis.sourceTitle')}</h2>
        <SourceBlock
          receiptNumber={current.rceptNo}
          receiptDate={current.rceptDate}
          sourceUrl={current.originalUrl}
          retrievedAt={result.retrievedAtKst}
        />
      </Card>

      <Card className="p-5">
        <ClaimList claims={claims} />
      </Card>

      <Card className="p-5">
        <h2 className="type-section-title m-0 mb-4">{t('analysis.timelineTitle')}</h2>
        <DisclosureTimeline items={timeline} />
      </Card>

      <Card className="p-5">
        <RetrievalProgress
          steps={steps}
          onRetry={(step) =>
            setSteps((current) =>
              current.map((s) => (s.stage === step.stage ? { ...s, status: 'running' } : s)),
            )
          }
        />
      </Card>
    </div>
  );
}

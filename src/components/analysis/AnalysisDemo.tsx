import { useState } from 'react';

import { Card } from '@/components/ui/card';
import { useTranslation } from '@/i18n/I18nContext';
import { ClaimList } from '@/components/analysis/ClaimList';
import { DisclosureTimeline } from '@/components/analysis/DisclosureTimeline';
import { FinancialComparisonTable } from '@/components/analysis/FinancialComparisonTable';
import { KpiCard } from '@/components/analysis/KpiCard';
import { MetricBarChart } from '@/components/analysis/MetricBarChart';
import { RetrievalProgress } from '@/components/analysis/RetrievalProgress';
import { SourceBlock } from '@/components/analysis/SourceBlock';
import type { AnalysisResult, RetrievalStep } from '@/features/analysis/types';

interface AnalysisDemoProps {
  result: AnalysisResult;
  steps: RetrievalStep[];
}

/**
 * 분석 결과 화면 조합 예시(데모). 라우트에는 연결하지 않는다.
 * 각 블록은 props로만 값을 받으며, 계산은 여기서 하지 않는다.
 */
export function AnalysisDemo({ result, steps: initialSteps }: AnalysisDemoProps) {
  const { t } = useTranslation();
  const [steps, setSteps] = useState(initialSteps);
  const latest = result.periods[result.periods.length - 1];
  const revenueItems = result.periods.map((p) => ({
    label: p.period,
    value: p.revenue.value,
  }));
  const incomeItems = result.periods.map((p) => ({
    label: p.period,
    value: p.operatingIncome.value,
  }));

  return (
    <div className="flex flex-col gap-6">
      <p className="type-meta text-text-tertiary m-0">{t('analysis.demoNotice')}</p>

      <section className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <KpiCard
          label={`${t('analysis.metricRevenue')} · ${latest.period}`}
          metric={latest.revenue}
          caption={t(`analysis.reportStatus.${latest.status}`)}
          noValueLabel={t('analysis.noValue')}
        />
        <KpiCard
          label={`${t('analysis.colOperatingMargin')} · ${latest.period}`}
          metric={latest.operatingMargin}
          caption={t(`analysis.reportStatus.${latest.status}`)}
          noValueLabel={t('analysis.noValue')}
        />
        <KpiCard
          label={`${t('analysis.colYoy')} · ${latest.period}`}
          metric={latest.revenueYoy}
          caption={t('analysis.colYoy')}
          noValueLabel={t('analysis.noValue')}
        />
      </section>

      <Card className="p-5">
        <h2 className="type-section-title m-0 mb-4">{t('analysis.tableTitle')}</h2>
        <FinancialComparisonTable companyName={result.companyName} periods={result.periods} />
      </Card>

      <Card className="grid grid-cols-1 gap-6 p-5 md:grid-cols-2">
        <MetricBarChart
          title={t('analysis.chartTitle', { metric: t('analysis.metricRevenue') })}
          description={t('analysis.chartAria', { metric: t('analysis.metricRevenue') })}
          unit="KRW_EOK"
          items={revenueItems}
        />
        <MetricBarChart
          title={t('analysis.chartTitle', { metric: t('analysis.metricOperatingIncome') })}
          description={t('analysis.chartAria', { metric: t('analysis.metricOperatingIncome') })}
          unit="KRW_EOK"
          items={incomeItems}
        />
      </Card>

      <Card className="p-5">
        <h2 className="type-section-title m-0 mb-4">{t('analysis.sourceTitle')}</h2>
        <SourceBlock source={latest.source} />
      </Card>

      <Card className="p-5">
        <ClaimList claims={result.claims} />
      </Card>

      <Card className="p-5">
        <h2 className="type-section-title m-0 mb-4">{t('analysis.timelineTitle')}</h2>
        <DisclosureTimeline items={result.disclosures} />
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

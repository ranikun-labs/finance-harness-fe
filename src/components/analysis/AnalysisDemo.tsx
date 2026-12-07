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
import { usePeriodText } from '@/components/analysis/usePeriodText';
import { figureKrw, formatEok, formatPct, krwToEok } from '@/features/analysis/format';
import type {
  AnalysisClaim,
  DartEarningsAnalysis,
  DartPeriodFigures,
  RetrievalStep,
} from '@/features/analysis/types';

/** 데모는 현재 기간이 있는 예시만 다룬다. 실데이터 화면은 `DartEarningsResult`를 쓴다. */
export type DemoAnalysis = DartEarningsAnalysis & { current: DartPeriodFigures };
import { useTranslation } from '@/i18n/I18nContext';

interface AnalysisDemoProps {
  companyName: string;
  result: DemoAnalysis;
  steps: RetrievalStep[];
  claims: AnalysisClaim[];
}

/** 스키마의 기간 순서: 전년 동기 → 직전 분기 → 현재. `null`(조회되지 않음)인 기간은 뺀다. */
function orderedPeriods(result: DartEarningsAnalysis): DartPeriodFigures[] {
  return [result.priorYear, result.previousQuarter, result.current].filter(
    (p): p is DartPeriodFigures => p != null,
  );
}

/**
 * 분석 결과 화면 조합 예시(데모). 라우트에는 연결하지 않는다.
 * 계산은 하지 않는다. 원 단위 → 억 원 표시 변환과 결측 처리(`null` → 미확인)만 한다.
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
  const current = result.current;
  const basis = result.request.basis ?? 'CONSOLIDATED';
  // 퍼센트 계산은 전체 OK일 때만 보인다. PARTIAL은 있는 값만 보이고 퍼센트는 미확인이다.
  const resultOk = result.status === 'OK';
  const unavailable = t('analysis.noValue');
  const periodText = usePeriodText();
  const metricRevenue = `${t('analysis.metricRevenue')} (${t('analysis.unitEok')})`;
  const metricProfit = `${t('analysis.metricOperatingIncome')} (${t('analysis.unitEok')})`;

  // 퍼센트는 기준 기간이 모두 OK일 때만 보인다. 전년 대비 수치는 전년 동기 기간이 OK여야 한다.
  const marginText = resultOk
    ? formatPct(result.metrics?.operatingMarginPct ?? null, current)
    : null;
  const qoqText = resultOk
    ? formatPct(result.metrics?.revenueQoqPct ?? null, current, result.previousQuarter)
    : null;
  const yoyText = resultOk
    ? formatPct(result.metrics?.revenueYoyPct ?? null, current, result.priorYear)
    : null;

  const timeline: DisclosureTimelineItem[] = periods
    .filter((p) => p.rceptNo != null)
    .map((p) => ({
      title: periodText(p),
      reportName: p.reportedPeriodLabel,
      receiptNumber: p.rceptNo ?? '',
      receiptDate: p.rceptDate,
      sourceUrl: p.originalUrl,
    }));

  const chartItems = (field: 'revenueKrw' | 'operatingProfitKrw') =>
    periods.map((p) => ({
      label: periodText(p),
      value: krwToEok(figureKrw(p, field)),
    }));

  return (
    <div className="flex flex-col gap-6">
      <p className="type-meta text-text-tertiary m-0">{t('analysis.demoNotice')}</p>

      {result.status === 'OK' ? null : (
        <p className="type-supporting text-warning bg-warning-bg rounded-inset m-0 p-3">
          {t(`analysis.resultStatus.${result.status}`)}
        </p>
      )}

      <section className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <KpiCard
          label={`${t('analysis.colOperatingMargin')} · ${periodText(current)}`}
          value={marginText}
          caption={t(
            basis === 'CONSOLIDATED' ? 'analysis.basis.consolidated' : 'analysis.basis.separate',
          )}
          unavailableLabel={unavailable}
        />
        <KpiCard
          label={`${t('analysis.colQoq')} · ${t('analysis.metricRevenue')}`}
          value={qoqText}
          caption={periodText(current)}
          unavailableLabel={unavailable}
        />
        <KpiCard
          label={`${t('analysis.colYoy')} · ${t('analysis.metricRevenue')}`}
          value={yoyText}
          caption={periodText(current)}
          unavailableLabel={unavailable}
        />
      </section>

      <Card className="p-5">
        <h2 className="type-section-title m-0 mb-4">{t('analysis.tableTitle')}</h2>
        <FinancialComparisonTable companyName={companyName} periods={periods} basis={basis} />
      </Card>

      <Card className="grid grid-cols-1 gap-6 p-5 md:grid-cols-2">
        <MetricBarChart
          title={t('analysis.chartTitle', { metric: metricRevenue })}
          description={t('analysis.chartAria', { metric: metricRevenue })}
          items={chartItems('revenueKrw')}
          formatValue={formatEok}
          unavailableLabel={unavailable}
        />
        <MetricBarChart
          title={t('analysis.chartTitle', { metric: metricProfit })}
          description={t('analysis.chartAria', { metric: metricProfit })}
          items={chartItems('operatingProfitKrw')}
          formatValue={formatEok}
          unavailableLabel={unavailable}
        />
      </Card>

      <Card className="p-5">
        <h2 className="type-section-title m-0 mb-4">{t('analysis.sourceTitle')}</h2>
        <SourceBlock
          reportName={current.reportedPeriodLabel}
          receiptNumber={current.rceptNo}
          receiptDate={current.rceptDate}
          sourceUrl={current.originalUrl}
          retrievedAt={result.retrievedAtKst ?? ''}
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
            setSteps((list) =>
              list.map((s) => (s.stage === step.stage ? { ...s, status: 'running' } : s)),
            )
          }
        />
      </Card>
    </div>
  );
}

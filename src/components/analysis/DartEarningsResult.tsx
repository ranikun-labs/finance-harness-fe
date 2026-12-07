import {
  DisclosureTimeline,
  type DisclosureTimelineItem,
} from '@/components/analysis/DisclosureTimeline';
import { FinancialComparisonTable } from '@/components/analysis/FinancialComparisonTable';
import { KpiCard } from '@/components/analysis/KpiCard';
import { MetricBarChart } from '@/components/analysis/MetricBarChart';
import { SourceBlock } from '@/components/analysis/SourceBlock';
import { usePeriodText } from '@/components/analysis/usePeriodText';
import { Card } from '@/components/ui/card';
import { figureKrw, formatEok, formatPct, krwToEok } from '@/features/analysis/format';
import type { DartEarningsAnalysis, DartPeriodFigures } from '@/features/analysis/types';
import { useTranslation } from '@/i18n/I18nContext';

interface DartEarningsResultProps {
  stockCode: string;
  result: DartEarningsAnalysis;
}

/** 기간 순서: 전년 동기 → 직전 분기 → 현재. 조회되지 않은 기간(`null`)은 뺀다. */
function orderedPeriods(result: DartEarningsAnalysis): DartPeriodFigures[] {
  return [result.priorYear, result.previousQuarter, result.current].filter(
    (p): p is DartPeriodFigures => p != null,
  );
}

/**
 * 실적 조회 결과 화면(실데이터). 수치는 계약 응답의 `null`을 "미확인"으로 두고 0으로 바꾸지 않는다.
 * 계산은 하지 않는다. 표시 단위 변환(원 → 억 원)과 결측 처리만 한다.
 * 수치가 없는 상태(키 미설정·종목 없음·한도 초과 등)는 표·차트 없이 안내 문구만 보여준다.
 */
export function DartEarningsResult({ stockCode, result }: DartEarningsResultProps) {
  const { t } = useTranslation();
  const periodText = usePeriodText();
  const unavailable = t('analysis.noValue');
  const companyName = t('analysis.query.companyLabel', { code: stockCode });
  const metricRevenue = `${t('analysis.metricRevenue')} (${t('analysis.unitEok')})`;
  const metricProfit = `${t('analysis.metricOperatingIncome')} (${t('analysis.unitEok')})`;
  const basis = result.request.basis ?? 'CONSOLIDATED';
  const current = result.current;
  const hasFigures = current !== null && (result.status === 'OK' || result.status === 'PARTIAL');
  const resultOk = result.status === 'OK';
  const periods = orderedPeriods(result);
  const metrics = result.metrics;

  const marginText =
    resultOk && current && metrics ? formatPct(metrics.operatingMarginPct, current) : null;
  const qoqText =
    resultOk && current && metrics
      ? formatPct(metrics.revenueQoqPct, current, result.previousQuarter)
      : null;
  const yoyText =
    resultOk && current && metrics
      ? formatPct(metrics.revenueYoyPct, current, result.priorYear)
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

  // 해석 문장은 최상위 OK이고 수치가 표시되며, GENERATED이고 text가 비어 있지 않을 때만 보인다.
  // NO_DATA 등 수치가 없는 상태의 문장은 근거가 없으므로 버린다.
  const interpretationText = result.interpretation.text;
  const interpretationBody =
    resultOk &&
    hasFigures &&
    result.interpretation.status === 'GENERATED' &&
    interpretationText !== null &&
    interpretationText.trim() !== ''
      ? interpretationText
      : null;
  // GENERATED인데 문장이 없으면 UNAVAILABLE 안내로 바꾼다. 수치 표가 있을 때만 "위 표" 안내를 쓴다.
  const interpretationStatus = result.interpretation.status;
  const interpretationHint =
    interpretationStatus === 'GENERATED'
      ? t('analysis.interpretation.hidden.UNAVAILABLE')
      : t(`analysis.interpretation.hidden.${interpretationStatus}`);

  return (
    <div className="flex flex-col gap-6">
      <Card className="p-4">
        <p className="type-meta text-text-tertiary m-0" role="note">
          {result.disclaimer}
        </p>
      </Card>

      <h2 className="type-section-title m-0">
        {t('analysis.query.resultTitle', { code: stockCode })}
      </h2>

      <p className="type-supporting text-warning bg-warning-bg rounded-inset m-0 p-3" role="status">
        {t(`analysis.resultStatus.${result.status}`)}
      </p>

      {result.notes.length > 0 ? (
        <ul className="type-meta text-text-tertiary m-0 list-disc pl-5">
          {result.notes.map((note) => (
            <li key={note}>{note}</li>
          ))}
        </ul>
      ) : null}

      {hasFigures && current ? (
        <>
          <section className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <KpiCard
              label={`${t('analysis.colOperatingMargin')} · ${periodText(current)}`}
              value={marginText}
              caption={t(
                basis === 'CONSOLIDATED'
                  ? 'analysis.basis.consolidated'
                  : 'analysis.basis.separate',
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
            <h3 className="type-section-title m-0 mb-4">{t('analysis.tableTitle')}</h3>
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
            <h3 className="type-section-title m-0 mb-4">{t('analysis.sourceTitle')}</h3>
            <SourceBlock
              reportName={current.reportedPeriodLabel}
              receiptNumber={current.rceptNo}
              receiptDate={current.rceptDate}
              sourceUrl={current.originalUrl}
              retrievedAt={result.retrievedAtKst}
            />
          </Card>

          <Card className="p-5">
            <h3 className="type-section-title m-0 mb-4">{t('analysis.timelineTitle')}</h3>
            <DisclosureTimeline items={timeline} />
          </Card>
        </>
      ) : null}

      {interpretationBody !== null ? (
        <Card className="p-5">
          <h3 className="type-section-title m-0 mb-2">{t('analysis.interpretation.title')}</h3>
          <p className="type-body m-0">{interpretationBody}</p>
        </Card>
      ) : hasFigures ? (
        <p className="type-meta text-text-tertiary m-0">{interpretationHint}</p>
      ) : null}
    </div>
  );
}

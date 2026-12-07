import { formatLocalizedDate, formatJournalInstant, DEFAULT_DISPLAY_TIME_ZONE } from '@/lib/date';
import { useTranslation } from '@/i18n/I18nContext';
import type { SourceRef } from '@/features/analysis/types';

/**
 * 출처 블록: 접수번호·접수일·원문 링크·조회 시각. 숫자가 어느 공시에서 왔는지 항상 보이게 한다.
 * 원문 링크는 새 창으로 열며 `rel="noopener noreferrer"`를 붙인다.
 */
export function SourceBlock({ source, title }: { source: SourceRef; title?: string }) {
  const { t, locale } = useTranslation();
  return (
    <section
      aria-label={title ?? t('analysis.sourceTitle')}
      className="type-meta text-text-secondary"
    >
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
        <dt className="font-semibold">{t('analysis.receiptNumber')}</dt>
        <dd className="m-0 tabular-nums">{source.receiptNumber}</dd>
        <dt className="font-semibold">{t('analysis.receiptDate')}</dt>
        <dd className="m-0 tabular-nums">
          <time dateTime={source.receiptDate}>
            {formatLocalizedDate(source.receiptDate, locale)}
          </time>
        </dd>
        <dt className="font-semibold">{t('analysis.retrievedAt')}</dt>
        <dd className="m-0 tabular-nums">
          <time dateTime={source.retrievedAt}>
            {formatJournalInstant(source.retrievedAt, DEFAULT_DISPLAY_TIME_ZONE, locale)}
          </time>
        </dd>
      </dl>
      <a
        href={source.sourceUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="text-primary mt-2 inline-flex min-h-[44px] items-center font-semibold underline underline-offset-2"
      >
        {t('analysis.openSource')}
        <span className="sr-only"> ({source.receiptNumber})</span>
      </a>
    </section>
  );
}

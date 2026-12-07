import { DEFAULT_DISPLAY_TIME_ZONE, formatJournalInstant, formatLocalizedDate } from '@/lib/date';
import { useTranslation } from '@/i18n/I18nContext';

export interface SourceBlockProps {
  receiptNumber?: string;
  /** `YYYY-MM-DD` */
  receiptDate?: string;
  sourceUrl?: string;
  /** 조회 시각, ISO-8601 instant. */
  retrievedAt: string;
}

/**
 * 출처 블록: 접수번호·접수일·원문 링크·조회 시각. 값이 없는 항목은 "미확인"으로 둔다.
 * 원문 링크는 새 창으로 열며 `rel="noopener noreferrer"`를 붙인다.
 */
export function SourceBlock({
  receiptNumber,
  receiptDate,
  sourceUrl,
  retrievedAt,
}: SourceBlockProps) {
  const { t, locale } = useTranslation();
  return (
    <section aria-label={t('analysis.sourceTitle')} className="type-meta text-text-secondary">
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
        <dt className="font-semibold">{t('analysis.receiptNumber')}</dt>
        <dd className="m-0 tabular-nums">{receiptNumber ?? t('analysis.noValue')}</dd>
        <dt className="font-semibold">{t('analysis.receiptDate')}</dt>
        <dd className="m-0 tabular-nums">
          {receiptDate ? (
            <time dateTime={receiptDate}>{formatLocalizedDate(receiptDate, locale)}</time>
          ) : (
            t('analysis.noValue')
          )}
        </dd>
        <dt className="font-semibold">{t('analysis.retrievedAt')}</dt>
        <dd className="m-0 tabular-nums">
          <time dateTime={retrievedAt}>
            {formatJournalInstant(retrievedAt, DEFAULT_DISPLAY_TIME_ZONE, locale)}
          </time>
        </dd>
      </dl>
      {sourceUrl ? (
        <a
          href={sourceUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="text-primary mt-2 inline-flex min-h-[44px] items-center font-semibold underline underline-offset-2"
        >
          {t('analysis.openSource')}
          {receiptNumber ? <span className="sr-only"> ({receiptNumber})</span> : null}
        </a>
      ) : null}
    </section>
  );
}

import { useTranslation } from '@/i18n/I18nContext';
import { safeSourceUrl } from '@/features/analysis/format';
import { DEFAULT_DISPLAY_TIME_ZONE, formatJournalInstant, formatLocalizedDate } from '@/lib/date';

export interface SourceBlockProps {
  reportName: string | null;
  receiptNumber: string | null;
  /** `YYYY-MM-DD` */
  receiptDate: string | null;
  sourceUrl: string | null;
  /** 조회 시각, ISO-8601 instant. `null`이면 "미확인"으로 보여준다. */
  retrievedAt: string | null;
}

/**
 * 출처 블록: 보고서명·접수번호·접수일·원문 링크·조회 시각. 값이 없는 항목은 "미확인"으로 둔다.
 * 원문 링크는 허용 목록(dart.fss.or.kr, https)을 통과한 경우에만 보이며 새 창으로 연다.
 */
export function SourceBlock({
  reportName,
  receiptNumber,
  receiptDate,
  sourceUrl,
  retrievedAt,
}: SourceBlockProps) {
  const { t, locale } = useTranslation();
  const href = safeSourceUrl(sourceUrl);
  return (
    <section aria-label={t('analysis.sourceTitle')} className="type-meta text-text-secondary">
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
        <dt className="font-semibold">{t('analysis.reportName')}</dt>
        <dd className="m-0 break-words">{reportName ?? t('analysis.noValue')}</dd>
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
          {retrievedAt !== null && retrievedAt.trim() !== '' ? (
            <time dateTime={retrievedAt}>
              {formatJournalInstant(retrievedAt, DEFAULT_DISPLAY_TIME_ZONE, locale)}
            </time>
          ) : (
            t('analysis.noValue')
          )}
        </dd>
      </dl>
      {href ? (
        <a
          href={href}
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

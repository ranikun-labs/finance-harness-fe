import { formatLocalizedDate } from '@/lib/date';
import { useTranslation } from '@/i18n/I18nContext';

export interface DisclosureTimelineItem {
  receiptNumber: string;
  /** `YYYY-MM-DD` */
  receiptDate?: string;
  title: string;
  sourceUrl?: string;
}

/** 공시 타임라인. 접수번호가 있는 기간만 나열한다(스키마에 별도 공시 목록은 없다). */
export function DisclosureTimeline({ items }: { items: DisclosureTimelineItem[] }) {
  const { t, locale } = useTranslation();
  return (
    <ol className="border-border m-0 flex list-none flex-col gap-4 border-l p-0 pl-4">
      {items.map((item) => (
        <li key={item.receiptNumber} className="relative">
          <span
            aria-hidden="true"
            className="bg-primary absolute top-1.5 -left-[21px] size-2.5 rounded-full"
          />
          {item.receiptDate ? (
            <time dateTime={item.receiptDate} className="type-meta text-text-tertiary tabular-nums">
              {formatLocalizedDate(item.receiptDate, locale)}
            </time>
          ) : null}
          <p className="type-body text-text-body m-0 mt-0.5 break-words">{item.title}</p>
          <p className="type-meta text-text-secondary m-0 mt-1">
            {t('analysis.receiptNumber')} {item.receiptNumber}
            {item.sourceUrl ? (
              <>
                {' · '}
                <a
                  href={item.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-primary font-semibold underline underline-offset-2"
                >
                  {t('analysis.openSource')}
                  <span className="sr-only"> ({item.receiptNumber})</span>
                </a>
              </>
            ) : null}
          </p>
        </li>
      ))}
    </ol>
  );
}

import { safeSourceUrl } from '@/features/analysis/format';
import { useTranslation } from '@/i18n/I18nContext';
import { formatLocalizedDate } from '@/lib/date';

export interface DisclosureTimelineItem {
  /** 기간 라벨(예: `2026 Q2 (3개월)`). */
  title: string;
  /** 보고서명(출처 메타). */
  reportName: string | null;
  receiptNumber: string;
  /** `YYYY-MM-DD` */
  receiptDate: string | null;
  sourceUrl: string | null;
}

/** 공시 타임라인. 접수번호가 있는 기간만 나열한다(스키마에 별도 공시 목록은 없다). */
export function DisclosureTimeline({ items }: { items: DisclosureTimelineItem[] }) {
  const { t, locale } = useTranslation();
  return (
    <ol className="border-border m-0 flex list-none flex-col gap-4 border-l p-0 pl-4">
      {items.map((item) => {
        const href = safeSourceUrl(item.sourceUrl);
        return (
          <li key={item.receiptNumber} className="relative">
            <span
              aria-hidden="true"
              className="bg-primary absolute top-1.5 -left-[21px] size-2.5 rounded-full"
            />
            {item.receiptDate ? (
              <time
                dateTime={item.receiptDate}
                className="type-meta text-text-tertiary tabular-nums"
              >
                {formatLocalizedDate(item.receiptDate, locale)}
              </time>
            ) : null}
            <p className="type-body text-text-body m-0 mt-0.5 break-words">{item.title}</p>
            <p className="type-meta text-text-secondary m-0 mt-1 break-words">
              {item.reportName ? <>{item.reportName} · </> : null}
              {t('analysis.receiptNumber')} {item.receiptNumber}
              {href ? (
                <>
                  {' · '}
                  <a
                    href={href}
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
        );
      })}
    </ol>
  );
}

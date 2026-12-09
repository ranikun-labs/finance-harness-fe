import { useCallback, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { ArrowRight } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router';

import { JournalSummaryRow } from '@/components/journal/JournalSummaryRow';
import { EmptyState } from '@/components/common/EmptyState';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Notice } from '@/components/ui/notice';
import { SectionHeader } from '@/components/ui/section-header';
import { TextField } from '@/components/ui/text-field';
import { AUTH_ROUTE_PATHS, APP_ROUTE_PATHS } from '@/constants/routes';
import { useAuthPresentation } from '@/features/auth/AuthPresentationContext';
import type { AuthEntryLocationState } from '@/features/auth/authPresentation';
import { useJournalReadPort } from '@/features/journal-read/JournalReadPortContext';
import type {
  JournalListRequest,
  JournalReadPort,
} from '@/features/journal-read/model/journalReadPort';
import { useJournalList } from '@/features/journal-read/model/useJournalList';
import { holdTransient, resolveTransient } from '@/lib/transientNavigation';
import { useTranslation } from '@/i18n/I18nContext';
import { formatLocalizedDateBrief } from '@/lib/date';
import { JOURNAL_ENTRIES, type JournalEntry } from '@/mocks/journalEntries';

interface ReviewStartLocationState {
  prefill?: string;
}

const EXAMPLE_KEYS = ['etf', 'earnings', 'loss'] as const;
/** 로그인 홈의 최근 기록 상한. 서버가 준 순서 그대로 이만큼만 보인다. */
const RECENT_RECORD_LIMIT = 2;

/**
 * 비로그인 예시 기록 한 건. 텍스트 메타 + divider 행으로 표시하며, 링크·버튼이 아니다.
 * 본인 기록이 아니라는 안내(sampleNotice)와 함께 보인다.
 */
function ExampleRecordRow({ entry }: { entry: JournalEntry }) {
  const { t, locale } = useTranslation();
  const title =
    entry.type === 'investment' ? t(`app.journalList.subjects.${entry.subjectKey}`) : entry.title;
  const meta = [
    formatLocalizedDateBrief(entry.recordedAt, locale),
    t(`recordTags.entryType.${entry.type}`),
    ...(entry.type === 'investment' ? [t(`recordTags.action.${entry.action}`)] : []),
  ].join(' · ');

  return (
    <li className="flex min-w-0 flex-col gap-1 py-4 first:pt-0 last:pb-0">
      <span className="type-content-title text-foreground wrap-anywhere break-keep">{title}</span>
      <span className="type-meta text-text-secondary">{meta}</span>
      <span className="type-supporting text-text-secondary wrap-anywhere break-keep">
        {entry.question}
      </span>
      <p className="type-supporting text-text-body line-clamp-2 wrap-anywhere break-keep">
        {entry.memo}
      </p>
    </li>
  );
}

/** 401 전용 인증 필요 상태. 일반 실패·0건과 구분하고 예시로 대체하지 않는다. */
function RecentAuthRequired() {
  const { t } = useTranslation();
  const state: AuthEntryLocationState = {
    fallbackCancelTarget: APP_ROUTE_PATHS.appHome,
    fallbackCancelLabel: 'auth.entry.cancelReviewStart',
  };
  return (
    <div role="status" className="flex flex-col gap-3 p-5">
      <p className="type-content-title text-foreground break-keep">
        {t('app.journalList.signInRequired.title')}
      </p>
      <p className="type-supporting text-text-secondary break-keep">
        {t('app.journalList.signInRequired.description')}
      </p>
      <div>
        <Link
          to={AUTH_ROUTE_PATHS.entry}
          state={state}
          className={buttonVariants({ size: 'sm' }) + ' min-h-11'}
        >
          {t('app.journalList.signInRequired.action')}
        </Link>
      </div>
    </div>
  );
}

interface PersonalRecentRecordsProps {
  onAuthExpired: () => void;
  onFocusQuestion: () => void;
}

/**
 * 로그인 사용자 전용. 부모가 인증 세대(generation)를 key로 걸어 두므로 세대가 바뀌면
 * 이 컴포넌트가 unmount되고, 이전 세대의 조회 결과·늦은 응답은 hook의 abort/requestId로 버려진다.
 */
function PersonalRecentRecords({ onAuthExpired, onFocusQuestion }: PersonalRecentRecordsProps) {
  const { t } = useTranslation();
  const basePort = useJournalReadPort();
  const port = useMemo<JournalReadPort>(
    () => ({
      list: async (request?: JournalListRequest) => {
        const result = await basePort.list(request);
        // 401은 인증 세션 쪽에서 이미 무효화된 뒤 도착한다. 이 신호로 부모가 인증 필요 상태를 기억한다.
        if (!result.ok && result.error.status === 401) onAuthExpired();
        return result;
      },
      detail: (journalId, signal) => basePort.detail(journalId, signal),
    }),
    [basePort, onAuthExpired],
  );
  const { state, retry } = useJournalList({ port, limit: RECENT_RECORD_LIMIT });

  if (state.status === 'loading' || state.status === 'loading-more') {
    return (
      <div role="status" aria-live="polite" className="flex flex-col gap-1 p-5">
        <p className="type-content-title text-foreground break-keep">
          {t('app.journalList.loading.title')}
        </p>
        <p className="type-supporting text-text-secondary break-keep">
          {t('app.journalList.loading.description')}
        </p>
      </div>
    );
  }

  if (state.status === 'error') {
    if (state.error?.status === 401) return <RecentAuthRequired />;
    return (
      <div role="alert" className="flex flex-col gap-3 p-5">
        <p className="type-content-title text-foreground break-keep">
          {t('app.journalList.error.title')}
        </p>
        <p className="type-supporting text-text-secondary break-keep">
          {t('app.journalList.error.description')}
        </p>
        <div>
          <Button type="button" variant="outline" size="sm" onClick={retry}>
            {t('app.journalList.error.retry')}
          </Button>
        </div>
      </div>
    );
  }

  if (state.items.length === 0) {
    return (
      <EmptyState
        title={t('app.home.empty.title')}
        description={t('app.home.empty.description')}
        action={
          <Button type="button" variant="text" onClick={onFocusQuestion}>
            {t('app.home.empty.action')}
          </Button>
        }
      />
    );
  }

  return (
    <ul className="divide-border -mx-3 flex min-w-0 flex-col">
      {state.items.slice(0, RECENT_RECORD_LIMIT).map((item) => (
        <JournalSummaryRow key={item.journalId} entry={item} />
      ))}
    </ul>
  );
}

export function HomePage() {
  const { t } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();
  const { state: authState, generation } = useAuthPresentation();
  const locationState =
    resolveTransient<ReviewStartLocationState>(location.state) ??
    (location.state as ReviewStartLocationState | null);
  const [question, setQuestion] = useState(locationState?.prefill ?? '');
  const [hasValidationError, setHasValidationError] = useState(false);
  const [authExpired, setAuthExpired] = useState(false);
  const questionRef = useRef<HTMLTextAreaElement>(null);
  const guestExamples = [...JOURNAL_ENTRIES]
    .sort((left, right) => right.recordedAt.localeCompare(left.recordedAt))
    .slice(0, RECENT_RECORD_LIMIT);

  const handleAuthExpired = useCallback(() => setAuthExpired(true), []);
  const focusQuestion = useCallback(() => questionRef.current?.focus(), []);

  // 다시 로그인해 인증 세대가 살아나면 만료 상태를 해제한다(렌더 중 상태 조정 패턴).
  if (authState === 'authenticated' && authExpired) setAuthExpired(false);
  // 401로 세션이 무효화되면 상태는 guest가 되지만, 예시 기록으로 대체하지 않고 인증 필요 상태를 유지한다.
  const showAuthExpired = authState === 'guest' && authExpired;

  function startReview(value = question) {
    const trimmedQuestion = value.trim();
    if (trimmedQuestion === '') {
      setHasValidationError(true);
      return;
    }

    setHasValidationError(false);
    const ref = holdTransient(trimmedQuestion);
    navigate(`${APP_ROUTE_PATHS.ask}?ref=${encodeURIComponent(ref)}`, {
      state: { reviewFlow: 'loading' },
    });
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    startReview();
  }

  function handleQuestionKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
      event.preventDefault();
      startReview();
    }
  }

  function handleQuestionChange(value: string) {
    setQuestion(value);
    if (value.trim() !== '') setHasValidationError(false);
  }

  const isPersonal = authState === 'authenticated';

  return (
    <div className="flex min-h-full min-w-0 flex-col gap-8 px-5 pt-6 pb-10 sm:px-6 sm:pt-8">
      <header className="flex min-w-0 flex-col gap-2">
        <h1 className="type-page-title text-foreground wrap-anywhere break-keep">
          {t('app.home.hero.heading')}
        </h1>
        <p className="type-body text-text-secondary break-keep">{t('app.home.hero.description')}</p>
      </header>

      <Card className="min-w-0 p-5 sm:p-6">
        <form className="flex min-w-0 flex-col gap-4" onSubmit={handleSubmit} noValidate>
          <p className="type-supporting text-text-secondary break-keep">
            {t('app.home.question.exampleNotice')}
          </p>
          <TextField
            multiline
            id="review-question"
            name="question"
            rows={4}
            ref={questionRef}
            label={t('app.home.question.label')}
            value={question}
            onChange={(event) => handleQuestionChange(event.target.value)}
            onKeyDown={handleQuestionKeyDown}
            placeholder={t('app.home.question.placeholder')}
            hint={t('app.home.question.helper')}
            error={hasValidationError ? t('app.home.question.required') : undefined}
          />
          <Button type="submit" className="w-full sm:w-auto sm:self-end">
            {t('app.home.question.submit')}
            <ArrowRight aria-hidden="true" />
          </Button>
          {/* Light에서 inset=page 동색이라 page 위에서는 면이 안 보인다. 카드(흰) 안에 둔다. */}
          <Notice>
            <p>{t('app.home.policyNotice')}</p>
          </Notice>
        </form>
      </Card>

      {authState === 'guest' && !showAuthExpired && (
        <section
          className="flex min-w-0 flex-col gap-1"
          aria-label={t('app.home.examples.heading')}
        >
          <SectionHeader title={t('app.home.examples.heading')} />
          {/* 예시 문구는 표시 전용이다. 버튼·링크가 아니므로 클릭해도 아무 일도 일어나지 않는다. */}
          <ul className="divide-border -mx-3 divide-y">
            {EXAMPLE_KEYS.map((key) => (
              <li key={key} className="type-body text-text-secondary px-3 py-3 break-keep">
                {t(`app.home.examples.items.${key}`)}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section
        className="flex min-w-0 flex-col gap-1"
        aria-label={t('app.home.recentRecords.heading')}
      >
        <SectionHeader
          title={t('app.home.recentRecords.heading')}
          action={
            isPersonal ||
            (authState === 'guest' && !showAuthExpired && guestExamples.length > 0) ? (
              <Link
                to={APP_ROUTE_PATHS.journalList}
                className={buttonVariants({ variant: 'text', size: 'sm' })}
              >
                {t('app.home.recentRecords.viewAll')}
              </Link>
            ) : undefined
          }
        />

        {isPersonal ? (
          <Card className="min-w-0 p-0">
            <PersonalRecentRecords
              key={generation ?? 0}
              onAuthExpired={handleAuthExpired}
              onFocusQuestion={focusQuestion}
            />
          </Card>
        ) : null}

        {showAuthExpired ? (
          <Card className="min-w-0 p-0">
            <RecentAuthRequired />
          </Card>
        ) : null}

        {authState === 'unknown' ? (
          <Card className="min-w-0 p-5">
            <p role="status" aria-live="polite" className="type-supporting text-text-secondary">
              {t('app.home.recentRecords.checking')}
            </p>
          </Card>
        ) : null}

        {authState === 'guest' && !showAuthExpired ? (
          guestExamples.length > 0 ? (
            <>
              <p className="type-supporting text-text-secondary pb-3">
                {t('app.home.recentRecords.sampleNotice')}
              </p>
              <Card className="min-w-0 p-5">
                <ul className="divide-border flex min-w-0 flex-col divide-y">
                  {guestExamples.map((entry) => (
                    <ExampleRecordRow key={entry.id} entry={entry} />
                  ))}
                </ul>
              </Card>
            </>
          ) : (
            <Card>
              <EmptyState
                title={t('app.home.empty.title')}
                description={t('app.home.empty.description')}
                action={
                  <Button type="button" variant="text" onClick={focusQuestion}>
                    {t('app.home.empty.action')}
                  </Button>
                }
              />
            </Card>
          )
        ) : null}
      </section>
    </div>
  );
}

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from 'react';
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
 * 비로그인 예시 기록 한 건(표시 전용). 텍스트 메타 + divider 행이며 링크·버튼이 아니다.
 * 본인 기록이 아니라는 안내(sampleNotice)와 함께 보인다. 예시 질문 버튼과는 별개다.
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

/**
 * 최근 기록 빈 상태 장식(RPL-445, design-system pilots/rpl-445/round-2 `decor-home-empty-stack.svg` v2).
 * SVG의 요소·속성·값은 원본(sha256 560d3762…)과 같다. JSX로 옮겨 렌더링하므로 원본 파일과 바이트 단위로 같지는 않다. 색은 SVG를 고치지 않고
 * 래퍼의 CSS 변수 별칭으로만 장식 전용 토큰(--decor-sheet-back/mid/front, 뒤·중간·앞 시트)에 잇는다. 장식과 제목 사이 40px(comfortable)는 EmptyState gap 12px를 뺀 28px를 더한다.
 */
function RecordsEmptyDecor() {
  return (
    <span
      data-ds-decor="finance-home-empty-stack-v2"
      className="mb-7 flex [--color-line-border:var(--decor-sheet-back)] [--color-surface-control:var(--decor-sheet-front)] [--color-surface-inset:var(--decor-sheet-mid)]"
    >
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 96 64"
        width="96"
        height="64"
        aria-hidden="true"
        focusable="false"
      >
        <rect x="16" y="4" width="40" height="54" rx="6" fill="var(--color-line-border)" />
        <rect x="28" y="8" width="40" height="54" rx="6" fill="var(--color-surface-inset)" />
        <rect x="40" y="12" width="40" height="50" rx="6" fill="var(--color-surface-control)" />
      </svg>
    </span>
  );
}

/** 401 전용 인증 필요 상태. 일반 실패·0건과 구분하고 예시 기록으로 대체하지 않는다. */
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
  generation: number | undefined;
  onAuthExpired: (expiredFor: number | undefined) => void;
  onFocusQuestion: () => void;
}

/**
 * 로그인 사용자 전용. 부모가 인증 세대(generation)를 key로 걸어 두므로 세대가 바뀌면
 * 이 컴포넌트가 unmount되고, 이전 세대의 조회 결과·늦은 응답은 hook의 abort/requestId로 버려진다.
 */
function PersonalRecentRecords({
  generation,
  onAuthExpired,
  onFocusQuestion,
}: PersonalRecentRecordsProps) {
  const { t } = useTranslation();
  const basePort = useJournalReadPort();
  const port = useMemo<JournalReadPort>(
    () => ({
      list: async (request?: JournalListRequest) => {
        // 이 래퍼는 생성 시점의 세대에 묶인다. 401은 그 세대의 요청이 받은 결과로만 신고한다.
        const result = await basePort.list(request);
        if (!result.ok && result.error.status === 401) onAuthExpired(generation);
        return result;
      },
      detail: (journalId, signal) => basePort.detail(journalId, signal),
    }),
    [basePort, generation, onAuthExpired],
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
      <div data-ds-state="empty">
        <EmptyState
          icon={<RecordsEmptyDecor />}
          title={t('app.home.empty.title')}
          description={t('app.home.empty.description')}
          action={
            <Button type="button" variant="text" onClick={onFocusQuestion}>
              {t('app.home.empty.action')}
            </Button>
          }
        />
      </div>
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
  const { state: rawAuthState, generation } = useAuthPresentation();
  // unknown은 참조 인증이 꺼진 구성에서만 나온다(켜져 있으면 세션 스냅샷이 guest로 시작한다).
  // 개인 조회가 불가능하므로 guest 표시와 같게 둔다. 개인 기록은 authenticated일 때만 조회한다.
  const authState = rawAuthState === 'unknown' ? 'guest' : rawAuthState;
  const locationState =
    resolveTransient<ReviewStartLocationState>(location.state) ??
    (location.state as ReviewStartLocationState | null);
  const [question, setQuestion] = useState(locationState?.prefill ?? '');
  const [hasValidationError, setHasValidationError] = useState(false);
  const [expiredGeneration, setExpiredGeneration] = useState<number | null>(null);
  // 마지막으로 로그인 상태로 커밋된 인증 세대. guest 커밋으로 지우지 않는다.
  // 실제 구성에서는 401 결과가 돌아오기 전에 guest 커밋이 먼저 일어날 수 있어(세션 무효화가 401 처리 중 동기 발행됨),
  // 커밋 시점 기준으로 지우면 실제 세션 만료가 예시 기록으로 떨어진다.
  const lastAuthenticatedGenerationRef = useRef<number | undefined>(undefined);
  const questionRef = useRef<HTMLTextAreaElement>(null);
  const guestExamples = [...JOURNAL_ENTRIES]
    .sort((left, right) => right.recordedAt.localeCompare(left.recordedAt))
    .slice(0, RECENT_RECORD_LIMIT);

  useEffect(() => {
    if (authState === 'authenticated' && generation !== undefined) {
      lastAuthenticatedGenerationRef.current = generation;
    }
  }, [authState, generation]);

  // 401은 fetch 계층에서 같은 epoch일 때만 status 결과로 돌아온다(불일치는 stale_attempt, status 없음).
  // 따라서 "마지막으로 인증됐던 세대"의 401이면 세션 만료로 본다.
  // 알려진 한계: 주입된 port가 명시 로그아웃 뒤 늦게 돌려준 이전 세대 401도 같은 모양이라 인증 필요 상태가 보일 수 있다.
  const handleAuthExpired = useCallback((expiredFor: number | undefined) => {
    if (expiredFor !== undefined && lastAuthenticatedGenerationRef.current === expiredFor) {
      setExpiredGeneration(expiredFor);
    }
  }, []);
  const focusQuestion = useCallback(() => questionRef.current?.focus(), []);

  // 같은 세대가 계속 인증 상태인 동안에는 만료 표시를 유지하고, 다른 세대로 바뀔 때만 해제한다(렌더 중 상태 조정).
  if (
    expiredGeneration !== null &&
    authState === 'authenticated' &&
    generation !== expiredGeneration
  ) {
    setExpiredGeneration(null);
  }
  // 401로 세션이 무효화되면 상태는 guest가 되지만, 예시 기록으로 대체하지 않고 인증 필요 상태를 유지한다.
  const showAuthExpired = authState === 'guest' && expiredGeneration !== null;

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

      <section className="flex min-w-0 flex-col gap-1" aria-label={t('app.home.examples.heading')}>
        <SectionHeader title={t('app.home.examples.heading')} />
        <ul className="divide-border -mx-3 divide-y">
          {EXAMPLE_KEYS.map((key) => (
            <li key={key}>
              <button
                type="button"
                onClick={() => startReview(t(`app.home.examples.items.${key}`))}
                className="type-body text-foreground hover:bg-control rounded-inset min-h-14 w-full px-3 py-3 text-left break-keep transition-colors"
              >
                {t(`app.home.examples.items.${key}`)}
              </button>
            </li>
          ))}
        </ul>
      </section>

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
              generation={generation}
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

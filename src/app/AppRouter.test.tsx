import { holdTransient } from '@/lib/transientNavigation';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router';
import { describe, expect, it, vi } from 'vitest';

import { AppRouter } from '@/app/AppRouter';
import {
  APP_ROUTE_PATHS,
  AUTH_ROUTE_PATHS,
  buildAppAskPath,
  buildAppJournalDetailPath,
  buildAppJournalNewPath,
  buildAppJournalReviewPath,
  buildFeaturesPath,
  buildLearnPath,
  buildLocaleHomePath,
} from '@/constants/routes';
import { ko } from '@/i18n/messages/ko';
import type { JournalReadPort } from '@/features/journal-read/model/journalReadPort';
import type { AuthPresentationConsumer } from '@/features/auth/authPresentation';
import type { FinanceReferenceFetch } from '@/features/auth/financeReferenceAuth';
import type { FinanceReferenceSignupFn } from '@/features/auth/financeReferenceSignup';
import { JOURNAL_ENTRIES } from '@/mocks/journalEntries';

const APP_NOT_FOUND = '페이지를 찾을 수 없어요';
const PUBLIC_NOT_FOUND = '공개 페이지를 찾을 수 없어요';
const TEST_JOURNAL_ID = '550e8400-e29b-41d4-a716-446655440000';

const TEST_JOURNAL_READ_PORT: JournalReadPort = {
  list: async () => ({
    ok: true,
    data: {
      items: [
        {
          journalId: TEST_JOURNAL_ID,
          type: 'investment',
          occurredAt: '2026-08-12T14:30:15.123',
          timeZone: 'Asia/Seoul',
          assetName: 'ETF',
          action: 'buy',
        },
      ],
      nextCursor: null,
    },
  }),
  detail: async (journalId) =>
    journalId === TEST_JOURNAL_ID
      ? {
          ok: true,
          data: {
            journalId,
            type: 'investment',
            occurredAt: '2026-08-12T14:30:15.123',
            timeZone: 'Asia/Seoul',
            createdAt: '2026-08-12T05:31:02.123Z',
            updatedAt: '2026-08-12T05:31:02.123Z',
            assetName: 'ETF',
            action: 'buy',
            reasoning: 'thesis',
            emotion: null,
          },
        }
      : { ok: false, error: { code: 'journal_not_found', status: 404 } },
};

function RouterProbe() {
  const location = useLocation();
  const locationState = location.state as {
    authResumeIntent?: { recordType?: string };
  } | null;

  return (
    <>
      <span data-testid="router-location" hidden>
        {`${location.pathname}${location.search}${location.hash}`}
      </span>
      <span data-testid="router-auth-record-type" hidden>
        {locationState?.authResumeIntent?.recordType ?? ''}
      </span>
    </>
  );
}

function renderAt(
  path: string,
  authPresentation?: AuthPresentationConsumer,
  journalReadPort: JournalReadPort = TEST_JOURNAL_READ_PORT,
) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <RouterProbe />
      <AppRouter authPresentation={authPresentation} journalReadPort={journalReadPort} />
    </MemoryRouter>,
  );
}

describe('AppRouter', () => {
  describe('root redirect', () => {
    it('redirects / to the default locale public home', () => {
      renderAt('/');
      expect(
        screen.getByRole('heading', { name: /더 차분한 투자 판단을 위한 기록/ }),
      ).toBeInTheDocument();
    });
  });

  describe('public web ownership (/:locale)', () => {
    // STEP 7부터 공개 웹은 URL locale에 따라 실제로 다른 언어를 렌더한다 — ko/en이
    // 더 이상 같은(한국어) heading을 공유하지 않으므로 locale별로 기대 문구를 따로 둔다.
    it.each([
      [buildLocaleHomePath('ko'), /더 차분한 투자 판단을 위한 기록/],
      [buildLocaleHomePath('en'), /A clearer record for investment decisions/],
    ])('renders the public home at %s', (path, heading) => {
      renderAt(path);
      expect(screen.getByRole('heading', { name: heading })).toBeInTheDocument();
    });

    it.each([
      [buildLocaleHomePath('ko'), '앱 시작하기'],
      [buildLocaleHomePath('en'), 'Start the app'],
    ])('links the public entry at %s to review', (path, label) => {
      renderAt(path);
      expect(screen.getByRole('link', { name: label })).toHaveAttribute(
        'href',
        APP_ROUTE_PATHS.appHome,
      );
    });

    it.each([
      [
        buildLocaleHomePath('ko'),
        '예시 · 이렇게 기록할 수 있어요',
        '질문: 이 기업을 더 알아볼까?',
        '확인: 실적과 위험 요인을 살펴보기',
        '판단 기록: 추가 확인이 필요함',
      ],
      [
        buildLocaleHomePath('en'),
        'Illustrative example',
        'Question: Should I learn more about this company?',
        'Check: Review its results and risks',
        'Decision record: Look into the uncertainties first',
      ],
    ])(
      'shows a labeled illustrative sequence at %s',
      (path, heading, question, check, judgment) => {
        renderAt(path);
        expect(screen.getByRole('heading', { name: heading })).toBeInTheDocument();
        const list = screen.getByRole('list');
        expect(
          within(list)
            .getAllByRole('listitem')
            .map((item) => item.textContent),
        ).toEqual([question, check, judgment]);
      },
    );

    it.each([
      [buildFeaturesPath('ko'), /기능 소개/],
      [buildFeaturesPath('en'), /Features/],
    ])('renders features at %s', (path, heading) => {
      renderAt(path);
      expect(screen.getByRole('heading', { name: heading })).toBeInTheDocument();
    });

    it.each([
      [buildLearnPath('ko', 'basics'), /학습/],
      [buildLearnPath('en', 'basics'), /Learn/],
    ])('renders learn at %s', (path, heading) => {
      renderAt(path);
      expect(screen.getByRole('heading', { name: heading })).toBeInTheDocument();
    });

    it('renders public NotFound for an unsupported locale (no redirect)', () => {
      renderAt('/fr');
      expect(screen.getByRole('heading', { name: PUBLIC_NOT_FOUND })).toBeInTheDocument();
    });

    it('renders public NotFound for an unsupported locale sub-path', () => {
      renderAt('/ja/features');
      expect(screen.getByRole('heading', { name: PUBLIC_NOT_FOUND })).toBeInTheDocument();
    });

    it('renders public NotFound for an unknown sub-path under a supported locale', () => {
      renderAt('/ko/nope');
      expect(screen.getByRole('heading', { name: PUBLIC_NOT_FOUND })).toBeInTheDocument();
    });
  });

  describe('provider-neutral Auth Entry ownership', () => {
    it('renders Auth Entry outside the app shell and primary navigation', async () => {
      renderAt(AUTH_ROUTE_PATHS.entry);

      await waitFor(() => {
        expect(
          screen.getByRole('heading', { level: 1, name: ko.auth.entry.heading }),
        ).toBeInTheDocument();
        expect(screen.getByTestId('auth-entry')).toBeInTheDocument();
      });
      expect(screen.queryByRole('navigation')).toBeNull();
    });

    it('does not auto-authenticate the production composition', async () => {
      renderAt(AUTH_ROUTE_PATHS.entry);

      await screen.findByRole('status');
      expect(
        screen.queryByRole('button', { name: ko.auth.entry.providerAction }),
      ).not.toBeInTheDocument();

      await waitFor(() =>
        expect(screen.getByRole('status')).toHaveTextContent(ko.auth.entry.unavailable),
      );
      expect(screen.getByTestId('auth-entry')).toBeInTheDocument();
    });
  });

  describe('PublicNotFound provider boundary', () => {
    it('renders /fr (unsupported locale) without throwing, using the DEFAULT_LOCALE (ko) copy', () => {
      expect(() => renderAt('/fr')).not.toThrow();
      expect(screen.getByRole('heading', { name: PUBLIC_NOT_FOUND })).toBeInTheDocument();
    });

    it('renders the true top-level "*" catch-all without throwing, using the DEFAULT_LOCALE (ko) copy', () => {
      // "//nope"는 첫 세그먼트가 빈 문자열이라 ":locale"(비어있지 않은 세그먼트 요구)에도
      // "/app"에도 매칭되지 않고, AppRouter.tsx 최상위 <Route path="*"> 안전망에만
      // 도달한다(구현 시 react-router 매칭으로 직접 확인한 유일한 도달 경로).
      expect(() => renderAt('//nope')).not.toThrow();
      expect(screen.getByRole('heading', { name: PUBLIC_NOT_FOUND })).toBeInTheDocument();
    });

    it('renders /en (supported locale) using the en dictionary via the normal PublicLayout provider, not the fallback', () => {
      renderAt(buildLocaleHomePath('en'));
      expect(
        screen.getByRole('heading', { name: /A clearer record for investment decisions/ }),
      ).toBeInTheDocument();
    });
  });

  describe('app ownership (/app/*)', () => {
    it('renders the Review Start owner at /app', async () => {
      renderAt(APP_ROUTE_PATHS.appHome);
      await waitFor(() =>
        expect(
          screen.getByRole('heading', {
            level: 1,
            name: new RegExp(ko.app.home.hero.heading),
          }),
        ).toBeInTheDocument(),
      );
    });

    it.each([
      [APP_ROUTE_PATHS.ask, ko.app.ask.header.title],
      [APP_ROUTE_PATHS.journalList, ko.app.journalList.title],
      [APP_ROUTE_PATHS.onboarding, ko.app.onboarding.hero.title],
    ])('renders %s', async (path, heading) => {
      renderAt(path);
      await waitFor(() =>
        expect(screen.getByRole('heading', { name: heading })).toBeInTheDocument(),
      );
    });

    it('renders the journal new/detail/review screens', async () => {
      renderAt(buildAppJournalNewPath('investment'), { state: 'authenticated' });
      await waitFor(() =>
        expect(
          screen.getByRole('heading', { name: ko.app.journalNew.investment }),
        ).toBeInTheDocument(),
      );
    });

    it('renders app NotFound for an unknown /app sub-path', async () => {
      renderAt(`${APP_ROUTE_PATHS.appHome}/nope`);
      await waitFor(() =>
        expect(screen.getByRole('heading', { name: APP_NOT_FOUND })).toBeInTheDocument(),
      );
    });
  });

  describe('auth-required Journal presentation consumer', () => {
    it.each([
      ['Journal List', false],
      ['Journal Detail', true],
    ] as const)(
      'removes loaded %s content on local logout in the default AppRouter composition',
      async (_label, openDetail) => {
        const journalSummary = {
          journalId: TEST_JOURNAL_ID,
          type: 'investment',
          occurredAt: '2026-08-12T14:30:15.123',
          timeZone: 'Asia/Seoul',
          assetName: 'Private Account A Fixture',
          action: 'buy',
        };
        const fetchMock = vi.fn<FinanceReferenceFetch>();
        fetchMock.mockImplementation(async (input, init) => {
          const path = String(input);
          if (path === '/api/v1/auth/finance-reference/login') {
            return new Response(
              JSON.stringify({
                status: 200,
                message: 'ok',
                data: {
                  accessToken: 'public-reference-fixture-token',
                  tokenType: 'Bearer',
                  expiresAt: new Date(Date.now() + 60_000).toISOString(),
                },
              }),
              { status: 200, headers: { 'Content-Type': 'application/json' } },
            );
          }

          expect(new Headers(init?.headers).get('Authorization')).toBe(
            'Bearer public-reference-fixture-token',
          );
          if (path === '/finance/journals?limit=20') {
            return new Response(JSON.stringify({ items: [journalSummary], nextCursor: null }), {
              status: 200,
              headers: { 'Content-Type': 'application/json' },
            });
          }
          if (path === `/finance/journals/${TEST_JOURNAL_ID}`) {
            return new Response(
              JSON.stringify({
                ...journalSummary,
                createdAt: '2026-08-12T05:31:02.123Z',
                updatedAt: '2026-08-12T05:31:02.123Z',
                reasoning: 'Private detail-only fixture text',
                emotion: null,
              }),
              { status: 200, headers: { 'Content-Type': 'application/json' } },
            );
          }
          return new Response(null, { status: 404 });
        });

        render(
          <MemoryRouter initialEntries={[AUTH_ROUTE_PATHS.entry]}>
            <RouterProbe />
            <AppRouter financeReferenceAuthEnabled financeReferenceFetchImpl={fetchMock} />
          </MemoryRouter>,
        );

        fireEvent.change(await screen.findByLabelText(ko.auth.entry.referenceUserId), {
          target: { value: 'synthetic-account-a@example.test' },
        });
        fireEvent.change(await screen.findByLabelText(ko.auth.entry.referencePassword), {
          target: { value: 'public-fixture-password' },
        });
        fireEvent.click(screen.getByTestId('finance-reference-login'));

        await waitFor(() =>
          expect(screen.getByTestId('router-location')).toHaveTextContent(APP_ROUTE_PATHS.appHome),
        );
        fireEvent.click(await screen.findByRole('link', { name: ko.nav.journal }));
        await screen.findByText('Private Account A Fixture');
        if (openDetail) {
          fireEvent.click(screen.getByRole('link', { name: /Private Account A Fixture/ }));
          await screen.findByText('Private detail-only fixture text');
        }
        expect(screen.getByTestId('journal-workspace')).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: /Sign out locally/ }));
        await screen.findByTestId('auth-entry');

        expect(screen.queryByTestId('journal-workspace')).not.toBeInTheDocument();
        expect(screen.queryByText('Private Account A Fixture')).not.toBeInTheDocument();
        expect(screen.queryByText('Private detail-only fixture text')).not.toBeInTheDocument();
      },
    );

    it('routes a guest Journal List to the Auth Entry without treating it as a grant', async () => {
      renderAt(APP_ROUTE_PATHS.journalList, { state: 'guest' });

      await waitFor(() =>
        expect(
          screen.getByRole('heading', { level: 1, name: ko.auth.entry.heading }),
        ).toBeInTheDocument(),
      );
      expect(
        screen.getByRole('button', { name: ko.auth.entry.cancelReviewStart }),
      ).toBeInTheDocument();
    });

    it('keeps a guest typed Editor intent at Auth Entry with the matching cancel target', async () => {
      renderAt(buildAppJournalNewPath('investment'), { state: 'guest' });

      await waitFor(() =>
        expect(
          screen.getByRole('heading', { level: 1, name: ko.auth.entry.investmentHeading }),
        ).toBeInTheDocument(),
      );
      expect(screen.getByRole('button', { name: ko.auth.entry.cancelEntry })).toBeInTheDocument();
      expect(
        screen.queryByRole('button', { name: ko.auth.entry.providerAction }),
      ).not.toBeInTheDocument();
      expect(screen.getByRole('status')).toHaveTextContent(ko.auth.entry.unavailable);
    });

    it('renders an authenticated fixture directly at a typed Journal Editor', async () => {
      renderAt(buildAppJournalNewPath('study'), { state: 'authenticated' });

      await waitFor(() =>
        expect(screen.getByRole('heading', { name: ko.app.journalNew.study })).toBeInTheDocument(),
      );
      expect(screen.queryByTestId('auth-entry')).not.toBeInTheDocument();
    });

    it.each(['investment', 'study'] as const)(
      'redirects unknown %s editor to authentication without rendering the form',
      async (type) => {
        renderAt(buildAppJournalNewPath(type));
        await waitFor(() =>
          expect(
            screen.getByRole('heading', {
              name: type === 'study' ? ko.auth.entry.studyHeading : ko.auth.entry.investmentHeading,
            }),
          ).toBeInTheDocument(),
        );
        expect(
          screen.queryByRole('heading', {
            name: type === 'study' ? ko.app.journalNew.study : ko.app.journalNew.investment,
          }),
        ).not.toBeInTheDocument();
      },
    );

    it.each([
      [APP_ROUTE_PATHS.appHome, ko.app.home.hero.heading],
      [`${buildAppAskPath()}?ref=${holdTransient('게스트 검토 결과')}`, '게스트 검토 결과'],
    ])('keeps the guest Review surface public at %s', async (path, heading) => {
      renderAt(path, { state: 'guest' });

      await waitFor(() =>
        expect(screen.getByRole('heading', { name: heading })).toBeInTheDocument(),
      );
      expect(screen.queryByTestId('auth-entry')).not.toBeInTheDocument();
    });

    const untypedEntryStates: Array<[string, AuthPresentationConsumer]> = [
      ['guest', { state: 'guest' }],
      ['unknown', { state: 'unknown' }],
      ['authenticated', { state: 'authenticated' }],
    ];

    it.each(untypedEntryStates)(
      'keeps the untyped Journal Entry Choice for the %s presentation state',
      async (_label, authPresentation) => {
        renderAt(APP_ROUTE_PATHS.journalNew, authPresentation);

        await waitFor(() =>
          expect(
            screen.getByRole('heading', { name: ko.app.journalNew.entryChoice.heading }),
          ).toBeInTheDocument(),
        );
        expect(screen.queryByTestId('auth-entry')).not.toBeInTheDocument();
        expect(
          screen.queryByRole('heading', { name: ko.app.journalNew.investment }),
        ).not.toBeInTheDocument();
        expect(
          screen.queryByRole('heading', { name: ko.app.journalNew.study }),
        ).not.toBeInTheDocument();
      },
    );

    const guestProtectedRoutes: Array<[string, string, string | undefined]> = [
      ['Journal List', APP_ROUTE_PATHS.journalList, undefined],
      ['Journal Detail', buildAppJournalDetailPath(JOURNAL_ENTRIES[0].id), undefined],
      ['Retrospective', buildAppJournalReviewPath(JOURNAL_ENTRIES[0].id), undefined],
      ['Investment Editor', buildAppJournalNewPath('investment'), 'investment'],
      ['Learning Editor', buildAppJournalNewPath('study'), 'study'],
    ];

    it.each(guestProtectedRoutes)(
      'routes guest %s through the shared Auth Entry consumer',
      async (_label, path, recordType) => {
        renderAt(path, { state: 'guest' });

        await waitFor(() =>
          expect(
            screen.getByRole('heading', {
              level: 1,
              name:
                recordType === 'study'
                  ? ko.auth.entry.studyHeading
                  : recordType === 'investment'
                    ? ko.auth.entry.investmentHeading
                    : ko.auth.entry.heading,
            }),
          ).toBeInTheDocument(),
        );
        if (recordType) {
          expect(screen.getByTestId('router-auth-record-type')).toHaveTextContent(recordType);
        }
      },
    );

    const authenticatedRoutes: Array<[string, string, string]> = [
      ['Journal List', APP_ROUTE_PATHS.journalList, ko.app.journalList.title],
      [
        'Journal Detail',
        buildAppJournalDetailPath(JOURNAL_ENTRIES[0].id),
        ko.app.journalDetail.headerTitle,
      ],
      [
        'Retrospective',
        buildAppJournalReviewPath(JOURNAL_ENTRIES[0].id),
        ko.app.journalReview.headerTitle,
      ],
      ['Investment Editor', buildAppJournalNewPath('investment'), ko.app.journalNew.investment],
      ['Learning Editor', buildAppJournalNewPath('study'), ko.app.journalNew.study],
    ];

    it.each(authenticatedRoutes)(
      'renders authenticated fixture %s at its intended surface',
      async (_label, path, heading) => {
        renderAt(path, { state: 'authenticated' });

        await waitFor(() =>
          expect(screen.getByRole('heading', { name: heading })).toBeInTheDocument(),
        );
        expect(screen.queryByTestId('auth-entry')).not.toBeInTheDocument();
      },
    );

    const reviewStartFallbackRoutes: Array<[string, string]> = [
      ['Journal List', APP_ROUTE_PATHS.journalList],
      ['Journal Detail', buildAppJournalDetailPath(JOURNAL_ENTRIES[0].id)],
      ['Retrospective', buildAppJournalReviewPath(JOURNAL_ENTRIES[0].id)],
    ];

    it.each(reviewStartFallbackRoutes)(
      'uses the canonical Review Start target and matching label when cancelling guest %s',
      async (_label, path) => {
        renderAt(path, { state: 'guest' });

        await waitFor(() =>
          expect(
            screen.getByRole('heading', { level: 1, name: ko.auth.entry.heading }),
          ).toBeInTheDocument(),
        );

        const cancel = screen.getByRole('button', {
          name: ko.auth.entry.cancelReviewStart,
        });
        expect(cancel).toHaveAccessibleName(ko.auth.entry.cancelReviewStart);
        fireEvent.click(cancel);

        await waitFor(() =>
          expect(screen.getByTestId('router-location')).toHaveTextContent(APP_ROUTE_PATHS.appHome),
        );
        await waitFor(() =>
          expect(
            screen.getByRole('heading', {
              level: 1,
              name: new RegExp(ko.app.home.hero.heading),
            }),
          ).toBeInTheDocument(),
        );
      },
    );
  });

  describe('route priority: /app wins over /:locale', () => {
    it('matches /app as the app home, not a public locale named "app"', async () => {
      renderAt(APP_ROUTE_PATHS.appHome);
      await waitFor(() =>
        expect(
          screen.getByRole('heading', {
            level: 1,
            name: new RegExp(ko.app.home.hero.heading),
          }),
        ).toBeInTheDocument(),
      );
      expect(screen.queryByRole('heading', { name: /더 차분한 투자 판단을 위한 기록/ })).toBeNull();
    });

    it('matches /app/ask as the app screen, not public', async () => {
      renderAt(APP_ROUTE_PATHS.ask);
      await waitFor(() =>
        expect(screen.getByRole('heading', { name: ko.app.ask.header.title })).toBeInTheDocument(),
      );
      expect(screen.queryByRole('heading', { name: PUBLIC_NOT_FOUND })).toBeNull();
    });
  });

  describe('public and app NotFound do not mix', () => {
    it('shows the public NotFound (not the app one) on the public surface', () => {
      renderAt('/ko/missing');
      expect(screen.getByRole('heading', { name: PUBLIC_NOT_FOUND })).toBeInTheDocument();
      expect(screen.queryByRole('heading', { name: APP_NOT_FOUND })).toBeNull();
    });

    it('shows the app NotFound (not the public one) on the app surface', async () => {
      renderAt(`${APP_ROUTE_PATHS.appHome}/missing`);
      await waitFor(() =>
        expect(screen.getByRole('heading', { name: APP_NOT_FOUND })).toBeInTheDocument(),
      );
      expect(screen.queryByRole('heading', { name: PUBLIC_NOT_FOUND })).toBeNull();
    });
  });

  describe('clean cutover: legacy unprefixed paths render neither an app screen nor a redirect', () => {
    const LEGACY_PATHS = [
      '/onboarding',
      '/ask',
      '/journal',
      '/journal/new',
      '/journal/example',
      '/journal/example/review',
    ];

    it.each(LEGACY_PATHS)('%s falls through to public NotFound', (path) => {
      renderAt(path);
      // 공개 NotFound가 렌더된다 = /app으로 redirect되지도, 앱 화면이 렌더되지도 않음.
      expect(screen.getByRole('heading', { name: PUBLIC_NOT_FOUND })).toBeInTheDocument();
      expect(screen.queryByRole('heading', { name: '기록 목록' })).toBeNull();
      expect(screen.queryByRole('heading', { name: '온보딩' })).toBeNull();
    });
  });

  describe('bottom tab visibility', () => {
    const bottomNav = () => screen.queryByRole('navigation', { name: '주요 화면 이동' });

    it.each([APP_ROUTE_PATHS.appHome, APP_ROUTE_PATHS.ask, APP_ROUTE_PATHS.journalList])(
      'renders the adaptive primary navigation shell on %s',
      async (path) => {
        renderAt(path);
        await waitFor(() => expect(bottomNav()).not.toBeNull());
      },
    );

    it.each([[APP_ROUTE_PATHS.onboarding, ko.app.onboarding.hero.title]])(
      'keeps the primary navigation outside the onboarding surface on %s',
      async (path, heading) => {
        renderAt(path);
        await waitFor(() =>
          expect(screen.getByRole('heading', { name: heading })).toBeInTheDocument(),
        );
        expect(bottomNav()).toBeNull();
      },
    );

    it.each([
      [buildAppJournalNewPath('investment'), ko.app.journalNew.investment],
      [`${APP_ROUTE_PATHS.journalNew}?type=unknown`, ko.app.journalNew.invalidType.heading],
      [buildAppJournalDetailPath(JOURNAL_ENTRIES[0].id), ko.app.journalDetail.headerTitle],
      [buildAppJournalReviewPath(JOURNAL_ENTRIES[0].id), ko.app.journalReview.headerTitle],
    ])('keeps adaptive primary navigation on internal journal route %s', async (path, heading) => {
      renderAt(path, { state: 'authenticated' });
      await waitFor(() =>
        expect(screen.getByRole('heading', { name: heading })).toBeInTheDocument(),
      );
      expect(bottomNav()).not.toBeNull();
      expect(bottomNav()).toHaveClass('hidden', 'md:flex');
    });

    it('does not show the app bottom tab bar on the public surface', () => {
      renderAt(buildLocaleHomePath('ko'));
      expect(bottomNav()).toBeNull();
    });

    it('marks only Review active at /app', async () => {
      renderAt(APP_ROUTE_PATHS.appHome);

      const reviewLink = await screen.findByRole('link', { name: ko.nav.review });
      const journalLink = screen.getByRole('link', { name: ko.nav.journal });

      expect(reviewLink).toHaveAttribute('aria-current', 'page');
      expect(journalLink).not.toHaveAttribute('aria-current');
    });
  });

  describe('main landmark ownership', () => {
    it.each([
      ['Journal List', APP_ROUTE_PATHS.journalList],
      ['Journal New', buildAppJournalNewPath('investment')],
      ['Journal Detail', buildAppJournalDetailPath(JOURNAL_ENTRIES[0].id)],
      ['Journal Review', buildAppJournalReviewPath(JOURNAL_ENTRIES[0].id)],
      ['Journal Detail Not Found', buildAppJournalDetailPath('unknown-record-id')],
      ['Journal Review Not Found', buildAppJournalReviewPath('unknown-record-id')],
    ])('renders exactly one main landmark for %s', async (_label, path) => {
      renderAt(path);

      await waitFor(() => {
        expect(document.querySelectorAll('main')).toHaveLength(1);
        expect(screen.getAllByRole('main')).toHaveLength(1);
      });
    });
  });

  describe('journal adaptive workspace', () => {
    it('keeps the list route as the selection surface without inventing a detail record', async () => {
      renderAt(APP_ROUTE_PATHS.journalList);

      await waitFor(() => {
        expect(screen.getByTestId('journal-workspace')).toBeInTheDocument();
        expect(
          screen.getByRole('heading', { level: 1, name: ko.app.journalList.title }),
        ).toBeInTheDocument();
        expect(
          screen.getByRole('heading', {
            level: 2,
            name: ko.app.journalWorkspace.detailPrompt.heading,
          }),
        ).toBeInTheDocument();
        expect(screen.getAllByRole('main')).toHaveLength(1);
      });
    });

    it('hides the selection prompt when loading fails, then shows it after a successful retry', async () => {
      let failInitial!: (result: Awaited<ReturnType<JournalReadPort['list']>>) => void;
      const initial = new Promise<Awaited<ReturnType<JournalReadPort['list']>>>((resolve) => {
        failInitial = resolve;
      });
      const list = vi
        .fn<JournalReadPort['list']>()
        .mockReturnValueOnce(initial)
        .mockImplementationOnce(TEST_JOURNAL_READ_PORT.list);
      renderAt(APP_ROUTE_PATHS.journalList, undefined, {
        list,
        detail: TEST_JOURNAL_READ_PORT.detail,
      });
      const prompt = () =>
        screen.queryByRole('heading', { name: ko.app.journalWorkspace.detailPrompt.heading });
      await screen.findByText(ko.app.journalList.loading.title);
      expect(prompt()).toBeNull();
      failInitial({ ok: false, error: { code: 'read_failed' } });
      await screen.findByText(ko.app.journalList.error.title);
      expect(prompt()).toBeNull();
      fireEvent.click(screen.getByRole('button', { name: ko.app.journalList.error.retry }));
      await screen.findByText('ETF');
      await waitFor(() => expect(prompt()).toBeInTheDocument());
    });

    it('does not ask the user to select a record from an empty list', async () => {
      const port: JournalReadPort = {
        list: async () => ({ ok: true, data: { items: [], nextCursor: null } }),
        detail: TEST_JOURNAL_READ_PORT.detail,
      };
      renderAt(APP_ROUTE_PATHS.journalList, undefined, port);
      await screen.findByText(ko.app.journalList.emptyAll.title);
      expect(
        screen.queryByRole('heading', { name: ko.app.journalWorkspace.detailPrompt.heading }),
      ).toBeNull();
    });

    it('keeps the direct detail route selected and renders server-owned detail data', async () => {
      renderAt(buildAppJournalDetailPath(TEST_JOURNAL_ID));

      const workspace = await screen.findByTestId('journal-workspace');
      expect(workspace).toBeInTheDocument();
      await waitFor(() =>
        expect(within(workspace).getByRole('link', { current: 'page' })).toHaveAttribute(
          'href',
          buildAppJournalDetailPath(TEST_JOURNAL_ID),
        ),
      );
      expect(screen.getByText('thesis')).toBeInTheDocument();
      expect(screen.queryByTestId('decision-context-snapshot')).not.toBeInTheDocument();
      expect(screen.getAllByRole('main')).toHaveLength(1);
    });
  });
});

describe('AppRouter DEV acceptance wiring', () => {
  function renderEntry(
    financeReferenceSignup?: FinanceReferenceSignupFn,
    path: string = AUTH_ROUTE_PATHS.entry,
  ) {
    const fetchMock = vi.fn<FinanceReferenceFetch>();
    return render(
      <MemoryRouter initialEntries={[path]}>
        <AppRouter
          financeReferenceAuthEnabled
          financeReferenceSignup={financeReferenceSignup}
          financeReferenceFetchImpl={fetchMock}
        />
      </MemoryRouter>,
    );
  }

  it('does not offer account creation when no signup capability is injected (default)', async () => {
    renderEntry(undefined);
    await screen.findByTestId('finance-reference-login');
    expect(screen.queryByTestId('finance-reference-signup')).not.toBeInTheDocument();
  });

  it('offers DEV account creation on its own signup screen when a signup capability is injected', async () => {
    renderEntry(
      vi.fn<FinanceReferenceSignupFn>(async () => undefined),
      AUTH_ROUTE_PATHS.signup,
    );
    expect(await screen.findByTestId('finance-reference-signup')).toBeInTheDocument();
    expect(screen.queryByTestId('finance-reference-login')).not.toBeInTheDocument();
  });

  it('redirects the reference entry to the login screen and keeps login free of signup', async () => {
    renderEntry(vi.fn<FinanceReferenceSignupFn>(async () => undefined));
    expect(await screen.findByTestId('finance-reference-login')).toBeInTheDocument();
    expect(screen.queryByTestId('finance-reference-signup')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: ko.auth.entry.goSignup })).toBeInTheDocument();
  });
});

describe('AppRouter Home recent records on the real reference-auth path (RPL-455)', () => {
  it('shows auth-required (not examples) when the session expires on the Home list call', async () => {
    const fetchMock = vi.fn<FinanceReferenceFetch>(async (input) => {
      if (String(input) === '/api/v1/auth/finance-reference/login') {
        return new Response(
          JSON.stringify({
            status: 200,
            message: 'ok',
            data: {
              accessToken: 'fixture-access-token',
              tokenType: 'Bearer',
              expiresAt: new Date(Date.now() + 120_000).toISOString(),
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      return new Response(JSON.stringify({ status: 401, message: 'unauthorized' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      });
    });
    render(
      <MemoryRouter initialEntries={[AUTH_ROUTE_PATHS.entry]}>
        <AppRouter financeReferenceAuthEnabled financeReferenceFetchImpl={fetchMock} />
      </MemoryRouter>,
    );

    fireEvent.change(await screen.findByLabelText(ko.auth.entry.referenceUserId), {
      target: { value: 'synthetic-account-a@example.test' },
    });
    fireEvent.change(await screen.findByLabelText(ko.auth.entry.referencePassword), {
      target: { value: 'public-fixture-password' },
    });
    fireEvent.click(screen.getByTestId('finance-reference-login'));

    expect(await screen.findByText(ko.app.journalList.signInRequired.title)).toBeInTheDocument();
    expect(screen.queryByText(ko.app.home.recentRecords.sampleNotice)).not.toBeInTheDocument();
    expect(screen.queryByText(ko.app.home.examples.items.etf)).toBeInTheDocument();
  });
});

describe('AppRouter DEV Journal create switch on the reference-auth path', () => {
  function renderNewJournalWithFlag(createEnabled: boolean) {
    const fetchMock = vi.fn<FinanceReferenceFetch>(async (input) => {
      if (String(input) === '/api/v1/auth/finance-reference/login') {
        return new Response(
          JSON.stringify({
            status: 200,
            message: 'ok',
            data: {
              accessToken: 'fixture-access-token',
              tokenType: 'Bearer',
              expiresAt: new Date(Date.now() + 120_000).toISOString(),
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      return new Response(JSON.stringify({ items: [], nextCursor: null }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    });
    render(
      <MemoryRouter initialEntries={[buildAppJournalNewPath('investment')]}>
        <AppRouter
          financeReferenceAuthEnabled
          financeJournalCreateEnabled={createEnabled}
          financeReferenceFetchImpl={fetchMock}
        />
      </MemoryRouter>,
    );
    return fetchMock;
  }

  async function signIn() {
    fireEvent.change(await screen.findByLabelText(ko.auth.entry.referenceUserId), {
      target: { value: 'synthetic-account-a@example.test' },
    });
    fireEvent.change(await screen.findByLabelText(ko.auth.entry.referencePassword), {
      target: { value: 'public-fixture-password' },
    });
    fireEvent.click(screen.getByTestId('finance-reference-login'));
  }

  it('enables the save flow (production copy) when the DEV switch is on', async () => {
    renderNewJournalWithFlag(true);
    await signIn();

    expect(await screen.findByText(ko.app.journalNew.form.saveFlowNotice)).toBeInTheDocument();
    expect(screen.queryByText(ko.app.journalNew.form.testFlowNotice)).toBeNull();
    expect(
      screen.getByRole('button', { name: ko.app.journalNew.form.submitSave }),
    ).toBeInTheDocument();
  });

  it('keeps Journal create closed when the DEV switch is off', async () => {
    renderNewJournalWithFlag(false);
    await signIn();

    expect(
      await screen.findByRole('button', { name: ko.app.journalNew.form.checkEntries }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: ko.app.journalNew.form.submitSave })).toBeNull();
    expect(screen.queryByText(ko.app.journalNew.form.saveFlowNotice)).toBeNull();
    expect(screen.queryByText(ko.app.journalNew.form.testFlowNotice)).toBeNull();
  });
});

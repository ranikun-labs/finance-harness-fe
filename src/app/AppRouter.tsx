import { JournalEditFetchContext } from '@/features/journal-edit/JournalEditContext';
import { lazy, Suspense, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router';

import { RootRedirect } from '@/app/RootRedirect';
import { AppShell } from '@/components/layout/AppShell';
import { LazyLoadingFallback } from '@/components/layout/LazyLoadingFallback';
import { PublicLayout } from '@/components/layout/PublicLayout';
import {
  APP_BASE,
  APP_ROUTE_PATHS,
  AUTH_ROUTE_PATHS,
  PUBLIC_ROUTE_PATHS,
  toRelativeUnder,
  buildAppJournalNewPath,
} from '@/constants/routes';
import {
  AuthPresentationProvider,
  useAuthPresentation,
} from '@/features/auth/AuthPresentationContext';
import { AuthRequiredSurface } from '@/features/auth/AuthRequiredSurface';
import type { AuthPresentationConsumer, AuthResumeIntent } from '@/features/auth/authPresentation';
import { AppLocaleProvider } from '@/i18n/AppLocaleProvider';
import { FeaturesPage } from '@/pages/public/FeaturesPage';
import { LearnPage } from '@/pages/public/LearnPage';
import { PublicHomePage } from '@/pages/public/PublicHomePage';
import { PublicNotFoundFallback, PublicNotFoundPage } from '@/pages/public/PublicNotFoundPage';
import { resolveJournalType } from '@/features/journal-new/model/journalType';
import { RouteDocumentTitle } from '@/metadata/documentTitle';
import type { JournalReadPort } from '@/features/journal-read/model/journalReadPort';
import type { JournalCreatePort } from '@/features/journal-new/model/journalCreatePort';
import { createProductionJournalCreatePort } from '@/features/journal-new/adapter/productionJournalCreatePort';
import { createProductionJournalReadPort } from '@/features/journal-read/adapter/productionJournalReadPort';
import {
  FinanceReferenceAuthSession,
  type FinanceReferenceCredentials,
  type FinanceReferenceFetch,
} from '@/features/auth/financeReferenceAuth';
import type { FinanceReferenceSignupFn } from '@/features/auth/financeReferenceSignup';
import type { AuthScreen } from '@/pages/AuthEntryPage';
import { isDevAcceptanceFlagEnabled } from '@/features/finance-api/devAcceptanceGate';

/** `/:locale` — 공개 웹 브랜치의 base(중첩 상대 경로 파생용). */
const LOCALE_BASE = PUBLIC_ROUTE_PATHS.localeHome;

const LazyTabLayout = lazy(() =>
  import('@/components/layout/TabLayout').then(({ TabLayout }) => ({ default: TabLayout })),
);
const LazyAskPage = lazy(() =>
  import('@/pages/AskPage').then(({ AskPage }) => ({ default: AskPage })),
);
const LazyDartEarningsPage = lazy(() =>
  import('@/pages/DartEarningsPage').then(({ DartEarningsPage }) => ({
    default: DartEarningsPage,
  })),
);
const LazyAuthEntryPage = lazy(() =>
  import('@/pages/AuthEntryPage').then(({ AuthEntryPage }) => ({ default: AuthEntryPage })),
);
const LazyHomePage = lazy(() =>
  import('@/pages/HomePage').then(({ HomePage }) => ({ default: HomePage })),
);
const LazyJournalDetailPage = lazy(() =>
  import('@/pages/JournalDetailPage').then(({ JournalDetailPage }) => ({
    default: JournalDetailPage,
  })),
);
const LazyJournalListPage = lazy(() =>
  import('@/pages/JournalListPage').then(({ JournalListPage }) => ({ default: JournalListPage })),
);
const LazyJournalNewPage = lazy(() =>
  import('@/pages/JournalNewPage').then(({ JournalNewPage }) => ({ default: JournalNewPage })),
);
const LazyJournalReviewPage = lazy(() =>
  import('@/pages/JournalReviewPage').then(({ JournalReviewPage }) => ({
    default: JournalReviewPage,
  })),
);
const LazyNotFoundPage = lazy(() =>
  import('@/pages/NotFoundPage').then(({ NotFoundPage }) => ({ default: NotFoundPage })),
);
const LazyOnboardingPage = lazy(() =>
  import('@/pages/OnboardingPage').then(({ OnboardingPage }) => ({ default: OnboardingPage })),
);

function AuthEntryRoute({
  financeReferenceAuth,
  screen,
}: {
  financeReferenceAuth?: {
    enabled: boolean;
    login: (credentials: FinanceReferenceCredentials, signal?: AbortSignal) => Promise<void>;
    signup?: FinanceReferenceSignupFn;
  };
  screen?: AuthScreen;
}) {
  return (
    <AppLocaleProvider>
      <RouteDocumentTitle />
      <Suspense fallback={<LazyLoadingFallback asMain />}>
        <LazyAuthEntryPage
          key={screen ?? 'entry'}
          financeReferenceAuth={financeReferenceAuth}
          screen={screen}
        />
      </Suspense>
    </AppLocaleProvider>
  );
}

/** DEV reference mode has no provider entry: `/auth` forwards to the login screen, keeping router state. */
function AuthEntryRedirect() {
  const location = useLocation();
  return <Navigate to={AUTH_ROUTE_PATHS.login} replace state={location.state} />;
}

function JournalNewAuthRequiredRoute({
  createPort,
  createMode,
  authAvailable,
}: {
  createPort?: JournalCreatePort;
  createMode?: 'test' | 'production';
  authAvailable: boolean;
}) {
  const location = useLocation();
  const activeCreatePort = useAuthPresentation().state === 'authenticated' ? createPort : undefined;
  const resolution = resolveJournalType(new URLSearchParams(location.search));
  if (!resolution.ok) {
    // Entry Choice and invalid-type guidance are pre-editor surfaces. The
    // auth-required boundary begins only after a concrete editor is selected.
    return (
      <LazyJournalNewPage
        authAvailable={authAvailable}
        createPort={activeCreatePort}
        createMode={activeCreatePort ? createMode : undefined}
      />
    );
  }

  const resumeIntent: AuthResumeIntent | undefined = resolution.ok
    ? {
        targetRoute: buildAppJournalNewPath(resolution.type),
        recordType: resolution.type,
        returnTarget: APP_ROUTE_PATHS.journalNew,
      }
    : undefined;

  return (
    <AuthRequiredSurface
      fallbackCancelTarget={APP_ROUTE_PATHS.journalNew}
      fallbackCancelLabel="auth.entry.cancelEntry"
      resumeIntent={resumeIntent}
      requireKnownAuthentication
    >
      <LazyJournalNewPage
        authAvailable={authAvailable}
        createPort={activeCreatePort}
        createMode={activeCreatePort ? createMode : undefined}
      />
    </AuthRequiredSurface>
  );
}

/**
 * 유일한 라우트 트리 정의처. 경로 문자열 기준은 src/constants/routes.ts, 경계 설계는
 * docs/route-architecture.md.
 *
 * URL 소유권은 네 갈래다.
 * - `/`         → 콘텐츠 없이 기본 로케일로 redirect (RootRedirect)
 * - `/auth`     → provider-neutral public Auth Entry (AppShell/Bottom Navigation 없음)
 * - `/:locale/*`→ 공개 웹 (PublicLayout이 locale 검증, 공개 NotFound 소유)
 * - `/app/*`    → 웹앱 SPA (AppShell 셸, 앱 NotFound 소유)
 *
 * `/app`은 정적 세그먼트라 동적 `/:locale`보다 우선 매칭된다(테스트로 고정).
 * 앱 URL 경계(`/app/*` = AppShell)와 primary navigation 셸 경계(TabLayout)는 동일하지 않다 —
 * `TabLayout`은 검토 시작(`/app`)·검토 결과(`/app/ask`)·저널 primary surface를 소유한다.
 * Phone에서는 검토 시작/저널 목록에만 하단 navigation이 노출된다. journal
 * 신규/상세/복기는 같은 adaptive primary navigation 셸을 상속하되, Phone에서는
 * context-specific 화면으로서 하단 navigation을 숨긴다.
 */
interface AppRouterProps {
  /** FE-local fixture/consumer state; production defaults to non-authoritative unknown. */
  authPresentation?: AuthPresentationConsumer;
  /** Integration seam for the server-owned Journal List/Detail read flow. */
  journalReadPort?: JournalReadPort;
  /** Integration seam for the opt-in server-owned Journal Create flow. */
  journalCreatePort?: JournalCreatePort;
  /** Production composition switches submission copy from test to save language. */
  journalCreateMode?: 'test' | 'production';
  /** Explicit nonproduction-only test seam; omitted production composition uses Vite env. */
  financeReferenceAuthEnabled?: boolean;
  /**
   * DEV-only account creation capability. Composition passes it only in the dev-acceptance build;
   * when omitted the reference panel offers no signup form.
   */
  financeReferenceSignup?: FinanceReferenceSignupFn;
  /** Overrides the DEV-acceptance Journal create switch on the reference-auth path. */
  financeJournalCreateEnabled?: boolean;
  financeReferenceFetchImpl?: FinanceReferenceFetch;
}

export function AppRouter({
  authPresentation,
  journalReadPort,
  journalCreatePort,
  journalCreateMode,
  financeReferenceAuthEnabled,
  financeReferenceSignup,
  financeJournalCreateEnabled,
  financeReferenceFetchImpl,
}: AppRouterProps = {}) {
  const referenceAuthEnabled =
    financeReferenceAuthEnabled ??
    isDevAcceptanceFlagEnabled(
      import.meta.env.VITE_FINANCE_REFERENCE_AUTH_ENABLED,
      import.meta.env.MODE,
    );
  const referenceJournalCreateEnabled =
    financeJournalCreateEnabled ??
    isDevAcceptanceFlagEnabled(
      import.meta.env.VITE_FINANCE_JOURNAL_CREATE_ENABLED,
      import.meta.env.MODE,
    );
  const [financeAuth] = useState(
    () => new FinanceReferenceAuthSession(referenceAuthEnabled, financeReferenceFetchImpl),
  );
  const authSnapshot = useSyncExternalStore(
    financeAuth.subscribe,
    financeAuth.getSnapshot,
    financeAuth.getSnapshot,
  );
  useEffect(() => () => financeAuth.dispose(), [financeAuth]);
  const activeJournalReadPort = useMemo(
    () =>
      referenceAuthEnabled
        ? createProductionJournalReadPort({ fetchImpl: financeAuth.fetch })
        : journalReadPort,
    [financeAuth, journalReadPort, referenceAuthEnabled],
  );
  // Reference-auth path: Journal create is server-authenticated and only exists behind the DEV flag.
  // With the flag off the create route stays unavailable rather than falling back to an unauthenticated port.
  const activeJournalCreatePort = useMemo(() => {
    if (!referenceAuthEnabled) return journalCreatePort;
    return referenceJournalCreateEnabled
      ? createProductionJournalCreatePort({ fetchImpl: financeAuth.fetch })
      : undefined;
  }, [financeAuth, journalCreatePort, referenceAuthEnabled, referenceJournalCreateEnabled]);
  // Reference path saves to the DEV backend when the create flag is on, so it must not claim a test-only save.
  const activeCreateMode = referenceAuthEnabled
    ? referenceJournalCreateEnabled
      ? 'production'
      : 'test'
    : journalCreateMode;
  const activePresentation = authPresentation ?? {
    state: authSnapshot.state,
    generation: authSnapshot.session?.epoch,
  };

  return (
    <JournalEditFetchContext.Provider value={referenceAuthEnabled ? financeAuth.fetch : undefined}>
      <AuthPresentationProvider value={activePresentation}>
        {referenceAuthEnabled && authSnapshot.session && (
          <aside
            role="status"
            data-testid="finance-reference-session"
            className="border-border bg-muted flex items-center justify-between gap-3 border-b px-4 py-2 text-xs"
          >
            <span>비운영 Finance 참조 세션 / Nonproduction Finance reference session</span>
            <button
              type="button"
              className="underline underline-offset-4"
              onClick={() => financeAuth.localLogout()}
            >
              이 탭에서 로그아웃 / Sign out locally
            </button>
          </aside>
        )}
        <Routes>
          {/* 루트: 기본 로케일로 redirect 전용 */}
          <Route path="/" element={<RootRedirect />} />

          {/* Provider-neutral Auth Entry — public surface without AppShell navigation. */}
          <Route
            path={AUTH_ROUTE_PATHS.entry}
            element={
              referenceAuthEnabled ? (
                <AuthEntryRedirect />
              ) : (
                <AuthEntryRoute financeReferenceAuth={undefined} />
              )
            }
          />
          {/* DEV reference 로그인·가입은 서로 다른 화면(route)이다. */}
          <Route
            path={AUTH_ROUTE_PATHS.login}
            element={
              <AuthEntryRoute
                screen="login"
                financeReferenceAuth={
                  referenceAuthEnabled
                    ? {
                        enabled: true,
                        login: (credentials, signal) => financeAuth.login(credentials, signal),
                        signup: financeReferenceSignup,
                      }
                    : undefined
                }
              />
            }
          />
          <Route
            path={AUTH_ROUTE_PATHS.signup}
            element={
              <AuthEntryRoute
                screen="signup"
                financeReferenceAuth={
                  referenceAuthEnabled
                    ? {
                        enabled: true,
                        login: (credentials, signal) => financeAuth.login(credentials, signal),
                        signup: financeReferenceSignup,
                      }
                    : undefined
                }
              />
            }
          />

          {/* 공개 웹: /:locale (ko|en) — PublicLayout이 locale을 검증한다 */}
          <Route path={LOCALE_BASE} element={<PublicLayout />}>
            <Route index element={<PublicHomePage />} />
            <Route
              path={toRelativeUnder(LOCALE_BASE, PUBLIC_ROUTE_PATHS.features)}
              element={<FeaturesPage />}
            />
            <Route
              path={toRelativeUnder(LOCALE_BASE, PUBLIC_ROUTE_PATHS.learn)}
              element={<LearnPage />}
            />
            <Route path="*" element={<PublicNotFoundPage />} />
          </Route>

          {/* 웹앱/Capacitor: /app/* — SPA. AppShell = 앱 URL 경계 */}
          <Route path={APP_BASE} element={<AppShell />}>
            {/* Adaptive primary navigation 셸 = Review/Journal primary surfaces */}
            <Route element={<LazyTabLayout journalReadPort={activeJournalReadPort} />}>
              <Route index element={<LazyHomePage />} />
              <Route
                path={toRelativeUnder(APP_BASE, APP_ROUTE_PATHS.ask)}
                element={<LazyAskPage />}
              />
              <Route
                path={toRelativeUnder(APP_BASE, APP_ROUTE_PATHS.analysis)}
                element={
                  <LazyDartEarningsPage
                    fetchImpl={referenceAuthEnabled ? financeAuth.fetch : undefined}
                    authAvailable={referenceAuthEnabled}
                  />
                }
              />
              <Route
                path={toRelativeUnder(APP_BASE, APP_ROUTE_PATHS.journalList)}
                element={<LazyJournalListPage />}
              />
              <Route
                path={toRelativeUnder(APP_BASE, APP_ROUTE_PATHS.journalNew)}
                element={
                  <JournalNewAuthRequiredRoute
                    authAvailable={referenceAuthEnabled}
                    createPort={activeJournalCreatePort}
                    createMode={activeCreateMode}
                  />
                }
              />
              <Route
                path={toRelativeUnder(APP_BASE, APP_ROUTE_PATHS.journalDetail)}
                element={<LazyJournalDetailPage />}
              />
              <Route
                path={toRelativeUnder(APP_BASE, APP_ROUTE_PATHS.journalReview)}
                element={
                  <AuthRequiredSurface
                    fallbackCancelTarget={APP_ROUTE_PATHS.appHome}
                    fallbackCancelLabel="auth.entry.cancelReviewStart"
                  >
                    <LazyJournalReviewPage />
                  </AuthRequiredSurface>
                }
              />
            </Route>

            {/* Primary navigation을 상속하지 않는 앱 화면 (AppShell 직속) */}
            <Route
              path={toRelativeUnder(APP_BASE, APP_ROUTE_PATHS.onboarding)}
              element={<LazyOnboardingPage />}
            />
            <Route path="*" element={<LazyNotFoundPage />} />
          </Route>

          {/* 어느 브랜치에도 속하지 않는 최상위 경로: 공개 NotFound로 처리(DEFAULT_LOCALE
        provider를 스스로 소유하는 PublicNotFoundFallback — 여기엔 유효한 URL locale이
        없다) */}
          <Route path="*" element={<PublicNotFoundFallback />} />
        </Routes>
      </AuthPresentationProvider>
    </JournalEditFetchContext.Provider>
  );
}

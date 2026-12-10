import { lazy, Suspense, useCallback, useContext, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Outlet, useLocation } from 'react-router';

import { BottomNavigation, type NavFocusMemory } from '@/components/layout/BottomNavigation';
import { useHeaderNavSlot } from '@/components/layout/HeaderNavSlot';
import { LazyLoadingFallback } from '@/components/layout/LazyLoadingFallback';
import { PageContainer } from '@/components/layout/PageContainer';
import { ScrollSurfaceContext } from '@/components/layout/scrollSurface';
import { useRouteScrollAndFocus } from '@/components/layout/useRouteScrollAndFocus';
import { APP_ROUTE_PATHS, getAppJournalRouteKind } from '@/constants/routes';
import { AuthRequiredSurface } from '@/features/auth/AuthRequiredSurface';
import { JournalReadPortProvider } from '@/features/journal-read/JournalReadPortContext';
import type { JournalReadPort } from '@/features/journal-read/model/journalReadPort';
import {
  BREAKPOINTS,
  MAIN_LANDMARK_ID,
  TOP_NAV_MEDIA_QUERY,
  WIDE_JOURNAL_MEDIA_QUERY,
} from '@/constants/layout';
import { RouteEnterMotion } from '@/components/layout/RouteEnterMotion';
import { routeEnterGroupOf, useRouteEnterKind } from '@/components/layout/routeEnterKind';
import { useMediaQuery } from '@/lib/useMediaQuery';
import { cn } from '@/lib/utils';

const LazyJournalWorkspace = lazy(() =>
  import('@/components/journal/JournalWorkspace').then(({ JournalWorkspace }) => ({
    default: JournalWorkspace,
  })),
);

/** 본문(스크롤 가능)과 하단 탭바(고정)의 스크롤 책임을 분리하는 레이아웃. */
export function TabLayout({ journalReadPort }: { journalReadPort?: JournalReadPort }) {
  // Tablet 이상은 내비가 본문 앞(상단·좌측)에 보이므로 DOM도 내비가 먼저다. Phone은 하단이라 본문이 먼저.
  const navFirst = useMediaQuery(`(min-width: ${BREAKPOINTS.tablet}px)`);
  // 상단 내비 viewport(태블릿 768~1279 세로)에서는 내비를 앱 헤더 안으로 옮겨 한 줄 셸을 만든다.
  const headerNavSlot = useHeaderNavSlot();
  const isTopNav = useMediaQuery(TOP_NAV_MEDIA_QUERY);
  const navHost = isTopNav ? headerNavSlot : null;
  // 내비가 body 앞/뒤로 옮겨 다시 마운트돼도 포커스 위치(탭)를 이어받기 위한 기억.
  const navFocusMemory: NavFocusMemory = useRef(null);
  useEffect(() => {
    // 내비 밖을 포인터로 눌러 포커스가 해제된 경우에는 기억을 버린다.
    const clear = () => {
      navFocusMemory.current = null;
    };
    document.addEventListener('pointerdown', clear, true);
    return () => document.removeEventListener('pointerdown', clear, true);
  }, []);
  const { pathname } = useLocation();
  const isReviewResult = pathname === APP_ROUTE_PATHS.ask;
  const journalRouteKind = getAppJournalRouteKind(pathname);
  const isJournalWorkspace = journalRouteKind === 'list' || journalRouteKind === 'detail';
  const isRetrospectiveWorkspace = journalRouteKind === 'review';
  const isWideJournalViewport = useMediaQuery(WIDE_JOURNAL_MEDIA_QUERY);
  // 넓은 화면의 목록·상세 2열은 JournalWorkspace가 상세 칸만 움직인다. 여기서 전체를 움직이면 목록 칸도 움직이므로 끈다.
  const journalTwoPane = isWideJournalViewport && isJournalWorkspace;
  const routeEnterKind = useRouteEnterKind(pathname);
  const routeEnterGroup = journalTwoPane ? 'journal-two-pane' : routeEnterGroupOf(pathname);
  const mainOwnsScroll = !(
    isWideJournalViewport &&
    (isJournalWorkspace || isRetrospectiveWorkspace)
  );
  const mainRef = useRef<HTMLElement>(null);
  const registerScrollSurface = useContext(ScrollSurfaceContext);
  const attachMain = useCallback(
    (node: HTMLElement | null) => {
      mainRef.current = node;
      const unregister = mainOwnsScroll ? registerScrollSurface?.(node) : undefined;
      return () => {
        mainRef.current = null;
        unregister?.();
      };
    },
    [mainOwnsScroll, registerScrollSurface],
  );
  useRouteScrollAndFocus(mainRef);

  return (
    <JournalReadPortProvider port={journalReadPort}>
      <div className="adaptive-shell-layout flex min-h-0 flex-1 flex-col overflow-hidden lg:flex-row">
        {navHost &&
          createPortal(
            <BottomNavigation focusMemory={navFocusMemory} placement="header" />,
            navHost,
          )}
        {!navHost && navFirst && <BottomNavigation focusMemory={navFocusMemory} />}
        <main
          ref={attachMain}
          id={MAIN_LANDMARK_ID}
          className={cn(
            'adaptive-content-main order-1 min-h-0 min-w-0 flex-1 overflow-x-hidden overflow-y-auto md:order-2',
            // 고정 하단 행동이 포커스·앵커 이동 대상을 가리지 않도록 96px 여유.
            isReviewResult && 'scroll-pb-24',
            isJournalWorkspace && 'journal-workspace-main',
            isRetrospectiveWorkspace && 'retrospective-workspace-main',
          )}
        >
          <PageContainer
            size={isReviewResult ? 'result' : 'reading'}
            className={cn(
              'adaptive-readable-host',
              // 1280 이상 결과 화면은 본문 + 보조 열 폭까지 넓힌다(좁은 상태는 AskPage가 760으로 되돌린다).
              isReviewResult && 'xl:max-w-[1132px]',
              isJournalWorkspace && 'journal-workspace-host',
              isRetrospectiveWorkspace && 'retrospective-workspace-host',
            )}
            data-testid="adaptive-content-host"
          >
            <RouteEnterMotion
              playKey={routeEnterGroup}
              kind={journalTwoPane ? 'none' : routeEnterKind}
            >
              {isJournalWorkspace ? (
                <AuthRequiredSurface
                  fallbackCancelTarget={APP_ROUTE_PATHS.appHome}
                  fallbackCancelLabel="auth.entry.cancelReviewStart"
                >
                  <Suspense fallback={<LazyLoadingFallback />}>
                    <LazyJournalWorkspace />
                  </Suspense>
                </AuthRequiredSurface>
              ) : (
                <Suspense fallback={<LazyLoadingFallback />}>
                  <Outlet />
                </Suspense>
              )}
            </RouteEnterMotion>
          </PageContainer>
        </main>
        {!navHost && !navFirst && <BottomNavigation focusMemory={navFocusMemory} />}
      </div>
    </JournalReadPortProvider>
  );
}

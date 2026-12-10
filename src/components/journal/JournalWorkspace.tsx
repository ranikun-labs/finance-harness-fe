import { useCallback, useMemo, useState } from 'react';
import { matchPath, Outlet, useLocation } from 'react-router';

import { RouteEnterMotion } from '@/components/layout/RouteEnterMotion';
import { useRouteEnterKind } from '@/components/layout/routeEnterKind';
import { useWideScrollSurfaceRef } from '@/components/layout/scrollSurface';
import { WIDE_JOURNAL_MEDIA_QUERY } from '@/constants/layout';
import { APP_ROUTE_PATHS, getAppJournalRouteKind } from '@/constants/routes';
import { useTranslation } from '@/i18n/I18nContext';
import { useMediaQuery } from '@/lib/useMediaQuery';
import { cn } from '@/lib/utils';
import { JournalListPage } from '@/pages/JournalListPage';

/**
 * Shared List | Detail presentation for landscape/tablet-wide surfaces. The route
 * still owns the actual Detail element, so direct links and refreshes remain safe.
 */
export function JournalWorkspace() {
  const { pathname, key } = useLocation();
  const [selectionState, setSelectionState] = useState({ key, available: false });
  const setHasSelectableRecords = useCallback(
    (available: boolean) => setSelectionState({ key, available }),
    [key],
  );
  const outletContext = useMemo(() => ({ setHasSelectableRecords }), [setHasSelectableRecords]);
  const hasSelectableRecords = selectionState.key === key && selectionState.available;
  const { t } = useTranslation();
  const routeKind = getAppJournalRouteKind(pathname);
  const isDetailRoute = routeKind === 'detail';
  const scrollSurfaceRef = useWideScrollSurfaceRef();
  const detailMatch = isDetailRoute
    ? matchPath({ path: APP_ROUTE_PATHS.journalDetail, end: true }, pathname)
    : null;
  const selectedId = detailMatch?.params.id;
  const isTwoPane = useMediaQuery(WIDE_JOURNAL_MEDIA_QUERY);
  const detailMotionKind = useRouteEnterKind(pathname);
  const detailContent = isDetailRoute ? (
    <Outlet />
  ) : hasSelectableRecords ? (
    <div className="flex min-h-full flex-col items-center justify-center gap-3 p-8 text-center">
      <h2 className="type-section-title text-foreground">
        {t('app.journalWorkspace.detailPrompt.heading')}
      </h2>
      <p className="type-supporting text-text-secondary max-w-sm break-keep">
        {t('app.journalWorkspace.detailPrompt.description')}
      </p>
    </div>
  ) : null;

  return (
    <div
      className={cn(
        'journal-workspace',
        isDetailRoute && 'is-detail-route',
        !isDetailRoute && !hasSelectableRecords && 'is-list-only',
      )}
      data-testid="journal-workspace"
    >
      <aside
        ref={isDetailRoute ? undefined : scrollSurfaceRef}
        className="journal-workspace-list-pane min-w-0"
        aria-label={t('app.journalWorkspace.listPaneLabel')}
      >
        {isDetailRoute ? (
          <JournalListPage selectedId={selectedId} />
        ) : (
          <Outlet context={outletContext} />
        )}
      </aside>

      <section
        ref={isDetailRoute ? scrollSurfaceRef : undefined}
        className="journal-workspace-detail-pane min-w-0"
        aria-label={t('app.journalWorkspace.detailPaneLabel')}
      >
        {/* 넓은 화면 2열: 상세 칸 안만 움직인다(목록 칸은 움직이지 않는다). 좁은 화면은 TabLayout이 본문 전체를 감싼다. */}
        {isTwoPane ? (
          <RouteEnterMotion playKey={isDetailRoute ? 'detail' : 'empty'} kind={detailMotionKind}>
            {detailContent}
          </RouteEnterMotion>
        ) : (
          detailContent
        )}
      </section>
    </div>
  );
}

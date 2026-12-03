import { act, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AppRouter } from '@/app/AppRouter';
import { WIDE_JOURNAL_MEDIA_QUERY } from '@/constants/layout';
import {
  APP_ROUTE_PATHS,
  AUTH_ROUTE_PATHS,
  buildAppJournalDetailPath,
  buildAppJournalNewPath,
  buildAppJournalReviewPath,
  buildLocaleHomePath,
} from '@/constants/routes';
import type { JournalReadPort } from '@/features/journal-read/model/journalReadPort';
import { ko } from '@/i18n/messages/ko';
import { JOURNAL_ENTRIES } from '@/mocks/journalEntries';

const selector = '[data-scroll-surface]';
const fixtureId = JOURNAL_ENTRIES[0].id;

function renderAt(path: string, journalReadPort?: JournalReadPort) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AppRouter authPresentation={{ state: 'authenticated' }} journalReadPort={journalReadPort} />
    </MemoryRouter>,
  ).container;
}

function expectScrollSurface(container: HTMLElement, owner: string) {
  const surfaces = container.querySelectorAll(selector);
  expect(surfaces).toHaveLength(1);
  expect(surfaces[0]).toBe(container.querySelector(owner));
  expect(surfaces[0]).toHaveAttribute('data-scroll-surface', '');
}

function findPageHeading(name?: string) {
  return screen.findByRole('heading', { level: 1, name }, { timeout: 4_000 });
}

function stubWideViewport(wide: boolean) {
  const media = Object.assign(new EventTarget(), { matches: wide });
  vi.stubGlobal('matchMedia', (query: string) =>
    query === WIDE_JOURNAL_MEDIA_QUERY
      ? media
      : Object.assign(new EventTarget(), { matches: false }),
  );
  return (matches: boolean) => {
    act(() => {
      media.matches = matches;
      media.dispatchEvent(new Event('change'));
    });
  };
}

describe('app scroll surface', () => {
  afterEach(() => vi.unstubAllGlobals());

  it.each([
    APP_ROUTE_PATHS.appHome,
    APP_ROUTE_PATHS.ask,
    APP_ROUTE_PATHS.journalList,
    APP_ROUTE_PATHS.journalNew,
    buildAppJournalNewPath('investment'),
    buildAppJournalNewPath('study'),
    buildAppJournalDetailPath(fixtureId),
    buildAppJournalReviewPath(fixtureId),
  ])('marks the main scroller on narrow %s', async (path) => {
    const container = renderAt(path);
    await findPageHeading();
    expectScrollSurface(container, 'main');
  });

  it.each([APP_ROUTE_PATHS.onboarding, `${APP_ROUTE_PATHS.appHome}/missing`])(
    'marks the shell host on %s',
    async (path) => {
      const container = renderAt(path);
      await findPageHeading();
      expectScrollSurface(container, '[data-testid="app-shell-host"]');
    },
  );

  it.each([
    [APP_ROUTE_PATHS.journalList, '.journal-workspace-list-pane'],
    [buildAppJournalDetailPath(fixtureId), '.journal-workspace-detail-pane'],
    [buildAppJournalReviewPath(fixtureId), '.retrospective-editor-pane'],
  ])('moves the marker between main and the active pane on %s', async (path, pane) => {
    const resize = stubWideViewport(true);
    const container = renderAt(path);

    await waitFor(() => expectScrollSurface(container, pane), { timeout: 4_000 });
    resize(false);
    expectScrollSurface(container, 'main');
    resize(true);
    expectScrollSurface(container, pane);
  });

  it('marks the shell while a wide retrospective has no pane', async () => {
    const resize = stubWideViewport(true);
    const container = renderAt(buildAppJournalReviewPath('missing'), {
      list: async () => ({ ok: true, data: { items: [], nextCursor: null } }),
      detail: async () => ({ ok: false, error: { code: 'journal_not_found', status: 404 } }),
    });

    expectScrollSurface(container, '[data-testid="app-shell-host"]');
    await findPageHeading(ko.app.journalReview.notFound.heading);
    expectScrollSurface(container, '[data-testid="app-shell-host"]');
    resize(false);
    expectScrollSurface(container, 'main');
  });

  it.each([AUTH_ROUTE_PATHS.entry, buildLocaleHomePath('ko')])(
    'leaves %s without an app scroll marker',
    async (path) => {
      const container = renderAt(path);
      await findPageHeading();
      expect(container.querySelectorAll(selector)).toHaveLength(0);
    },
  );
});

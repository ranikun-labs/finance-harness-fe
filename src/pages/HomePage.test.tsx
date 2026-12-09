import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router';
import { describe, expect, it, vi } from 'vitest';

import { APP_ROUTE_PATHS, AUTH_ROUTE_PATHS } from '@/constants/routes';
import { AuthPresentationProvider } from '@/features/auth/AuthPresentationContext';
import type { AuthPresentationConsumer } from '@/features/auth/authPresentation';
import { JournalReadPortProvider } from '@/features/journal-read/JournalReadPortContext';
import type { JournalListResponse } from '@/features/journal-read/adapter/journalReadResponse';
import type {
  JournalListRequest,
  JournalReadPort,
  JournalReadResult,
} from '@/features/journal-read/model/journalReadPort';
import { I18nProvider } from '@/i18n/I18nContext';
import { en } from '@/i18n/messages/en';
import { ko } from '@/i18n/messages/ko';
import { JOURNAL_ENTRIES, type JournalEntry } from '@/mocks/journalEntries';
import { HomePage } from '@/pages/HomePage';

function LocationProbe() {
  const location = useLocation();
  const state = location.state as { reviewFlow?: string } | null;

  return (
    <>
      <output data-testid="location">
        {location.pathname}
        {location.search}
      </output>
      <output data-testid="location-state">{state?.reviewFlow ?? ''}</output>
    </>
  );
}

const GUEST: AuthPresentationConsumer = { state: 'guest' };

function Tree({
  locale,
  auth,
  port,
}: {
  locale: 'ko' | 'en';
  auth: AuthPresentationConsumer;
  port?: JournalReadPort;
}) {
  return (
    <MemoryRouter initialEntries={[APP_ROUTE_PATHS.appHome]}>
      <I18nProvider locale={locale}>
        <AuthPresentationProvider value={auth}>
          <JournalReadPortProvider port={port}>
            <HomePage />
          </JournalReadPortProvider>
        </AuthPresentationProvider>
        <LocationProbe />
      </I18nProvider>
    </MemoryRouter>
  );
}

function renderPage(locale: 'ko' | 'en' = 'ko', auth: AuthPresentationConsumer = GUEST) {
  return render(<Tree locale={locale} auth={auth} />);
}

describe('HomePage / Review Start', () => {
  it('renders the approved Review Start hierarchy and primary question form', () => {
    renderPage();

    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(
      screen.getByRole('heading', { level: 1, name: ko.app.home.hero.heading }),
    ).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: ko.app.home.question.label })).toHaveAttribute(
      'placeholder',
      ko.app.home.question.placeholder,
    );
    expect(screen.getByRole('button', { name: ko.app.home.question.submit })).toHaveAttribute(
      'type',
      'submit',
    );
    expect(screen.getByRole('heading', { name: ko.app.home.examples.heading })).toBeInTheDocument();
    expect(screen.getByRole('note')).toHaveTextContent(ko.app.home.policyNotice);
    expect(screen.getByText(ko.app.home.question.exampleNotice)).toBeVisible();
  });

  it('blocks whitespace-only review and clears the inline error when typing begins', () => {
    renderPage();

    const question = screen.getByRole('textbox', { name: ko.app.home.question.label });
    fireEvent.change(question, { target: { value: '   ' } });
    fireEvent.submit(
      screen.getByRole('button', { name: ko.app.home.question.submit }).closest('form')!,
    );

    expect(screen.getByRole('alert')).toHaveTextContent(ko.app.home.question.required);
    expect(question).toHaveValue('   ');
    expect(question).toHaveAttribute('aria-invalid', 'true');

    fireEvent.change(question, { target: { value: '실적을 확인하고 싶어요' } });
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(question).toHaveAttribute('aria-invalid', 'false');
  });

  it.each([
    ['Ctrl+Enter', { ctrlKey: true }],
    ['Meta+Enter', { metaKey: true }],
  ] as const)(
    'blocks an empty question with %s and keeps focus semantics',
    (_shortcut, modifiers) => {
      renderPage();

      const question = screen.getByRole('textbox', { name: ko.app.home.question.label });
      question.focus();
      fireEvent.keyDown(question, { key: 'Enter', ...modifiers });

      expect(screen.getByTestId('location').textContent).toBe(APP_ROUTE_PATHS.appHome);
      expect(screen.getByTestId('location-state')).toHaveTextContent('');
      expect(screen.getByRole('alert')).toHaveTextContent(ko.app.home.question.required);
      expect(question).toHaveValue('');
      expect(question).toHaveAttribute('aria-invalid', 'true');
      expect(question).toHaveFocus();
      // 오류 연결 + 도움말 연결을 함께 유지한다(hint + error).
      expect(question).toHaveAttribute(
        'aria-describedby',
        'review-question-hint review-question-error',
      );
      expect(question).toHaveAccessibleDescription(
        new RegExp(`${ko.app.home.question.helper}.*${ko.app.home.question.required}`),
      );
    },
  );

  it.each([
    ['Ctrl+Enter', { ctrlKey: true }],
    ['Meta+Enter', { metaKey: true }],
  ] as const)(
    'blocks a whitespace question with %s and preserves the connected alert',
    (_shortcut, modifiers) => {
      renderPage();

      const question = screen.getByRole('textbox', { name: ko.app.home.question.label });
      fireEvent.change(question, { target: { value: '   ' } });
      question.focus();
      fireEvent.keyDown(question, { key: 'Enter', ...modifiers });

      expect(screen.getByTestId('location').textContent).toBe(APP_ROUTE_PATHS.appHome);
      expect(screen.getByRole('alert')).toHaveTextContent(ko.app.home.question.required);
      expect(question).toHaveValue('   ');
      expect(question).toHaveAttribute('aria-invalid', 'true');
      // 오류 연결 + 도움말 연결을 함께 유지한다(hint + error).
      expect(question).toHaveAttribute(
        'aria-describedby',
        'review-question-hint review-question-error',
      );
      expect(question).toHaveAccessibleDescription(
        new RegExp(`${ko.app.home.question.helper}.*${ko.app.home.question.required}`),
      );
      expect(question).toHaveFocus();
    },
  );

  it.each([
    ['Ctrl+Enter', { ctrlKey: true }],
    ['Meta+Enter', { metaKey: true }],
  ] as const)('starts the loading route with a valid question on %s', (_shortcut, modifiers) => {
    renderPage();

    const question = screen.getByRole('textbox', { name: ko.app.home.question.label });
    fireEvent.change(question, { target: { value: '실적 전망을 확인하고 싶어요' } });
    question.focus();
    fireEvent.keyDown(question, { key: 'Enter', ...modifiers });

    expect(screen.getByTestId('location').textContent).toMatch(/^\/app\/ask\?ref=/);
    expect(screen.getByTestId('location').textContent).not.toContain('q=');
    expect(screen.getByTestId('location-state')).toHaveTextContent('loading');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('renders English labels and preserves the display-only recent journal surface', () => {
    renderPage('en');

    expect(
      screen.getByRole('heading', { level: 1, name: en.app.home.hero.heading }),
    ).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: en.app.home.question.label })).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: en.app.home.recentRecords.heading }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: en.app.home.recentRecords.viewAll })).toHaveAttribute(
      'href',
      APP_ROUTE_PATHS.journalList,
    );
  });

  it('derives the newest two mixed entries without mutating fixture order', () => {
    const originalIds = JOURNAL_ENTRIES.map((entry) => entry.id);
    renderPage();

    const section = screen
      .getByRole('heading', { name: ko.app.home.recentRecords.heading })
      .closest('section')!;
    const items = within(section).getAllByRole('listitem');

    expect(items).toHaveLength(2);
    expect(
      within(items[0]).getByText(ko.app.journalList.subjects.semiconductorCompanyA),
    ).toBeVisible();
    expect(within(items[0]).queryByRole('link')).not.toBeInTheDocument();
    expect(within(items[1]).getByText('월말 리밸런싱')).toBeVisible();
    expect(within(items[1]).queryByRole('link')).not.toBeInTheDocument();
    expect(within(section).getByText(ko.app.home.recentRecords.sampleNotice)).toBeVisible();
    expect(JOURNAL_ENTRIES.map((entry) => entry.id)).toEqual(originalIds);
  });

  it('uses the shared empty state without creating a persistence action', () => {
    const savedEntries = [...JOURNAL_ENTRIES];
    JOURNAL_ENTRIES.length = 0;

    try {
      renderPage();

      expect(screen.getByText(ko.app.home.empty.title)).toBeInTheDocument();
      expect(screen.getByText(ko.app.home.empty.description)).toBeInTheDocument();
      const recentSection = screen
        .getByRole('heading', { name: ko.app.home.recentRecords.heading })
        .closest('section')!;
      expect(
        within(recentSection).getByRole('button', { name: ko.app.home.empty.action }),
      ).toBeInTheDocument();
      expect(screen.queryByRole('link', { name: /기록 작성|저장하기/ })).not.toBeInTheDocument();
    } finally {
      JOURNAL_ENTRIES.push(...savedEntries);
    }
  });

  it('renders long HTML-like fixture text inertly', () => {
    const longEntry: JournalEntry = {
      id: 'home-html-like-entry',
      type: 'study',
      title: `<strong>${'A'.repeat(180)}</strong>`,
      recordedAt: '2026-12-31',
      question: '<script>alert(1)</script>',
      memo: '<img src=x onerror=alert(1)>',
      checkedCount: 0,
      totalCount: 1,
      nextChecks: [{ text: '확인 항목', checked: false }],
    };
    JOURNAL_ENTRIES.push(longEntry);

    try {
      const { container } = renderPage();

      expect(screen.getByText(longEntry.title)).toBeInTheDocument();
      expect(screen.getByText(longEntry.question)).toBeInTheDocument();
      expect(screen.getByText(longEntry.memo)).toBeInTheDocument();
      expect(container.querySelector('script, img')).toBeNull();
    } finally {
      JOURNAL_ENTRIES.pop();
    }
  });

  it('does not expose excluded dashboard or recommendation controls', () => {
    renderPage();

    for (const name of [
      /빠른 질문|시장 체크|관심종목 체크/,
      /Watchlist|관심종목/,
      /오늘의 질문|추천 질문/,
      /실시간|시세|수익률|종목 순위/,
      /투자 추천|매수 추천|매도 추천/,
    ]) {
      expect(screen.queryByRole('heading', { name })).not.toBeInTheDocument();
      expect(screen.queryByRole('link', { name })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name })).not.toBeInTheDocument();
    }
  });
});

type ListItem = JournalListResponse['items'][number];

function listItem(journalId: string, assetName: string): ListItem {
  return {
    journalId,
    type: 'investment',
    occurredAt: '2026-08-12T14:30:15.123',
    timeZone: 'Asia/Seoul',
    assetName,
    action: 'buy',
  } as ListItem;
}

function listResponse(items: ListItem[]): JournalReadResult<JournalListResponse> {
  return { ok: true, data: { items, nextCursor: null } };
}

function unauthorized(): JournalReadResult<JournalListResponse> {
  return { ok: false, error: { code: 'read_failed', status: 401 } };
}

function serverError(): JournalReadResult<JournalListResponse> {
  return { ok: false, error: { code: 'read_failed', status: 500 } };
}

/** 호출마다 pending 목록에 쌓이고, 테스트가 원하는 시점에 응답을 넣는다. */
function controlledPort() {
  const pending: Array<{
    request?: JournalListRequest;
    resolve: (result: JournalReadResult<JournalListResponse>) => void;
  }> = [];
  const port: JournalReadPort = {
    list: vi.fn(
      (request?: JournalListRequest) =>
        new Promise<JournalReadResult<JournalListResponse>>((resolve) => {
          pending.push({ request, resolve });
        }),
    ),
    detail: async () => ({ ok: false as const, error: { code: 'read_failed' as const } }),
  };
  return { port, pending };
}

async function flush() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

async function settle(
  pending: ReturnType<typeof controlledPort>['pending'],
  index: number,
  result: JournalReadResult<JournalListResponse>,
) {
  await waitFor(() => expect(pending[index]).toBeDefined());
  await act(async () => {
    pending[index].resolve(result);
  });
}

function renderTree(
  auth: AuthPresentationConsumer,
  port?: JournalReadPort,
  locale: 'ko' | 'en' = 'ko',
) {
  return render(<Tree locale={locale} auth={auth} port={port} />);
}

describe('HomePage / recent records by auth state (RPL-455)', () => {
  it('guest makes no journal call and example records are display-only', async () => {
    const { port, pending } = controlledPort();
    renderTree(GUEST, port);
    await flush();

    expect(port.list).not.toHaveBeenCalled();
    expect(pending).toHaveLength(0);
    const recordsNotice = screen.getByText(ko.app.home.recentRecords.sampleNotice);
    const recordsSection = recordsNotice.closest('section')!;
    // 섹션 헤더의 "전체 기록 보기"는 기록이 아니므로 기록 목록(ul) 안만 본다.
    const recordList = recordsSection.querySelector('ul')!;
    expect(within(recordList).queryByRole('button')).not.toBeInTheDocument();
    expect(within(recordList).queryByRole('link')).not.toBeInTheDocument();
    const titles = within(recordList).getAllByRole('listitem');
    expect(titles).toHaveLength(2);
    titles.forEach((item) => expect(within(item).queryByRole('link')).not.toBeInTheDocument());
  });

  it.each([
    ['guest', GUEST],
    ['unknown', { state: 'unknown' } as AuthPresentationConsumer],
  ])('keeps example questions as start buttons for %s (RPL-455 F1)', (_label, auth) => {
    renderTree(auth);
    const example = ko.app.home.examples.items.etf;
    fireEvent.click(screen.getByRole('button', { name: example }));

    expect(screen.getByTestId('location').textContent).toMatch(/^\/app\/ask\?ref=/);
    expect(screen.getByTestId('location-state')).toHaveTextContent('loading');
  });

  it('keeps example questions as start buttons for an authenticated user (RPL-455 F1)', async () => {
    const { port, pending } = controlledPort();
    renderTree({ state: 'authenticated', generation: 1 }, port);
    await waitFor(() => expect(pending).toHaveLength(1));

    fireEvent.click(screen.getByRole('button', { name: ko.app.home.examples.items.loss }));
    expect(screen.getByTestId('location').textContent).toMatch(/^\/app\/ask\?ref=/);
    expect(screen.getByTestId('location-state')).toHaveTextContent('loading');
  });

  it('shows at most two personal records in server order with limit 2', async () => {
    const { port, pending } = controlledPort();
    const { container } = renderTree({ state: 'authenticated', generation: 1 }, port);

    await settle(
      pending,
      0,
      listResponse([
        listItem('j-1', 'ASSET-ONE'),
        listItem('j-2', 'ASSET-TWO'),
        listItem('j-3', 'ASSET-THREE'),
      ]),
    );

    expect(pending[0].request?.limit).toBe(2);
    const rows = Array.from(container.querySelectorAll('[data-journal-id]'));
    expect(rows.map((row) => row.getAttribute('data-journal-id'))).toEqual(['j-1', 'j-2']);
    expect(screen.queryByText('ASSET-THREE')).not.toBeInTheDocument();
    expect(screen.queryByText(ko.app.home.recentRecords.sampleNotice)).not.toBeInTheDocument();
  });

  it('shows a loading state without example or personal data first', async () => {
    const { port, pending } = controlledPort();
    renderTree({ state: 'authenticated', generation: 1 }, port);
    await flush();

    expect(screen.getByText(ko.app.journalList.loading.title)).toBeInTheDocument();
    expect(screen.queryByText(ko.app.home.recentRecords.sampleNotice)).not.toBeInTheDocument();
    expect(screen.queryByText(ko.app.home.empty.title)).not.toBeInTheDocument();
    expect(pending).toHaveLength(1);
  });

  it('shows the empty state and the CTA focuses the question input without an error', async () => {
    const { port, pending } = controlledPort();
    renderTree({ state: 'authenticated', generation: 1 }, port);
    await settle(pending, 0, listResponse([]));

    expect(screen.getByText(ko.app.home.empty.title)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: ko.app.home.empty.action }));

    expect(screen.getByRole('textbox', { name: ko.app.home.question.label })).toHaveFocus();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: ko.app.home.question.label })).toHaveAttribute(
      'aria-invalid',
      'false',
    );
  });

  it('shows a distinct error state with retry that re-requests', async () => {
    const { port, pending } = controlledPort();
    renderTree({ state: 'authenticated', generation: 1 }, port);
    await settle(pending, 0, serverError());

    expect(screen.getByRole('alert')).toHaveTextContent(ko.app.journalList.error.title);
    expect(screen.queryByText(ko.app.home.empty.title)).not.toBeInTheDocument();
    expect(screen.queryByText(ko.app.home.recentRecords.sampleNotice)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: ko.app.journalList.error.retry }));
    await waitFor(() => expect(pending).toHaveLength(2));
    await settle(pending, 1, listResponse([listItem('j-9', 'RETRIED')]));
    expect(screen.getByText('RETRIED')).toBeInTheDocument();
  });

  it('shows an auth-required state on 401, never examples or an empty state', async () => {
    const { port, pending } = controlledPort();
    renderTree({ state: 'authenticated', generation: 1 }, port);
    await settle(pending, 0, unauthorized());

    expect(screen.getByText(ko.app.journalList.signInRequired.title)).toBeInTheDocument();
    expect(screen.queryByText(ko.app.journalList.error.title)).not.toBeInTheDocument();
    expect(screen.queryByText(ko.app.home.empty.title)).not.toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: ko.app.journalList.signInRequired.action }),
    ).toHaveAttribute('href', AUTH_ROUTE_PATHS.entry);
  });

  it('shows the guest display with no personal call when auth is unknown (reference auth disabled)', async () => {
    const { port, pending } = controlledPort();
    renderTree({ state: 'unknown' }, port);
    await flush();

    expect(port.list).not.toHaveBeenCalled();
    expect(pending).toHaveLength(0);
    expect(screen.getByText(ko.app.home.recentRecords.sampleNotice)).toBeInTheDocument();
    expect(screen.getByText(ko.app.home.examples.items.etf)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: ko.app.home.recentRecords.viewAll })).toHaveAttribute(
      'href',
      APP_ROUTE_PATHS.journalList,
    );
    expect(screen.queryByText(ko.app.journalList.loading.title)).not.toBeInTheDocument();
    expect(screen.queryByText('ASSET-A')).not.toBeInTheDocument();
  });

  it('drops generation A records on switch and ignores a late A response for B', async () => {
    const { port, pending } = controlledPort();
    const view = renderTree({ state: 'authenticated', generation: 1 }, port);
    await waitFor(() => expect(pending).toHaveLength(1));

    view.rerender(
      <Tree locale="ko" auth={{ state: 'authenticated', generation: 2 }} port={port} />,
    );
    await waitFor(() => expect(pending).toHaveLength(2));

    await act(async () => {
      pending[0].resolve(listResponse([listItem('a-1', 'ASSET-A')]));
    });
    expect(screen.queryByText('ASSET-A')).not.toBeInTheDocument();
    expect(screen.getByText(ko.app.journalList.loading.title)).toBeInTheDocument();

    await settle(pending, 1, listResponse([listItem('b-1', 'ASSET-B')]));
    expect(screen.getByText('ASSET-B')).toBeInTheDocument();
    expect(screen.queryByText('ASSET-A')).not.toBeInTheDocument();
  });

  it('keeps a late previous-generation 401 from changing the current view or auth', async () => {
    const { port, pending } = controlledPort();
    const view = renderTree({ state: 'authenticated', generation: 1 }, port);
    await waitFor(() => expect(pending).toHaveLength(1));

    view.rerender(
      <Tree locale="ko" auth={{ state: 'authenticated', generation: 2 }} port={port} />,
    );
    await waitFor(() => expect(pending).toHaveLength(2));

    await act(async () => {
      pending[0].resolve(unauthorized());
    });
    expect(screen.queryByText(ko.app.journalList.signInRequired.title)).not.toBeInTheDocument();
    expect(screen.getByText(ko.app.journalList.loading.title)).toBeInTheDocument();

    await settle(pending, 1, listResponse([listItem('b-1', 'ASSET-B')]));
    expect(screen.getByText('ASSET-B')).toBeInTheDocument();
  });

  it('handles login, logout and re-login without carrying records across accounts', async () => {
    const { port, pending } = controlledPort();
    const view = renderTree({ state: 'authenticated', generation: 1 }, port);
    await settle(pending, 0, listResponse([listItem('a-1', 'ASSET-A')]));
    expect(screen.getByText('ASSET-A')).toBeInTheDocument();

    view.rerender(<Tree locale="ko" auth={GUEST} port={port} />);
    expect(screen.queryByText('ASSET-A')).not.toBeInTheDocument();
    expect(screen.getByText(ko.app.home.recentRecords.sampleNotice)).toBeInTheDocument();

    view.rerender(
      <Tree locale="ko" auth={{ state: 'authenticated', generation: 3 }} port={port} />,
    );
    await waitFor(() => expect(pending).toHaveLength(2));
    await settle(pending, 1, listResponse([listItem('b-1', 'ASSET-B')]));
    expect(screen.getByText('ASSET-B')).toBeInTheDocument();
    expect(screen.queryByText('ASSET-A')).not.toBeInTheDocument();
  });

  it('shows auth-required without example records when the session expires mid-view', async () => {
    const { port, pending } = controlledPort();
    const view = renderTree({ state: 'authenticated', generation: 1 }, port);
    await waitFor(() => expect(pending).toHaveLength(1));

    // 실제 순서: 세션 무효화로 guest가 먼저 커밋되고, 그 뒤 401 결과가 도착한다.
    // 명시 로그아웃 뒤 늦은 gen1 401과 같은 모양이며, 이 경우 인증 필요 상태를 보이는 것이 알려진 한계다.
    view.rerender(<Tree locale="ko" auth={GUEST} port={port} />);
    await act(async () => {
      pending[0].resolve(unauthorized());
    });

    expect(screen.getByText(ko.app.journalList.signInRequired.title)).toBeInTheDocument();
    expect(screen.queryByText(ko.app.home.recentRecords.sampleNotice)).not.toBeInTheDocument();
    expect(screen.queryByText('ASSET-A')).not.toBeInTheDocument();
  });

  it.each(['Enter', ' '])(
    'authenticated 0-record CTA is a native button and focuses the question input on %j (RPL-455 keyboard)',
    async (key) => {
      const { port, pending } = controlledPort();
      renderTree({ state: 'authenticated', generation: 1 }, port);
      await settle(pending, 0, listResponse([]));

      const cta = screen.getByRole('button', { name: ko.app.home.empty.action });
      expect(cta.tagName).toBe('BUTTON');
      expect(cta).toHaveAttribute('type', 'button');
      cta.focus();
      expect(cta).toHaveFocus();
      // jsdom은 keydown으로 native button의 click을 합성하지 않는다. 브라우저가 Enter/Space에서 내는 click을 함께 발생시켜 활성화를 모사한다.
      fireEvent.keyDown(cta, { key });
      fireEvent.click(cta);

      const question = screen.getByRole('textbox', { name: ko.app.home.question.label });
      expect(question).toHaveFocus();
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    },
  );

  it.each(['Enter', ' '])(
    'guest empty-example CTA is a native button and focuses the question input on %j (RPL-455 keyboard)',
    (key) => {
      const savedEntries = [...JOURNAL_ENTRIES];
      JOURNAL_ENTRIES.length = 0;
      try {
        renderTree(GUEST);
        const cta = screen.getByRole('button', { name: ko.app.home.empty.action });
        expect(cta.tagName).toBe('BUTTON');
        cta.focus();
        fireEvent.keyDown(cta, { key });
        fireEvent.click(cta);

        expect(screen.getByRole('textbox', { name: ko.app.home.question.label })).toHaveFocus();
      } finally {
        JOURNAL_ENTRIES.push(...savedEntries);
      }
    },
  );

  it('keeps the question flow unchanged for logged-in users', async () => {
    const { port, pending } = controlledPort();
    renderTree({ state: 'authenticated', generation: 1 }, port);
    await settle(pending, 0, listResponse([]));

    const question = screen.getByRole('textbox', { name: ko.app.home.question.label });
    fireEvent.change(question, { target: { value: '실적을 확인하고 싶어요' } });
    fireEvent.keyDown(question, { key: 'Enter', ctrlKey: true });

    expect(screen.getByTestId('location').textContent).toMatch(/^\/app\/ask\?ref=/);
    expect(screen.getByTestId('location-state')).toHaveTextContent('loading');
  });
});

describe('HomePage / recent records decoration (RPL-445)', () => {
  it('shows exactly one aria-hidden decoration in the logged-in empty state', async () => {
    const { port, pending } = controlledPort();
    const { container } = renderTree({ state: 'authenticated', generation: 1 }, port);
    await settle(pending, 0, listResponse([]));

    const decor = container.querySelectorAll('[data-ds-decor]');
    expect(decor).toHaveLength(1);
    const svg = decor[0].querySelector('svg')!;
    expect(svg).toHaveAttribute('aria-hidden', 'true');
    expect(svg).toHaveAttribute('focusable', 'false');
    expect(decor[0].closest('[data-ds-state="empty"]')).not.toBeNull();
    expect(screen.getByText(ko.app.home.empty.title)).toBeInTheDocument();
  });

  it('shows no decoration for guest, guest-empty, loading, error, 401, or records states', async () => {
    // 게스트 예시 기록
    const guest = renderTree(GUEST);
    expect(guest.container.querySelectorAll('[data-ds-decor]')).toHaveLength(0);
    guest.unmount();

    // 게스트 기록 0건(표시 전용 예시가 없는 경우)도 장식 대상이 아니다.
    const savedEntries = [...JOURNAL_ENTRIES];
    JOURNAL_ENTRIES.length = 0;
    try {
      const guestEmpty = renderTree(GUEST);
      expect(screen.getByText(ko.app.home.empty.title)).toBeInTheDocument();
      expect(guestEmpty.container.querySelectorAll('[data-ds-decor]')).toHaveLength(0);
      guestEmpty.unmount();
    } finally {
      JOURNAL_ENTRIES.push(...savedEntries);
    }

    const loading = controlledPort();
    const loadingTree = renderTree({ state: 'authenticated', generation: 1 }, loading.port);
    await flush();
    expect(loadingTree.container.querySelectorAll('[data-ds-decor]')).toHaveLength(0);
    loadingTree.unmount();

    const failed = controlledPort();
    const failedTree = renderTree({ state: 'authenticated', generation: 1 }, failed.port);
    await settle(failed.pending, 0, serverError());
    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(failedTree.container.querySelectorAll('[data-ds-decor]')).toHaveLength(0);
    failedTree.unmount();

    const expired = controlledPort();
    const expiredTree = renderTree({ state: 'authenticated', generation: 1 }, expired.port);
    await settle(expired.pending, 0, unauthorized());
    expect(screen.getByText(ko.app.journalList.signInRequired.title)).toBeInTheDocument();
    expect(expiredTree.container.querySelectorAll('[data-ds-decor]')).toHaveLength(0);
    expiredTree.unmount();

    const withRecords = controlledPort();
    const recordsTree = renderTree({ state: 'authenticated', generation: 1 }, withRecords.port);
    await settle(withRecords.pending, 0, listResponse([listItem('j-1', 'ASSET-ONE')]));
    expect(recordsTree.container.querySelectorAll('[data-ds-decor]')).toHaveLength(0);
  });
});

import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router';
import { describe, expect, it, vi } from 'vitest';

import { APP_ROUTE_PATHS, AUTH_ROUTE_PATHS, buildAppJournalNewPath } from '@/constants/routes';
import type { AuthPresentationDriver, AuthResumeIntent } from '@/features/auth/authPresentation';
import { I18nProvider } from '@/i18n/I18nContext';
import { en } from '@/i18n/messages/en';
import { ko } from '@/i18n/messages/ko';
import { SAMPLE_DECISION_CONTEXT } from '@/mocks/decisionContext';
import type { ReviewJournalHandoff } from '@/mocks/reviewResult';
import { FinanceReferenceAuthError } from '@/features/auth/financeReferenceAuth';
import { AuthEntryPage } from '@/pages/AuthEntryPage';
import { JournalNewPage } from '@/pages/JournalNewPage';

function ReviewDestination() {
  const location = useLocation();
  return (
    <output data-testid="review-return">
      {location.pathname + location.search + location.hash}
    </output>
  );
}

function renderAuth(intent?: AuthResumeIntent, driver?: AuthPresentationDriver) {
  return render(
    <MemoryRouter
      initialEntries={[
        {
          pathname: AUTH_ROUTE_PATHS.entry,
          state: { authResumeIntent: intent },
        },
      ]}
    >
      <I18nProvider locale="ko">
        <Routes>
          <Route path={AUTH_ROUTE_PATHS.entry} element={<AuthEntryPage driver={driver} />} />
          <Route path={APP_ROUTE_PATHS.ask} element={<ReviewDestination />} />
          <Route path={APP_ROUTE_PATHS.journalNew} element={<JournalNewPage />} />
        </Routes>
      </I18nProvider>
    </MemoryRouter>,
  );
}

it('returns to the journal list after successful sign-in from the list', async () => {
  const driver: AuthPresentationDriver = { resolve: vi.fn().mockResolvedValue('authenticated') };
  render(
    <MemoryRouter
      initialEntries={[{ pathname: AUTH_ROUTE_PATHS.entry, state: { resumeJournalList: true } }]}
    >
      <I18nProvider locale="ko">
        <Routes>
          <Route path={AUTH_ROUTE_PATHS.entry} element={<AuthEntryPage driver={driver} />} />
          <Route path={APP_ROUTE_PATHS.journalList} element={<ReviewDestination />} />
        </Routes>
      </I18nProvider>
    </MemoryRouter>,
  );

  fireEvent.click(screen.getByRole('button', { name: ko.auth.entry.providerAction }));
  expect(await screen.findByTestId('review-return')).toHaveTextContent(APP_ROUTE_PATHS.journalList);
});

function createReviewIntent(kind: 'investment' | 'study' = 'investment'): AuthResumeIntent {
  const reviewHandoff: ReviewJournalHandoff =
    kind === 'investment'
      ? {
          kind,
          originalQuestion: '부분 검토를 이어갈까요?',
          returnTarget: '/app/ask?q=%EB%B6%80%EB%B6%84&fixture=partial#result',
        }
      : {
          kind,
          originalQuestion: '무엇을 더 확인할까요?',
          returnTarget: '/app/ask?q=%ED%95%99%EC%8A%B5&fixture=partial',
          learningDraft: {
            title: '무엇을 더 확인할까요?',
            keyContent: '화면에 표시된 안내',
            openQuestions: ['더 확인할 질문'],
          },
        };

  return {
    targetRoute: buildAppJournalNewPath(kind),
    recordType: kind,
    returnTarget: reviewHandoff.returnTarget,
    reviewHandoff,
    ...(kind === 'investment'
      ? { decisionContext: SAMPLE_DECISION_CONTEXT, decisionContextEnabled: true }
      : {}),
  };
}

describe('AuthEntryPage presentation seam', () => {
  it('shows the learning note purpose in Korean', () => {
    renderAuth(createReviewIntent('study'));
    expect(screen.getByRole('heading', { name: ko.auth.entry.studyHeading })).toBeInTheDocument();
  });

  it('shows the record purpose in English', () => {
    render(
      <MemoryRouter
        initialEntries={[
          {
            pathname: AUTH_ROUTE_PATHS.entry,
            state: { authResumeIntent: createReviewIntent('study') },
          },
        ]}
      >
        <I18nProvider locale="en">
          <AuthEntryPage />
        </I18nProvider>
      </MemoryRouter>,
    );
    expect(screen.getByRole('heading', { name: en.auth.entry.studyHeading })).toBeInTheDocument();
  });

  it('is a provider-neutral public surface without a primary signup journey', () => {
    renderAuth(createReviewIntent());

    expect(
      screen.getByRole('heading', { level: 1, name: ko.auth.entry.investmentHeading }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: ko.auth.entry.providerAction }),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /signup|회원가입/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(ko.auth.entry.unavailable);
  });

  it('does not manufacture success when no explicit driver is provided', () => {
    renderAuth(createReviewIntent('study'));

    expect(
      screen.queryByRole('button', { name: ko.auth.entry.providerAction }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(ko.auth.entry.unavailable);
    expect(screen.getByTestId('auth-entry')).toBeInTheDocument();
    expect(screen.queryByLabelText('무엇을 배웠나요?')).not.toBeInTheDocument();
  });

  it('does not invent a destination when an explicit driver has no resume intent', async () => {
    const driver: AuthPresentationDriver = {
      resolve: vi.fn().mockResolvedValue('authenticated'),
    };
    renderAuth(undefined, driver);

    fireEvent.click(screen.getByRole('button', { name: ko.auth.entry.providerAction }));

    await waitFor(() => expect(screen.getByRole('alert')).toBeInTheDocument());
    expect(screen.getByTestId('auth-entry')).toBeInTheDocument();
  });

  it('cancels back to the exact originating Partial Review target', () => {
    const intent = createReviewIntent();
    renderAuth(intent);

    fireEvent.click(screen.getByRole('button', { name: ko.auth.entry.cancel }));

    expect(screen.getByTestId('review-return')).toHaveTextContent(
      '/app/ask?fixture=partial#result',
    );
  });

  it('uses Journal Entry Choice as the no-intent cancel destination', () => {
    renderAuth();

    fireEvent.click(screen.getByRole('button', { name: ko.auth.entry.cancelEntry }));

    expect(
      screen.getByRole('heading', { name: ko.app.journalNew.entryChoice.heading }),
    ).toBeInTheDocument();
  });

  it('presents explicit failure, retry, and then resumes the selected Learning Note intent', async () => {
    const intent = createReviewIntent('study');
    const driver: AuthPresentationDriver = {
      resolve: vi
        .fn<() => Promise<'guest' | 'authenticated'>>()
        .mockResolvedValueOnce('guest')
        .mockResolvedValueOnce('authenticated'),
    };
    renderAuth(intent, driver);

    fireEvent.click(screen.getByRole('button', { name: ko.auth.entry.providerAction }));
    expect(screen.getByRole('status', { name: ko.auth.entry.loading })).toBeInTheDocument();

    await waitFor(() => expect(screen.getByRole('alert')).toBeInTheDocument());
    expect(screen.getByText(ko.auth.entry.failureDescription)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: ko.auth.entry.retry }));
    await waitFor(() =>
      expect(screen.getByRole('heading', { name: ko.app.journalNew.study })).toBeInTheDocument(),
    );
    expect(screen.getByLabelText('무엇을 배웠나요?')).toHaveValue(
      intent.reviewHandoff?.learningDraft?.title,
    );
    expect(screen.getByText(ko.auth.entry.resumeNotice)).toBeInTheDocument();
  });

  it('explains a direct entry failure and focuses the editor after retry', async () => {
    const intent: AuthResumeIntent = {
      targetRoute: buildAppJournalNewPath('investment'),
      recordType: 'investment',
      returnTarget: APP_ROUTE_PATHS.journalNew,
    };
    const driver: AuthPresentationDriver = {
      resolve: vi.fn().mockResolvedValueOnce('guest').mockResolvedValueOnce('authenticated'),
    };
    renderAuth(intent, driver);
    fireEvent.click(screen.getByRole('button', { name: ko.auth.entry.providerAction }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      ko.auth.entry.directFailureDescription,
    );
    fireEvent.click(screen.getByRole('button', { name: ko.auth.entry.retry }));
    const heading = await screen.findByRole('heading', { name: ko.app.journalNew.investment });
    await waitFor(() => expect(heading).toHaveFocus());
    expect(screen.queryByText(ko.auth.entry.resumeNotice)).not.toBeInTheDocument();
  });

  it('resumes an investment Editor with Decision Context ON and focuses its heading only for explicit auth', async () => {
    const intent = createReviewIntent();
    const driver: AuthPresentationDriver = {
      resolve: vi.fn().mockResolvedValue('authenticated'),
    };
    renderAuth(intent, driver);

    fireEvent.click(screen.getByRole('button', { name: ko.auth.entry.providerAction }));
    await waitFor(() =>
      expect(
        screen.getByRole('heading', { name: ko.app.journalNew.investment }),
      ).toBeInTheDocument(),
    );

    const panel = screen.getByTestId('decision-context-capture');
    expect(within(panel).getByRole('switch')).toHaveAttribute('aria-checked', 'true');
    // 포커스 이동은 제목 렌더 이후 effect에서 일어나므로, 부하가 있는 CI에서도 안정적이도록 기다린다.
    await waitFor(() =>
      expect(document.activeElement).toBe(
        screen.getByRole('heading', { name: ko.app.journalNew.investment }),
      ),
    );
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
  });
});

describe('AuthEntryPage DEV reference screens', () => {
  type ReferenceOptions = {
    signup?: (credentials: { email: string; password: string }) => Promise<void>;
    login?: () => Promise<void>;
    withSignup?: boolean;
  };

  // 로그인과 가입은 서로 다른 route다. 실제 라우터처럼 두 경로를 모두 등록해 화면 이동을 검증한다.
  function renderReference(initial: 'login' | 'signup', options: ReferenceOptions = {}) {
    const login = options.login ?? vi.fn().mockResolvedValue(undefined);
    const signup =
      options.withSignup === false
        ? undefined
        : (options.signup ?? vi.fn().mockResolvedValue(undefined));
    const reference = { enabled: true, login, signup };
    const path = initial === 'login' ? AUTH_ROUTE_PATHS.login : AUTH_ROUTE_PATHS.signup;
    return render(
      <MemoryRouter initialEntries={[path]}>
        <I18nProvider locale="ko">
          <Routes>
            <Route
              path={AUTH_ROUTE_PATHS.login}
              element={
                <AuthEntryPage key="login" screen="login" financeReferenceAuth={reference} />
              }
            />
            <Route
              path={AUTH_ROUTE_PATHS.signup}
              element={
                <AuthEntryPage key="signup" screen="signup" financeReferenceAuth={reference} />
              }
            />
          </Routes>
        </I18nProvider>
      </MemoryRouter>,
    );
  }

  it('renders login as its own screen with an email field and a link to signup', () => {
    renderReference('login');

    expect(
      screen.getByRole('heading', { level: 1, name: ko.auth.entry.loginHeading }),
    ).toBeInTheDocument();
    const email = screen.getByLabelText(ko.auth.entry.referenceUserId);
    expect(email).toHaveAttribute('type', 'email');
    expect(email).toHaveAttribute('autocomplete', 'username');
    expect(screen.getByLabelText(ko.auth.entry.referencePassword)).toHaveAttribute(
      'autocomplete',
      'current-password',
    );
    expect(screen.getByTestId('finance-reference-login')).toHaveTextContent(
      ko.auth.entry.referenceAction,
    );
    expect(screen.queryByTestId('finance-reference-signup')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: ko.auth.entry.goSignup })).toHaveAttribute(
      'href',
      AUTH_ROUTE_PATHS.signup,
    );
  });

  it('removes internal reference copy and keeps a single test badge', () => {
    const { container } = renderReference('login');
    const text = container.textContent ?? '';
    for (const banned of [
      '비운영',
      '합성',
      '참조',
      'DEV',
      '기록 유형 선택',
      '계속할 화면을 선택하면',
    ]) {
      expect(text).not.toContain(banned);
    }
    expect(screen.getAllByText(ko.auth.entry.testBadge)).toHaveLength(1);
  });

  it('renders signup as its own screen with the password rule visible before typing', () => {
    renderReference('signup');

    expect(
      screen.getByRole('heading', { level: 1, name: ko.auth.entry.signupHeading }),
    ).toBeInTheDocument();
    expect(screen.queryByTestId('finance-reference-login')).not.toBeInTheDocument();
    const password = screen.getByLabelText(ko.auth.entry.signupPassword);
    expect(password).toHaveAttribute('autocomplete', 'new-password');
    expect(password).toHaveAccessibleDescription(ko.auth.entry.signupPasswordRule);
    expect(screen.getByRole('link', { name: ko.auth.entry.goLogin })).toHaveAttribute(
      'href',
      AUTH_ROUTE_PATHS.login,
    );
  });

  it('toggles password visibility with aria-pressed on both screens', () => {
    const first = renderReference('login');
    const toggle = screen.getByRole('button', { name: ko.auth.entry.showPassword });
    const password = screen.getByLabelText(ko.auth.entry.referencePassword);
    expect(password).toHaveAttribute('type', 'password');
    expect(toggle).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(toggle);
    expect(password).toHaveAttribute('type', 'text');
    expect(toggle).toHaveAttribute('aria-pressed', 'true');
    first.unmount();

    renderReference('signup');
    const signupToggle = screen.getByRole('button', { name: ko.auth.entry.showPassword });
    fireEvent.click(signupToggle);
    expect(screen.getByLabelText(ko.auth.entry.signupPassword)).toHaveAttribute('type', 'text');
    expect(signupToggle).toHaveAttribute('aria-pressed', 'true');
  });

  it('hides the signup link while keeping password login when no signup handler is supplied', () => {
    renderReference('login', { withSignup: false });
    expect(screen.getByTestId('finance-reference-login')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: ko.auth.entry.goSignup })).not.toBeInTheDocument();
  });

  it('shows an unavailable status instead of a signup form when no signup handler is supplied', () => {
    renderReference('signup', { withSignup: false });
    expect(screen.queryByTestId('finance-reference-signup')).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(ko.auth.entry.unavailable);
  });

  it('creates an account, then opens login with the new email prefilled and nothing signed in', async () => {
    const signup = vi.fn().mockResolvedValue(undefined);
    const login = vi.fn().mockResolvedValue(undefined);
    renderReference('signup', { signup, login });

    const signupForm = screen.getByTestId('finance-reference-signup');
    fireEvent.change(within(signupForm).getByLabelText(ko.auth.entry.signupEmail), {
      target: { value: 'dev.account@example.test' },
    });
    fireEvent.change(within(signupForm).getByLabelText(ko.auth.entry.signupPassword), {
      target: { value: 'devpass2026' },
    });
    fireEvent.click(screen.getByTestId('finance-reference-signup-submit'));

    expect(await screen.findByTestId('finance-reference-signup-done')).toHaveTextContent(
      ko.auth.entry.signupDone,
    );
    expect(
      screen.getByRole('heading', { level: 1, name: ko.auth.entry.loginHeading }),
    ).toBeInTheDocument();
    expect(signup).toHaveBeenCalledWith(
      { email: 'dev.account@example.test', password: 'devpass2026' },
      expect.any(AbortSignal),
    );
    expect(login).not.toHaveBeenCalled();
    expect(screen.getByLabelText(ko.auth.entry.referenceUserId)).toHaveValue(
      'dev.account@example.test',
    );
    expect(screen.getByLabelText(ko.auth.entry.referencePassword)).toHaveValue('');
  });

  it('reports a signup request as received, never as a confirmed account (server answers 202 for new and duplicate)', async () => {
    // 서버는 신규·중복 가입 모두 202를 돌려준다. 완료를 확정하는 문구는 거짓 성공이다.
    const signup = vi.fn().mockResolvedValue(undefined);
    renderReference('signup', { signup });

    const signupForm = screen.getByTestId('finance-reference-signup');
    fireEvent.change(within(signupForm).getByLabelText(ko.auth.entry.signupEmail), {
      target: { value: 'maybe-dup@example.test' },
    });
    fireEvent.change(within(signupForm).getByLabelText(ko.auth.entry.signupPassword), {
      target: { value: 'devpass2026' },
    });
    fireEvent.click(screen.getByTestId('finance-reference-signup-submit'));

    const done = await screen.findByTestId('finance-reference-signup-done');
    expect(done).toHaveTextContent('가입을 접수했어요. 로그인해 주세요.');
    expect(done.textContent ?? '').not.toMatch(/완료|끝났어요|만들었어요|생성했어요/);
  });

  it('logs in with the email typed into the login ID field', async () => {
    const login = vi.fn().mockResolvedValue(undefined);
    renderReference('login', { login });

    fireEvent.change(screen.getByLabelText(ko.auth.entry.referenceUserId), {
      target: { value: 'user@example.test' },
    });
    fireEvent.change(screen.getByLabelText(ko.auth.entry.referencePassword), {
      target: { value: 'devpass2026' },
    });
    fireEvent.click(screen.getByTestId('finance-reference-login'));

    await waitFor(() =>
      expect(login).toHaveBeenCalledWith(
        { userId: 'user@example.test', password: 'devpass2026' },
        expect.any(AbortSignal),
      ),
    );
  });

  it('rejects a password over 72 bytes before calling signup and clears the field', async () => {
    const signup = vi.fn().mockResolvedValue(undefined);
    renderReference('signup', { signup });

    const signupForm = screen.getByTestId('finance-reference-signup');
    fireEvent.change(within(signupForm).getByLabelText(ko.auth.entry.signupEmail), {
      target: { value: 'long@example.test' },
    });
    // 25 Hangul syllables = 75 UTF-8 bytes: over the 72-byte ceiling even though it is under 72 chars.
    const signupPassword = within(signupForm).getByLabelText(ko.auth.entry.signupPassword);
    fireEvent.change(signupPassword, { target: { value: '가'.repeat(25) } });
    fireEvent.click(screen.getByTestId('finance-reference-signup-submit'));

    await waitFor(() =>
      expect(screen.getByTestId('finance-reference-signup-message')).toHaveTextContent(
        ko.auth.entry.signupTooLong,
      ),
    );
    expect(signup).not.toHaveBeenCalled();
    expect(signupPassword).toHaveValue('');
  });

  it('shows the rate-limit message on 429, keeps the email, and clears the password field', async () => {
    const signup = vi.fn().mockRejectedValue(new FinanceReferenceAuthError('rate_limited'));
    renderReference('signup', { signup });

    const signupForm = screen.getByTestId('finance-reference-signup');
    fireEvent.change(within(signupForm).getByLabelText(ko.auth.entry.signupEmail), {
      target: { value: 'dup@example.test' },
    });
    const signupPassword = within(signupForm).getByLabelText(ko.auth.entry.signupPassword);
    fireEvent.change(signupPassword, { target: { value: 'devpass2026' } });
    fireEvent.click(screen.getByTestId('finance-reference-signup-submit'));

    await waitFor(() =>
      expect(screen.getByTestId('finance-reference-signup-message')).toHaveTextContent(
        ko.auth.entry.signupRateLimited,
      ),
    );
    expect(screen.getByTestId('finance-reference-signup-message')).toHaveAttribute('role', 'alert');
    expect(within(signupForm).getByLabelText(ko.auth.entry.signupEmail)).toHaveValue(
      'dup@example.test',
    );
    expect(signupPassword).toHaveValue('');
  });

  it('maps validation and unavailable failures to their own copy', async () => {
    const signup = vi
      .fn()
      .mockRejectedValueOnce(new FinanceReferenceAuthError('invalid_request'))
      .mockRejectedValueOnce(new FinanceReferenceAuthError('unavailable'));
    renderReference('signup', { signup });

    const signupForm = screen.getByTestId('finance-reference-signup');
    fireEvent.change(within(signupForm).getByLabelText(ko.auth.entry.signupEmail), {
      target: { value: 'a@b.test' },
    });
    fireEvent.change(within(signupForm).getByLabelText(ko.auth.entry.signupPassword), {
      target: { value: 'short' },
    });
    fireEvent.click(screen.getByTestId('finance-reference-signup-submit'));
    await waitFor(() =>
      expect(screen.getByTestId('finance-reference-signup-message')).toHaveTextContent(
        ko.auth.entry.signupInvalid,
      ),
    );

    fireEvent.change(within(signupForm).getByLabelText(ko.auth.entry.signupPassword), {
      target: { value: 'devpass2026' },
    });
    fireEvent.click(screen.getByTestId('finance-reference-signup-submit'));
    await waitFor(() =>
      expect(screen.getByTestId('finance-reference-signup-message')).toHaveTextContent(
        ko.auth.entry.signupUnavailable,
      ),
    );
  });

  async function submitLoginFailure(
    code: ConstructorParameters<typeof FinanceReferenceAuthError>[0],
  ) {
    const login = vi.fn().mockRejectedValue(new FinanceReferenceAuthError(code));
    renderReference('login', { login });
    const email = screen.getByLabelText(ko.auth.entry.referenceUserId);
    fireEvent.change(email, { target: { value: 'user@example.test' } });
    fireEvent.change(screen.getByLabelText(ko.auth.entry.referencePassword), {
      target: { value: 'devpass2026' },
    });
    fireEvent.click(screen.getByTestId('finance-reference-login'));
    await waitFor(() => expect(login).toHaveBeenCalledTimes(1));
    return email;
  }

  it('shows the dedicated sign-in unavailable copy and keeps the email on 503', async () => {
    const email = await submitLoginFailure('unavailable');
    await waitFor(() =>
      expect(screen.getByTestId('finance-reference-login-unavailable')).toHaveTextContent(
        ko.auth.entry.loginUnavailable,
      ),
    );
    expect(screen.queryByText(ko.auth.entry.failure)).not.toBeInTheDocument();
    expect(email).toHaveValue('user@example.test');
    expect(screen.getByLabelText(ko.auth.entry.referencePassword)).toHaveValue('');
    expect(screen.getByTestId('finance-reference-login')).toBeEnabled();
  });

  it('keeps the generic failure copy for 401 and clears the email', async () => {
    const email = await submitLoginFailure('unauthorized');
    await waitFor(() => expect(screen.getByText(ko.auth.entry.failure)).toBeInTheDocument());
    expect(screen.queryByText(ko.auth.entry.loginUnavailable)).not.toBeInTheDocument();
    await waitFor(() => expect(email).toHaveValue(''));
  });
});

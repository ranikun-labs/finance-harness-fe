import { useEffect, useId, useRef, useState } from 'react';
import type { FormEvent, RefObject } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';

import { buttonVariants } from '@/components/ui/button';
import { MAIN_LANDMARK_ID } from '@/constants/layout';
import { APP_ROUTE_PATHS, AUTH_ROUTE_PATHS } from '@/constants/routes';
import type {
  AuthEntryLocationState,
  AuthPresentationDriver,
  AuthResumeIntent,
} from '@/features/auth/authPresentation';
import {
  FinanceReferenceAuthError,
  type FinanceReferenceCredentials,
} from '@/features/auth/financeReferenceAuth';
import type { FinanceReferenceSignupCredentials } from '@/features/auth/financeReferenceSignup';
import type { MessageKey } from '@/i18n/dictionary';
import { useTranslation } from '@/i18n/I18nContext';
import { cn } from '@/lib/utils';
import { resolveTransient, safeReviewReturn, transientState } from '@/lib/transientNavigation';

type AuthPhase = 'idle' | 'loading' | 'failure' | 'unavailable' | 'loginUnavailable';
type SignupPhase = 'idle' | 'loading' | 'rateLimited' | 'invalid' | 'tooLong' | 'unavailable';
/** DEV reference screens. Omitted means the provider-neutral entry (driver CTA). */
export type AuthScreen = 'login' | 'signup';

/** Same 72-byte ceiling as the FE validator and the platform policy (BCrypt truncates past it). */
const SIGNUP_PASSWORD_MAX_BYTES = 72;

interface AuthEntryPageProps {
  /** Explicit test/fixture driver. Production composition intentionally omits it. */
  driver?: AuthPresentationDriver;
  /** Explicit nonproduction diagnostic login only. Production OAuth-first copy is unchanged. */
  financeReferenceAuth?: {
    enabled: boolean;
    login: (credentials: FinanceReferenceCredentials, signal?: AbortSignal) => Promise<void>;
    /** DEV-only account creation. Omitted outside the dev-acceptance build (see main.tsx). */
    signup?: (
      credentials: FinanceReferenceSignupCredentials,
      signal?: AbortSignal,
    ) => Promise<void>;
  };
  /** Which reference screen to render. Omitted means the provider-neutral entry. */
  screen?: AuthScreen;
  fallbackCancelTarget?: string;
  fallbackCancelLabel?: string;
}

/** Keys the reference screens pass between login and signup through router state. */
interface ReferenceNavigationState {
  prefillUserId?: unknown;
  signupDone?: unknown;
}

function readLocationState(value: unknown): AuthEntryLocationState {
  if (!value || typeof value !== 'object') return {};
  return value as AuthEntryLocationState;
}

function destinationState(intent: AuthResumeIntent | undefined) {
  if (!intent) return undefined;

  return {
    reviewHandoff: intent.reviewHandoff,
    decisionContext: intent.decisionContext,
    decisionContextEnabled: intent.decisionContextEnabled,
    authResumed: true,
    authResumeNotice: Boolean(intent.reviewHandoff),
  };
}

function PasswordField({
  label,
  inputRef,
  autoComplete,
  disabled,
  maxLength,
  hint,
  hintId,
}: {
  label: string;
  inputRef: RefObject<HTMLInputElement | null>;
  autoComplete: string;
  disabled: boolean;
  maxLength?: number;
  hint?: string;
  hintId?: string;
}) {
  const { t } = useTranslation();
  const [visible, setVisible] = useState(false);
  const inputId = useId();
  return (
    <div className="flex flex-col gap-1">
      {/* 라벨은 입력에만 연결한다. 보기 토글을 label 안에 두면 accessible name이 "비밀번호 보기"가 된다. */}
      <label htmlFor={inputId} className="text-sm font-semibold">
        {label}
      </label>
      <span className="relative flex items-center">
        <input
          id={inputId}
          ref={inputRef}
          type={visible ? 'text' : 'password'}
          autoComplete={autoComplete}
          maxLength={maxLength}
          aria-describedby={hint ? hintId : undefined}
          className="border-input bg-background min-h-11 w-full rounded-md border py-2 pr-16 pl-3"
          disabled={disabled}
          required
        />
        <button
          type="button"
          aria-label={t('auth.entry.showPassword')}
          aria-pressed={visible}
          onClick={() => setVisible((current) => !current)}
          disabled={disabled}
          className="text-primary absolute right-2 min-h-11 px-2 text-xs font-semibold"
        >
          {t('auth.entry.showPasswordToggle')}
        </button>
      </span>
      {hint && (
        <p id={hintId} className="text-muted-foreground text-xs leading-5">
          {hint}
        </p>
      )}
    </div>
  );
}

/**
 * Provider-neutral Auth Entry presentation seam. Production composition only
 * presents the externally supplied result; without a driver the CTA is inert.
 * DEV reference mode renders login and signup as separate screens (`screen`).
 */
export function AuthEntryPage({
  driver,
  financeReferenceAuth,
  screen,
  fallbackCancelTarget,
  fallbackCancelLabel,
}: AuthEntryPageProps) {
  const { t } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();
  const rawNavigationState = (location.state ?? {}) as ReferenceNavigationState;
  const locationState =
    resolveTransient<AuthEntryLocationState>(location.state) ?? readLocationState(location.state);
  const intent = locationState.authResumeIntent;
  const referenceEnabled = financeReferenceAuth?.enabled === true;
  const referenceScreen: AuthScreen | undefined = referenceEnabled
    ? (screen ?? 'login')
    : undefined;
  const prefillUserId =
    typeof rawNavigationState.prefillUserId === 'string' ? rawNavigationState.prefillUserId : '';
  const signupDone = rawNavigationState.signupDone === true;

  const [phase, setPhase] = useState<AuthPhase>('idle');
  const [userId, setUserId] = useState(prefillUserId);
  const [signupPhase, setSignupPhase] = useState<SignupPhase>('idle');
  const [signupEmail, setSignupEmail] = useState('');
  const attemptRef = useRef(0);
  const passwordInputRef = useRef<HTMLInputElement>(null);
  const signupPasswordRef = useRef<HTMLInputElement>(null);
  const loginControllerRef = useRef<AbortController | null>(null);
  const signupControllerRef = useRef<AbortController | null>(null);

  useEffect(
    () => () => {
      loginControllerRef.current?.abort();
      signupControllerRef.current?.abort();
      if (passwordInputRef.current) passwordInputRef.current.value = '';
      if (signupPasswordRef.current) signupPasswordRef.current.value = '';
    },
    [],
  );

  const cancelTarget = intent?.reviewHandoff
    ? safeReviewReturn(intent.returnTarget)
    : (fallbackCancelTarget ?? locationState.fallbackCancelTarget ?? APP_ROUTE_PATHS.journalNew);
  const cancelLabel = (
    intent?.reviewHandoff
      ? 'auth.entry.cancel'
      : (fallbackCancelLabel ?? locationState.fallbackCancelLabel ?? 'auth.entry.cancelEntry')
  ) as MessageKey;
  const resumeJournalList = locationState.resumeJournalList === true;
  const targetRoute =
    intent?.targetRoute ??
    (resumeJournalList ? APP_ROUTE_PATHS.journalList : APP_ROUTE_PATHS.appHome);
  const authUnavailable = !driver && !referenceEnabled;

  function cancel() {
    if (phase === 'loading') return;
    navigate(cancelTarget, {
      replace: true,
      state: intent?.reviewHandoff ? { focusReviewHandoff: intent.recordType } : undefined,
    });
  }

  function beginAuth() {
    if (phase === 'loading') return;
    if (!driver) {
      setPhase('unavailable');
      return;
    }

    const attempt = ++attemptRef.current;
    setPhase('loading');
    void driver
      .resolve()
      .then((state) => {
        if (attempt !== attemptRef.current) return;
        if (state !== 'authenticated' || (!intent && !resumeJournalList)) {
          setPhase('failure');
          return;
        }
        navigate(targetRoute, {
          replace: true,
          state: transientState(destinationState(intent)),
        });
      })
      .catch(() => {
        if (attempt === attemptRef.current) setPhase('failure');
      });
  }

  function beginFinanceReferenceAuth(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (phase === 'loading' || !financeReferenceAuth?.enabled) return;

    const password = passwordInputRef.current?.value ?? '';
    if (passwordInputRef.current) passwordInputRef.current.value = '';
    const credentials = { userId, password };
    const attempt = ++attemptRef.current;
    const controller = new AbortController();
    loginControllerRef.current = controller;
    setPhase('loading');

    // 서버 일시 중단(503)·요청 과다(429)는 입력 문제가 아니므로 이메일을 지우지 않고 다시 시도하게 한다.
    let keepUserId = false;
    void financeReferenceAuth
      .login(credentials, controller.signal)
      .then(() => {
        if (attempt !== attemptRef.current) return;
        navigate(targetRoute, { replace: true, state: transientState(destinationState(intent)) });
      })
      .catch((error: unknown) => {
        if (attempt !== attemptRef.current || controller.signal.aborted) return;
        if (error instanceof FinanceReferenceAuthError && error.code === 'unavailable') {
          keepUserId = true;
          setPhase('loginUnavailable');
          return;
        }
        setPhase('failure');
      })
      .finally(() => {
        if (passwordInputRef.current) passwordInputRef.current.value = '';
        if (!controller.signal.aborted && !keepUserId) setUserId('');
      });
  }

  function beginFinanceReferenceSignup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const signup = financeReferenceAuth?.signup;
    if (!signup || signupPhase === 'loading') return;

    const password = signupPasswordRef.current?.value ?? '';
    if (signupPasswordRef.current) signupPasswordRef.current.value = '';
    if (new TextEncoder().encode(password).byteLength > SIGNUP_PASSWORD_MAX_BYTES) {
      setSignupPhase('tooLong');
      return;
    }
    const email = signupEmail.trim();
    const controller = new AbortController();
    signupControllerRef.current = controller;
    setSignupPhase('loading');

    void signup({ email, password }, controller.signal)
      .then(() => {
        if (controller.signal.aborted) return;
        // Account creation does not sign in. Hand the new ID to the login screen and keep the
        // original resume intent in router state so the post-login destination is unchanged.
        navigate(AUTH_ROUTE_PATHS.login, {
          replace: true,
          state: { ...(location.state ?? {}), prefillUserId: email, signupDone: true },
        });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        const code = error instanceof FinanceReferenceAuthError ? error.code : undefined;
        // 202 covers new and existing IDs alike, so no branch may reveal account existence.
        setSignupPhase(
          code === 'rate_limited'
            ? 'rateLimited'
            : code === 'invalid_request'
              ? 'invalid'
              : 'unavailable',
        );
      });
  }

  const signupMessageKey: Partial<Record<SignupPhase, MessageKey>> = {
    rateLimited: 'auth.entry.signupRateLimited',
    invalid: 'auth.entry.signupInvalid',
    tooLong: 'auth.entry.signupTooLong',
    unavailable: 'auth.entry.signupUnavailable',
  };
  const signupMessage = signupMessageKey[signupPhase];

  const headingText =
    referenceScreen === 'login'
      ? t('auth.entry.loginHeading')
      : referenceScreen === 'signup'
        ? t('auth.entry.signupHeading')
        : intent?.recordType === 'investment'
          ? t('auth.entry.investmentHeading')
          : intent?.recordType === 'study'
            ? t('auth.entry.studyHeading')
            : t('auth.entry.heading');

  const referenceLoginForm = (
    <>
      <form onSubmit={beginFinanceReferenceAuth} className="flex flex-col gap-4">
        <label className="flex flex-col gap-1 text-sm font-semibold">
          {t('auth.entry.referenceUserId')}
          <input
            type="email"
            autoComplete="username"
            className="border-input bg-background min-h-11 rounded-md border px-3"
            value={userId}
            onChange={(event) => setUserId(event.target.value)}
            disabled={phase === 'loading'}
            required
          />
        </label>
        <PasswordField
          label={t('auth.entry.referencePassword')}
          inputRef={passwordInputRef}
          autoComplete="current-password"
          disabled={phase === 'loading'}
        />
        <button
          type="submit"
          disabled={phase === 'loading'}
          className={cn(buttonVariants({ size: 'lg' }), 'min-h-11 w-full')}
          data-testid="finance-reference-login"
        >
          {t('auth.entry.referenceAction')}
        </button>
      </form>
      {financeReferenceAuth?.signup && (
        <p className="text-muted-foreground text-center text-sm">
          {t('auth.entry.goSignupPrompt')}{' '}
          <Link
            to={AUTH_ROUTE_PATHS.signup}
            state={location.state}
            replace
            className="text-primary font-semibold underline-offset-4 hover:underline"
            data-testid="finance-reference-go-signup"
          >
            {t('auth.entry.goSignup')}
          </Link>
        </p>
      )}
    </>
  );

  const referenceSignupForm = (
    <>
      <form
        onSubmit={beginFinanceReferenceSignup}
        aria-label={t('auth.entry.signupHeading')}
        className="flex flex-col gap-4"
        data-testid="finance-reference-signup"
      >
        <label className="flex flex-col gap-1 text-sm font-semibold">
          {t('auth.entry.signupEmail')}
          <input
            type="email"
            autoComplete="email"
            className="border-input bg-background min-h-11 rounded-md border px-3"
            value={signupEmail}
            onChange={(event) => setSignupEmail(event.target.value)}
            disabled={signupPhase === 'loading'}
            required
          />
        </label>
        <PasswordField
          label={t('auth.entry.signupPassword')}
          inputRef={signupPasswordRef}
          autoComplete="new-password"
          maxLength={SIGNUP_PASSWORD_MAX_BYTES}
          disabled={signupPhase === 'loading'}
          hint={t('auth.entry.signupPasswordRule')}
          hintId="finance-reference-signup-password-rule"
        />
        {signupMessage && (
          <p
            role="alert"
            className="text-destructive text-sm leading-6"
            data-testid="finance-reference-signup-message"
          >
            {t(signupMessage)}
          </p>
        )}
        <button
          type="submit"
          disabled={signupPhase === 'loading'}
          className={cn(buttonVariants({ size: 'lg' }), 'min-h-11 w-full')}
          data-testid="finance-reference-signup-submit"
        >
          {t('auth.entry.signupAction')}
        </button>
      </form>
      <p className="text-muted-foreground text-center text-sm">
        {t('auth.entry.haveAccountPrompt')}{' '}
        <Link
          to={AUTH_ROUTE_PATHS.login}
          state={location.state}
          replace
          className="text-primary font-semibold underline-offset-4 hover:underline"
          data-testid="finance-reference-go-login"
        >
          {t('auth.entry.goLogin')}
        </Link>
      </p>
    </>
  );

  return (
    <div className="bg-muted flex min-h-dvh w-full justify-center px-4 py-6 sm:px-6 sm:py-10">
      <main
        id={MAIN_LANDMARK_ID}
        className="bg-background flex min-h-[min(720px,calc(100dvh-3rem))] w-full max-w-2xl flex-col overflow-hidden rounded-2xl shadow-xl"
        data-testid="auth-entry"
      >
        <header className="border-border flex items-center gap-3 border-b px-6 py-5">
          <span
            aria-hidden="true"
            className="bg-primary text-primary-foreground flex size-10 shrink-0 items-center justify-center rounded-xl text-lg font-extrabold"
          >
            ✓
          </span>
          <span className="text-foreground text-base font-extrabold tracking-tight">
            {t('common.appName')}
          </span>
        </header>

        <section className="flex flex-1 flex-col justify-center gap-6 px-6 py-10 sm:px-12">
          <div className="flex flex-col gap-3">
            {referenceScreen ? (
              <span className="bg-muted text-muted-foreground w-fit rounded-full px-2 py-0.5 text-xs font-semibold">
                {t('auth.entry.testBadge')}
              </span>
            ) : (
              <p className="text-primary text-xs font-bold tracking-wider uppercase">
                {t('auth.entry.eyebrow')}
              </p>
            )}
            <h1 className="text-foreground text-2xl leading-tight font-extrabold tracking-tight sm:text-3xl">
              {headingText}
            </h1>
            {!referenceEnabled && !authUnavailable && (
              <p className="text-muted-foreground text-sm leading-6">
                {t('auth.entry.description')}
              </p>
            )}
            {!authUnavailable && (intent || !referenceEnabled) && (
              <p className="text-muted-foreground text-sm leading-6">
                {intent ? t('auth.entry.resumeDescription') : t('auth.entry.noIntent')}
              </p>
            )}
          </div>

          {phase === 'loading' && (
            <p
              role="status"
              aria-live="polite"
              aria-label={t('auth.entry.loading')}
              className="border-border bg-muted rounded-xl border p-4 text-sm font-semibold"
            >
              {t('auth.entry.loading')}
            </p>
          )}

          {signupDone && referenceScreen === 'login' && (
            <p
              role="status"
              className="text-sm leading-6"
              data-testid="finance-reference-signup-done"
            >
              {t('auth.entry.signupDone')}
            </p>
          )}

          {phase === 'loginUnavailable' && (
            <p
              role="alert"
              data-testid="finance-reference-login-unavailable"
              className="border-destructive/30 bg-destructive/5 text-destructive rounded-xl border p-4 text-sm font-semibold"
            >
              {t('auth.entry.loginUnavailable')}
            </p>
          )}

          {phase === 'failure' && (
            <div
              role="alert"
              className="border-destructive/30 bg-destructive/5 flex flex-col gap-3 rounded-xl border p-4"
            >
              <p className="text-destructive text-sm font-semibold">{t('auth.entry.failure')}</p>
              <p className="text-muted-foreground text-sm leading-6">
                {t(
                  intent?.reviewHandoff
                    ? 'auth.entry.failureDescription'
                    : 'auth.entry.directFailureDescription',
                )}
              </p>
              {!referenceEnabled && (
                <button
                  type="button"
                  onClick={beginAuth}
                  className={cn(buttonVariants(), 'min-h-11 self-start')}
                >
                  {t('auth.entry.retry')}
                </button>
              )}
            </div>
          )}

          {(phase === 'unavailable' ||
            authUnavailable ||
            (referenceScreen === 'signup' && !financeReferenceAuth?.signup)) && (
            <p
              role="status"
              aria-live="polite"
              className="border-border bg-muted rounded-xl border p-4 text-sm leading-6"
            >
              <span className="font-semibold">{t('auth.entry.unavailable')}</span>{' '}
              {t('auth.entry.unavailableDescription')}
            </p>
          )}

          {referenceScreen === 'login' && referenceLoginForm}
          {referenceScreen === 'signup' && financeReferenceAuth?.signup && referenceSignupForm}
          {!referenceScreen && driver ? (
            <div className="flex flex-col gap-3">
              <button
                type="button"
                onClick={beginAuth}
                disabled={phase === 'loading'}
                className={cn(buttonVariants({ size: 'lg' }), 'min-h-11 w-full')}
                data-testid="auth-provider-cta"
              >
                {t('auth.entry.providerAction')}
              </button>
              <p className="text-muted-foreground text-center text-xs leading-5">
                {t('auth.entry.providerNeutralNotice')}
              </p>
            </div>
          ) : null}
          <div className="flex flex-col gap-3">
            <button
              type="button"
              onClick={cancel}
              disabled={phase === 'loading'}
              className="text-primary min-h-11 rounded-md text-sm font-semibold underline-offset-4 hover:underline"
            >
              {t(cancelLabel)}
            </button>
          </div>
        </section>
      </main>
    </div>
  );
}

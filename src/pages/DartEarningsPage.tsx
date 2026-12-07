import { useEffect, useRef, useState, type FormEvent } from 'react';

import { DartEarningsResult } from '@/components/analysis/DartEarningsResult';
import { Link } from 'react-router';

import { Button, buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { TextField } from '@/components/ui/text-field';
import { APP_ROUTE_PATHS, AUTH_ROUTE_PATHS } from '@/constants/routes';
import {
  requestDartEarningsAnalysis,
  validateDartEarningsRequest,
  type DartEarningsFetch,
  type DartEarningsQueryResult,
  type DartRequestField,
} from '@/features/analysis/dartEarningsApi';
import type {
  DartBasis,
  DartEarningsAnalysis,
  DartEarningsRequest,
  DartPeriod,
} from '@/features/analysis/types';
import type { AuthEntryLocationState } from '@/features/auth/authPresentation';
import { FinanceReferenceAuthError } from '@/features/auth/financeReferenceAuth';
import { useTranslation } from '@/i18n/I18nContext';
import { cn } from '@/lib/utils';

export type DartEarningsQuery = (
  request: DartEarningsRequest,
  signal: AbortSignal,
) => Promise<DartEarningsQueryResult>;

interface DartEarningsPageProps {
  /** 테스트·대체 구현 주입용. 지정하면 `fetchImpl`은 무시된다. */
  queryAnalysis?: DartEarningsQuery;
  /**
   * HTTP 함수 주입. 참조 인증 모드에서는 인증 fetch를 넘겨 실적 질의 POST에 Bearer를 붙인다.
   * 생략하면 브라우저 `fetch`를 쓴다(운영 빌드, 토큰 없음).
   */
  fetchImpl?: DartEarningsFetch;
  /**
   * 이 빌드에서 로그인 연결이 켜져 있는지. 꺼져 있으면 401을 받아도 "로그인하기" 링크 대신
   * 로그인 불가 안내를 보여준다(일지 신규 화면의 `authAvailable`과 같은 의미).
   */
  authAvailable?: boolean;
}

const PERIODS: readonly DartPeriod[] = ['Q1', 'H1', 'Q3', 'ANNUAL'];
const BASES: readonly DartBasis[] = ['CONSOLIDATED', 'SEPARATE'];

/**
 * 세션이 없어 인증 fetch가 거부한 요청(`unauthenticated`)은 서버 401과 같은 사용자 흐름으로 보낸다.
 * 그래야 "로그인 필요" 안내가 journal 목록과 같은 조건에서 뜬다.
 */
function withUnauthenticatedAs401(fetchImpl: DartEarningsFetch): DartEarningsFetch {
  return async (input, init) => {
    try {
      return await fetchImpl(input, init);
    } catch (error) {
      if (error instanceof FinanceReferenceAuthError && error.code === 'unauthenticated') {
        return new Response(null, { status: 401 });
      }
      throw error;
    }
  };
}

const browserFetch: DartEarningsFetch = (input, init) => fetch(input, init);

const signInLocationState: AuthEntryLocationState = {
  fallbackCancelTarget: APP_ROUTE_PATHS.analysis,
  fallbackCancelLabel: 'analysis.signInRequired.backToAnalysis',
};

type PageState =
  | { phase: 'idle' }
  | { phase: 'loading'; stockCode: string }
  | { phase: 'done'; stockCode: string; data: DartEarningsAnalysis }
  | { phase: 'error'; message: string; signInRequired?: true; signInUnavailable?: true };

const selectClass =
  'type-body text-foreground border-input bg-card rounded-control h-12 w-full min-w-0 border px-4';

/**
 * 기업 실적 조회 화면(`/app/analysis`). 종목코드·회계연도·기간·기준을 받아 BE 실적 질의 API를 호출하고
 * 결과를 `DartEarningsResult`로 보여준다. 입력 오류는 요청 전에 막고, 응답 오류는 수치 없이 안내한다.
 */
export function DartEarningsPage({
  queryAnalysis,
  fetchImpl,
  authAvailable = false,
}: DartEarningsPageProps) {
  const { t } = useTranslation();
  const query: DartEarningsQuery =
    queryAnalysis ??
    ((request, signal) =>
      requestDartEarningsAnalysis(
        request,
        withUnauthenticatedAs401(fetchImpl ?? browserFetch),
        signal,
      ));
  const [stockCode, setStockCode] = useState('');
  const [bsnsYear, setBsnsYear] = useState('');
  const [period, setPeriod] = useState<DartPeriod>('Q3');
  const [basis, setBasis] = useState<DartBasis>('CONSOLIDATED');
  const [fieldError, setFieldError] = useState<{ field: DartRequestField } | null>(null);
  const [state, setState] = useState<PageState>({ phase: 'idle' });
  const controllerRef = useRef<AbortController | null>(null);

  useEffect(() => () => controllerRef.current?.abort(), []);

  // 기간·기준은 선택 UI라 잘못된 값이 들어오지 않는다. 입력으로 고칠 수 있는 두 필드만 메시지를 둔다.
  const fieldMessage: Partial<Record<DartRequestField, string>> = {
    stockCode: t('analysis.query.invalidStockCode'),
    bsnsYear: t('analysis.query.invalidYear'),
  };

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const validation = validateDartEarningsRequest({
      stockCode: stockCode.trim(),
      bsnsYear: Number(bsnsYear),
      period,
      basis,
    });
    if (validation.ok === false) {
      setFieldError({ field: validation.field });
      return;
    }
    setFieldError(null);
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    const code = validation.request.stockCode;
    setState({ phase: 'loading', stockCode: code });

    let result: DartEarningsQueryResult;
    try {
      result = await query(validation.request, controller.signal);
    } catch {
      if (controller.signal.aborted) return;
      setState({ phase: 'error', message: t('analysis.query.networkError') });
      return;
    }
    if (controller.signal.aborted) return;
    if (result.ok === false) {
      if (result.error.kind === 'http' && result.error.status === 401) {
        setState(
          authAvailable
            ? {
                phase: 'error',
                message: t('analysis.signInRequired.description'),
                signInRequired: true,
              }
            : { phase: 'error', message: '', signInUnavailable: true },
        );
        return;
      }
      const message =
        result.error.kind === 'network'
          ? t('analysis.query.networkError')
          : result.error.kind === 'malformed'
            ? t('analysis.query.malformedResponse')
            : t('analysis.query.httpError');
      setState({ phase: 'error', message });
      return;
    }
    setState({ phase: 'done', stockCode: code, data: result.data });
  }

  const busy = state.phase === 'loading';

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <header className="flex min-w-0 flex-col gap-2">
        <h1 className="text-2xl leading-tight font-extrabold tracking-tight">
          {t('analysis.pageTitle')}
        </h1>
      </header>

      <Card className="p-5">
        <form className="flex flex-col gap-4" onSubmit={onSubmit} noValidate>
          <h2 className="type-section-title m-0">{t('analysis.query.title')}</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <TextField
              label={t('analysis.query.stockCode')}
              hint={t('analysis.query.stockCodeHint')}
              name="stockCode"
              inputMode="numeric"
              autoComplete="off"
              maxLength={6}
              value={stockCode}
              onChange={(e) => setStockCode(e.target.value)}
              error={fieldError?.field === 'stockCode' ? fieldMessage.stockCode : undefined}
            />
            <TextField
              label={t('analysis.query.bsnsYear')}
              hint="2015–2100"
              name="bsnsYear"
              type="number"
              min={2015}
              max={2100}
              value={bsnsYear}
              onChange={(e) => setBsnsYear(e.target.value)}
              error={fieldError?.field === 'bsnsYear' ? fieldMessage.bsnsYear : undefined}
            />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="flex min-w-0 flex-col gap-1.5">
              <label htmlFor="dart-period" className="type-content-title text-foreground">
                {t('analysis.query.period')}
              </label>
              <select
                id="dart-period"
                name="period"
                className={selectClass}
                value={period}
                onChange={(e) => setPeriod(e.target.value as DartPeriod)}
              >
                {PERIODS.map((p) => (
                  <option key={p} value={p}>
                    {t(`analysis.query.periodOption.${p}`)}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex min-w-0 flex-col gap-1.5">
              <label htmlFor="dart-basis" className="type-content-title text-foreground">
                {t('analysis.query.basis')}
              </label>
              <select
                id="dart-basis"
                name="basis"
                className={selectClass}
                value={basis}
                onChange={(e) => setBasis(e.target.value as DartBasis)}
              >
                {BASES.map((b) => (
                  <option key={b} value={b}>
                    {t(
                      b === 'CONSOLIDATED'
                        ? 'analysis.basis.consolidated'
                        : 'analysis.basis.separate',
                    )}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <Button type="submit" disabled={busy}>
              {t('analysis.query.submit')}
            </Button>
          </div>
        </form>
      </Card>

      <section aria-live="polite" className="flex flex-col gap-6">
        {state.phase === 'loading' ? (
          <p className="type-meta text-text-tertiary m-0" role="status">
            {t('analysis.query.loading')}
          </p>
        ) : null}
        {state.phase === 'error' && state.signInRequired ? (
          <Card className="flex flex-col gap-3 p-5" role="alert">
            <h2 className="type-section-title m-0">{t('analysis.signInRequired.title')}</h2>
            <p className="type-supporting text-text-secondary m-0">{state.message}</p>
            <div>
              <Link
                to={AUTH_ROUTE_PATHS.entry}
                state={signInLocationState}
                className={cn(buttonVariants({ size: 'sm' }), 'min-h-11')}
              >
                {t('analysis.signInRequired.action')}
              </Link>
            </div>
          </Card>
        ) : null}
        {state.phase === 'error' && state.signInUnavailable ? (
          <Card className="flex flex-col gap-3 p-5" role="alert">
            <h2 className="type-section-title m-0">{t('analysis.signInUnavailable.title')}</h2>
            <p className="type-supporting text-text-secondary m-0">
              {t('analysis.signInUnavailable.description')}
            </p>
          </Card>
        ) : null}
        {state.phase === 'error' && !state.signInRequired && !state.signInUnavailable ? (
          <p
            className="type-supporting text-warning bg-warning-bg rounded-inset m-0 p-3"
            role="alert"
          >
            {state.message}
          </p>
        ) : null}
        {state.phase === 'done' ? (
          <DartEarningsResult stockCode={state.stockCode} result={state.data} />
        ) : null}
      </section>
    </div>
  );
}

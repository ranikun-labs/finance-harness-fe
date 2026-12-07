import { useEffect, useRef, useState, type FormEvent } from 'react';

import { DartEarningsResult } from '@/components/analysis/DartEarningsResult';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { TextField } from '@/components/ui/text-field';
import {
  requestDartEarningsAnalysis,
  validateDartEarningsRequest,
  type DartEarningsQueryResult,
  type DartRequestField,
} from '@/features/analysis/dartEarningsApi';
import type {
  DartBasis,
  DartEarningsAnalysis,
  DartEarningsRequest,
  DartPeriod,
} from '@/features/analysis/types';
import { useTranslation } from '@/i18n/I18nContext';

export type DartEarningsQuery = (
  request: DartEarningsRequest,
  signal: AbortSignal,
) => Promise<DartEarningsQueryResult>;

interface DartEarningsPageProps {
  /** 테스트·대체 구현 주입용. 기본값은 브라우저 `fetch`를 쓰는 실제 API 클라이언트다. */
  queryAnalysis?: DartEarningsQuery;
}

const PERIODS: readonly DartPeriod[] = ['Q1', 'H1', 'Q3', 'ANNUAL'];
const BASES: readonly DartBasis[] = ['CONSOLIDATED', 'SEPARATE'];

const defaultQuery: DartEarningsQuery = (request, signal) =>
  requestDartEarningsAnalysis(request, (input, init) => fetch(input, init), signal);

type PageState =
  | { phase: 'idle' }
  | { phase: 'loading'; stockCode: string }
  | { phase: 'done'; stockCode: string; data: DartEarningsAnalysis }
  | { phase: 'error'; message: string };

const selectClass =
  'type-body text-foreground border-input bg-card rounded-control h-12 w-full min-w-0 border px-4';

/**
 * 기업 실적 조회 화면(`/app/analysis`). 종목코드·회계연도·기간·기준을 받아 BE 실적 질의 API를 호출하고
 * 결과를 `DartEarningsResult`로 보여준다. 입력 오류는 요청 전에 막고, 응답 오류는 수치 없이 안내한다.
 */
export function DartEarningsPage({ queryAnalysis = defaultQuery }: DartEarningsPageProps) {
  const { t } = useTranslation();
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
      result = await queryAnalysis(validation.request, controller.signal);
    } catch {
      if (controller.signal.aborted) return;
      setState({ phase: 'error', message: t('analysis.query.networkError') });
      return;
    }
    if (controller.signal.aborted) return;
    if (result.ok === false) {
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
        {state.phase === 'error' ? (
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

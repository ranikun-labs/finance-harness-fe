import { FINANCE_DART_EARNINGS_ANALYSIS_PATH } from '@/features/finance-api/financeApiBase';
import type {
  DartBasis,
  DartEarningsAnalysis,
  DartEarningsRequest,
  DartInterpretationStatus,
  DartPeriod,
  DartPeriodFigures,
  DartResultStatus,
  DartValueScope,
} from '@/features/analysis/types';

/** BE 계약 v1: `POST /finance/dart-earnings/analysis`. 브라우저 경로는 `FINANCE_API_BASE`를 따른다. */
export const DART_EARNINGS_ANALYSIS_PATH = FINANCE_DART_EARNINGS_ANALYSIS_PATH;

const PERIODS: readonly DartPeriod[] = ['Q1', 'H1', 'Q3', 'ANNUAL'];
const BASES: readonly DartBasis[] = ['CONSOLIDATED', 'SEPARATE'];
const VALUE_SCOPES: readonly DartValueScope[] = ['QUARTER_3M', 'ANNUAL_12M'];
const RESULT_STATUSES: readonly DartResultStatus[] = [
  'OK',
  'PARTIAL',
  'NO_DATA',
  'LIMIT_EXCEEDED',
  'KEY_ERROR',
  'INVALID_REQUEST',
  'UNKNOWN_COMPANY',
  'UNSUPPORTED_CURRENCY',
  'UPSTREAM_MAINTENANCE',
  'UPSTREAM_ERROR',
  'DATA_SOURCE_NOT_CONFIGURED',
];
const INTERPRETATION_STATUSES: readonly DartInterpretationStatus[] = [
  'GENERATED',
  'SKIPPED',
  'UNAVAILABLE',
  'OMITTED_NUMERIC_MISMATCH',
  'OMITTED_POLICY_VIOLATION',
];

export type DartRequestField = 'stockCode' | 'bsnsYear' | 'period' | 'basis';

/** 입력 검증. 서버 규칙(계약 "요청" 표)과 같은 범위를 쓴다. 통과하면 그대로 쓸 수 있는 요청을 돌려준다. */
export function validateDartEarningsRequest(input: {
  stockCode: string;
  bsnsYear: number;
  period: string;
  basis?: string;
}): { ok: true; request: DartEarningsRequest } | { ok: false; field: DartRequestField } {
  if (!/^\d{6}$/.test(input.stockCode)) return { ok: false, field: 'stockCode' };
  if (!Number.isInteger(input.bsnsYear) || input.bsnsYear < 2015 || input.bsnsYear > 2100) {
    return { ok: false, field: 'bsnsYear' };
  }
  if (!(PERIODS as readonly string[]).includes(input.period)) return { ok: false, field: 'period' };
  if (input.basis !== undefined && !(BASES as readonly string[]).includes(input.basis)) {
    return { ok: false, field: 'basis' };
  }
  return {
    ok: true,
    request: {
      stockCode: input.stockCode,
      bsnsYear: input.bsnsYear,
      period: input.period as DartPeriod,
      ...(input.basis === undefined ? {} : { basis: input.basis as DartBasis }),
    },
  };
}

export type DartEarningsQueryError =
  { kind: 'http'; status: number } | { kind: 'network' } | { kind: 'malformed' };

export type DartEarningsQueryResult =
  { ok: true; data: DartEarningsAnalysis } | { ok: false; error: DartEarningsQueryError };

export type DartEarningsFetch = (input: string, init?: RequestInit) => Promise<Response>;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

const isFiniteNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);

const orNull = <T>(value: unknown, check: (v: unknown) => v is T): T | null =>
  check(value) ? value : null;

const isString = (value: unknown): value is string => typeof value === 'string';

const stringList = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter(isString) : [];

/** 계약에 없는 status 문자열은 `UNKNOWN`으로 낮춘다(수치는 어차피 표시하지 않는다). */
function toResultStatus(value: unknown): DartResultStatus {
  return (RESULT_STATUSES as readonly unknown[]).includes(value)
    ? (value as DartResultStatus)
    : 'UNKNOWN';
}

/** 계약 밖 값이 있는 응답. 파싱 안에서 던지고 `parseDartEarningsAnalysis`가 `null`(형식 불일치)로 바꾼다. */
class MalformedDartResponse extends Error {}

function malformed(): never {
  throw new MalformedDartResponse();
}

const isPositiveInteger = (value: unknown): value is number =>
  Number.isInteger(value) && (value as number) > 0;

/**
 * 기간 객체. `null`·없음은 조회되지 않은 기간이다. 객체인데 연도·기간·금액 범위가 계약 값 밖이면
 * 기본값(Q3·QUARTER_3M·0)으로 채우지 않고 형식 불일치로 던진다(라벨이 틀리는 것을 막는다).
 */
function parsePeriod(value: unknown): DartPeriodFigures | null {
  if (value === undefined || value === null) return null;
  if (!isRecord(value)) return malformed();
  const { bsnsYear, period, valueScope } = value;
  if (!isPositiveInteger(bsnsYear)) return malformed();
  if (!(PERIODS as readonly unknown[]).includes(period)) return malformed();
  if (!(VALUE_SCOPES as readonly unknown[]).includes(valueScope)) return malformed();
  return {
    status: toResultStatus(value.status),
    bsnsYear,
    period: period as DartPeriod,
    valueScope: valueScope as DartValueScope,
    fiscalQuarter:
      value.fiscalQuarter === 'Q1' || value.fiscalQuarter === 'Q2' || value.fiscalQuarter === 'Q3'
        ? value.fiscalQuarter
        : null,
    reportedPeriodLabel: orNull(value.reportedPeriodLabel, isString),
    rceptNo: orNull(value.rceptNo, isString),
    rceptDate: orNull(value.rceptDate, isString),
    originalUrl: orNull(value.originalUrl, isString),
    revenueKrw: orNull(value.revenueKrw, isFiniteNumber),
    operatingProfitKrw: orNull(value.operatingProfitKrw, isFiniteNumber),
    notes: stringList(value.notes),
  };
}

/**
 * 응답 파싱. 필수 축(`disclaimer`, `request`, `interpretation`)이 없으면 `null`(형식 불일치)이다.
 * 수치는 `null`이면 미확인으로 남고, 0으로 바뀌지 않는다.
 */
export function parseDartEarningsAnalysis(raw: unknown): DartEarningsAnalysis | null {
  try {
    return parseStrict(raw);
  } catch (error) {
    if (error instanceof MalformedDartResponse) return null;
    throw error;
  }
}

function parseStrict(raw: unknown): DartEarningsAnalysis | null {
  if (!isRecord(raw)) return null;
  // 면책 문구는 빈 문자열이면 계약 위반이다. 화면에 빈 면책을 보이지 않게 한다.
  if (!isString(raw.disclaimer) || raw.disclaimer.trim() === '') return null;
  if (!isRecord(raw.request) || !isRecord(raw.interpretation)) return null;
  const request = raw.request;
  const interpretation = raw.interpretation;
  // basis는 기본값으로 채우지 않는다. 없거나 계약 밖이면 형식 불일치다.
  if (!(BASES as readonly unknown[]).includes(request.basis)) return null;
  const metrics = isRecord(raw.metrics) ? raw.metrics : null;
  return {
    status: toResultStatus(raw.status),
    disclaimer: raw.disclaimer,
    request: {
      stockCode: isString(request.stockCode) ? request.stockCode : '',
      bsnsYear: isFiniteNumber(request.bsnsYear) ? request.bsnsYear : 0,
      period: (PERIODS as readonly unknown[]).includes(request.period)
        ? (request.period as DartPeriod)
        : 'Q3',
      basis: request.basis as DartBasis,
    },
    currency: raw.currency === 'KRW' ? 'KRW' : null,
    disclosureStatus: raw.disclosureStatus === 'CONFIRMED' ? 'CONFIRMED' : null,
    current: parsePeriod(raw.current),
    previousQuarter: parsePeriod(raw.previousQuarter),
    priorYear: parsePeriod(raw.priorYear),
    metrics: metrics
      ? {
          operatingMarginPct: orNull(metrics.operatingMarginPct, isFiniteNumber),
          revenueQoqPct: orNull(metrics.revenueQoqPct, isFiniteNumber),
          operatingProfitQoqPct: orNull(metrics.operatingProfitQoqPct, isFiniteNumber),
          revenueYoyPct: orNull(metrics.revenueYoyPct, isFiniteNumber),
          operatingProfitYoyPct: orNull(metrics.operatingProfitYoyPct, isFiniteNumber),
        }
      : null,
    notes: stringList(raw.notes),
    retrievedAtKst: orNull(raw.retrievedAtKst, isString),
    interpretation: {
      status: (INTERPRETATION_STATUSES as readonly unknown[]).includes(interpretation.status)
        ? (interpretation.status as DartInterpretationStatus)
        : 'UNAVAILABLE',
      // 해석 문장은 GENERATED일 때만 살려 둔다. 그 밖의 text는 버린다.
      text:
        interpretation.status === 'GENERATED' && isString(interpretation.text)
          ? interpretation.text
          : null,
    },
  };
}

/**
 * 실적 조회 호출. 요청 검증은 호출 전에 끝내야 한다(`validateDartEarningsRequest`).
 * 응답 본문·예외 메시지는 에러 객체에 싣지 않는다(계약: 해석 실패 예외 메시지는 응답에 싣지 않음).
 */
export async function requestDartEarningsAnalysis(
  request: DartEarningsRequest,
  fetchImpl: DartEarningsFetch,
  signal?: AbortSignal,
): Promise<DartEarningsQueryResult> {
  let response: Response;
  try {
    response = await fetchImpl(DART_EARNINGS_ANALYSIS_PATH, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(request),
      signal,
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    return { ok: false, error: { kind: 'network' } };
  }
  if (!response.ok) return { ok: false, error: { kind: 'http', status: response.status } };
  let body: unknown;
  try {
    body = await response.json();
  } catch {
    return { ok: false, error: { kind: 'malformed' } };
  }
  const data = parseDartEarningsAnalysis(body);
  // 표시 기준은 사용자가 제출한 basis다. 응답 basis가 다르면 계약 위반이며, 다른 기준으로 대체해 보여주지 않는다.
  const submittedBasis = request.basis ?? 'CONSOLIDATED';
  if (!data || data.request.basis !== submittedBasis) {
    return { ok: false, error: { kind: 'malformed' } };
  }
  return { ok: true, data };
}

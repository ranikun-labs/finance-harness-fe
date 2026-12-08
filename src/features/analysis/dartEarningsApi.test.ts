import { describe, expect, it, vi } from 'vitest';

import {
  DART_EARNINGS_ANALYSIS_PATH,
  parseDartEarningsAnalysis,
  requestDartEarningsAnalysis,
  validateDartEarningsRequest,
} from '@/features/analysis/dartEarningsApi';

// 계약 예시(합성 값). 실제 기업·공시가 아니다.
const OK_BODY = {
  status: 'OK',
  disclaimer: '투자 권유가 아닙니다.',
  request: { stockCode: '900001', bsnsYear: 2025, period: 'Q3', basis: 'CONSOLIDATED' },
  currency: 'KRW',
  disclosureStatus: 'CONFIRMED',
  current: {
    status: 'OK',
    bsnsYear: 2025,
    period: 'Q3',
    valueScope: 'QUARTER_3M',
    fiscalQuarter: 'Q3',
    reportedPeriodLabel: '제 1 기 3분기',
    revenueKrw: 1100000,
    operatingProfitKrw: 110000,
    rceptNo: '20251114000001',
    rceptDate: '2025-11-14',
    originalUrl: 'https://dart.fss.or.kr/dsaf001/main.do?rcpNo=20251114000001',
    notes: [],
  },
  previousQuarter: null,
  priorYear: null,
  metrics: {
    operatingMarginPct: 10,
    revenueQoqPct: null,
    operatingProfitQoqPct: null,
    revenueYoyPct: null,
    operatingProfitYoyPct: null,
  },
  notes: [],
  retrievedAtKst: '2026-12-07T09:00:00+09:00',
  interpretation: { status: 'GENERATED', text: '영업이익률은 10.00%입니다.' },
};

const REQUEST = {
  stockCode: '900001',
  bsnsYear: 2025,
  period: 'Q3' as const,
  basis: 'CONSOLIDATED' as const,
};

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('요청 검증 (계약 요청 표와 같은 범위)', () => {
  it('종목코드는 숫자 6자리만 통과한다', () => {
    expect(
      validateDartEarningsRequest({ stockCode: '90000', bsnsYear: 2025, period: 'Q1' }),
    ).toEqual({
      ok: false,
      field: 'stockCode',
    });
    expect(
      validateDartEarningsRequest({ stockCode: '9000A1', bsnsYear: 2025, period: 'Q1' }),
    ).toEqual({
      ok: false,
      field: 'stockCode',
    });
  });

  it('회계연도는 2015~2100 정수만 통과한다', () => {
    expect(
      validateDartEarningsRequest({ stockCode: '900001', bsnsYear: 2014, period: 'Q1' }),
    ).toEqual({
      ok: false,
      field: 'bsnsYear',
    });
    expect(
      validateDartEarningsRequest({ stockCode: '900001', bsnsYear: 2025.5, period: 'Q1' }),
    ).toEqual({
      ok: false,
      field: 'bsnsYear',
    });
    expect(
      validateDartEarningsRequest({ stockCode: '900001', bsnsYear: 2100, period: 'ANNUAL' }).ok,
    ).toBe(true);
  });

  it('기간과 기준은 계약 값만 통과하고 basis는 생략할 수 있다', () => {
    expect(
      validateDartEarningsRequest({ stockCode: '900001', bsnsYear: 2025, period: 'Q2' }),
    ).toEqual({
      ok: false,
      field: 'period',
    });
    expect(
      validateDartEarningsRequest({
        stockCode: '900001',
        bsnsYear: 2025,
        period: 'H1',
        basis: 'X',
      }),
    ).toEqual({ ok: false, field: 'basis' });
    expect(
      validateDartEarningsRequest({ stockCode: '900001', bsnsYear: 2025, period: 'H1' }),
    ).toEqual({
      ok: true,
      request: { stockCode: '900001', bsnsYear: 2025, period: 'H1' },
    });
  });
});

describe('응답 파싱', () => {
  it('OK 응답의 수치와 퍼센트를 그대로 읽는다(결측은 null)', () => {
    const parsed = parseDartEarningsAnalysis(OK_BODY);
    expect(parsed?.current?.revenueKrw).toBe(1100000);
    expect(parsed?.metrics?.operatingMarginPct).toBe(10);
    expect(parsed?.metrics?.revenueQoqPct).toBeNull();
    expect(parsed?.interpretation).toEqual({
      status: 'GENERATED',
      text: '영업이익률은 10.00%입니다.',
    });
  });

  it('GENERATED가 아니면 해석 text를 버린다', () => {
    const parsed = parseDartEarningsAnalysis({
      ...OK_BODY,
      interpretation: { status: 'OMITTED_NUMERIC_MISMATCH', text: '입력에 없는 숫자 99%' },
    });
    expect(parsed?.interpretation).toEqual({ status: 'OMITTED_NUMERIC_MISMATCH', text: null });
  });

  it('계약에 없는 결과 status는 UNKNOWN으로 낮춘다', () => {
    const parsed = parseDartEarningsAnalysis({ ...OK_BODY, status: 'SURPRISE' });
    expect(parsed?.status).toBe('UNKNOWN');
  });

  it('DATA_SOURCE_NOT_CONFIGURED 응답은 수치 없이 파싱된다', () => {
    const parsed = parseDartEarningsAnalysis({
      status: 'DATA_SOURCE_NOT_CONFIGURED',
      disclaimer: '면책',
      request: REQUEST,
      current: null,
      previousQuarter: null,
      priorYear: null,
      metrics: null,
      interpretation: { status: 'SKIPPED', text: null },
    });
    expect(parsed?.status).toBe('DATA_SOURCE_NOT_CONFIGURED');
    expect(parsed?.current).toBeNull();
    expect(parsed?.metrics).toBeNull();
  });

  it('비정상 상태(NO_DATA)는 최상위 status와 current.status가 같고 current 객체·수치 null이다(계약 v2 §9)', () => {
    const parsed = parseDartEarningsAnalysis({
      ...OK_BODY,
      status: 'NO_DATA',
      current: {
        ...OK_BODY.current,
        status: 'NO_DATA',
        revenueKrw: null,
        operatingProfitKrw: null,
      },
      metrics: {
        operatingMarginPct: null,
        revenueQoqPct: null,
        operatingProfitQoqPct: null,
        revenueYoyPct: null,
        operatingProfitYoyPct: null,
      },
    });
    expect(parsed?.status).toBe('NO_DATA');
    expect(parsed?.current?.status).toBe('NO_DATA');
    expect(parsed?.current?.revenueKrw).toBeNull();
    expect(parsed?.metrics?.operatingMarginPct).toBeNull();
    expect(parsed?.currency).toBe('KRW');
  });

  it('면책 문구·요청·해석 축이 없으면 형식 불일치(null)다', () => {
    const { disclaimer: _omit, ...noDisclaimer } = OK_BODY;
    void _omit;
    expect(parseDartEarningsAnalysis(noDisclaimer)).toBeNull();
    expect(parseDartEarningsAnalysis(null)).toBeNull();
    expect(parseDartEarningsAnalysis([])).toBeNull();
  });
});

// FE#92 검수 반례: 계약을 어긴 응답은 기본값으로 채우지 않고 형식 불일치(null)로 막는다.
describe('계약 위반 반례 (FE#92 MINOR m3·m4)', () => {
  const withCurrent = (patch: Record<string, unknown>) => ({
    ...OK_BODY,
    current: { ...OK_BODY.current, ...patch },
  });

  it('bsnsYear 누락 기간은 malformed다(2025로 채우지 않는다)', () => {
    const { bsnsYear: _omit, ...withoutYear } = OK_BODY.current;
    void _omit;
    expect(parseDartEarningsAnalysis({ ...OK_BODY, current: withoutYear })).toBeNull();
  });

  it('bsnsYear가 0 이하이거나 정수가 아니면 malformed다', () => {
    expect(parseDartEarningsAnalysis(withCurrent({ bsnsYear: 0 }))).toBeNull();
    expect(parseDartEarningsAnalysis(withCurrent({ bsnsYear: -2025 }))).toBeNull();
    expect(parseDartEarningsAnalysis(withCurrent({ bsnsYear: 2025.5 }))).toBeNull();
  });

  it('valueScope 오타는 malformed다(QUARTER_3M으로 채우지 않는다)', () => {
    expect(parseDartEarningsAnalysis(withCurrent({ valueScope: 'QUARTER_3MM' }))).toBeNull();
  });

  it('period 오타는 malformed다(Q3로 채우지 않는다)', () => {
    expect(parseDartEarningsAnalysis(withCurrent({ period: 'Q9' }))).toBeNull();
  });

  it('basis 누락은 malformed다(CONSOLIDATED로 채우지 않는다)', () => {
    const { basis: _omit, ...requestWithoutBasis } = OK_BODY.request;
    void _omit;
    expect(parseDartEarningsAnalysis({ ...OK_BODY, request: requestWithoutBasis })).toBeNull();
  });

  it('빈 면책 문구(공백만 포함)는 malformed다', () => {
    expect(parseDartEarningsAnalysis({ ...OK_BODY, disclaimer: '   ' })).toBeNull();
    expect(parseDartEarningsAnalysis({ ...OK_BODY, disclaimer: '' })).toBeNull();
  });

  it('조회되지 않은 기간(null)은 형식 위반이 아니다', () => {
    const parsed = parseDartEarningsAnalysis(OK_BODY);
    expect(parsed?.previousQuarter).toBeNull();
    expect(parsed?.priorYear).toBeNull();
  });
});

describe('조회 호출', () => {
  it('계약 경로로 JSON POST를 보내고 OK 응답을 돌려준다', async () => {
    const fetchImpl = vi.fn(async () => jsonResponse(OK_BODY));
    const result = await requestDartEarningsAnalysis(REQUEST, fetchImpl);
    expect(result.ok).toBe(true);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    const [path, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(path).toBe(DART_EARNINGS_ANALYSIS_PATH);
    expect(path.endsWith('/dart-earnings/analysis')).toBe(true);
    expect(init.method).toBe('POST');
    expect(JSON.parse(String(init.body))).toEqual(REQUEST);
  });

  it('HTTP 400은 http 에러로 돌려주고 응답 본문을 싣지 않는다', async () => {
    const fetchImpl = vi.fn(async () =>
      jsonResponse({ code: 'INVALID_REQUEST', message: '내부 메시지' }, 400),
    );
    const result = await requestDartEarningsAnalysis(REQUEST, fetchImpl);
    expect(result).toEqual({ ok: false, error: { kind: 'http', status: 400 } });
  });

  it('네트워크 실패는 network 에러다', async () => {
    const fetchImpl = vi.fn(async () => {
      throw new TypeError('fetch failed');
    });
    const result = await requestDartEarningsAnalysis(REQUEST, fetchImpl);
    expect(result).toEqual({ ok: false, error: { kind: 'network' } });
  });

  it('형식이 맞지 않는 본문은 malformed 에러다', async () => {
    const fetchImpl = vi.fn(async () => jsonResponse({ status: 'OK' }));
    const result = await requestDartEarningsAnalysis(REQUEST, fetchImpl);
    expect(result).toEqual({ ok: false, error: { kind: 'malformed' } });
  });

  it('응답 basis가 없으면 malformed다', async () => {
    const { basis: _omit, ...requestWithoutBasis } = OK_BODY.request;
    void _omit;
    const fetchImpl = vi.fn(async () => jsonResponse({ ...OK_BODY, request: requestWithoutBasis }));
    const result = await requestDartEarningsAnalysis(REQUEST, fetchImpl);
    expect(result).toEqual({ ok: false, error: { kind: 'malformed' } });
  });

  it('제출한 basis와 응답 basis가 다르면 malformed다(다른 기준으로 대체해 보이지 않는다)', async () => {
    const separateBody = { ...OK_BODY, request: { ...OK_BODY.request, basis: 'SEPARATE' } };
    const fetchImpl = vi.fn(async () => jsonResponse(separateBody));
    const result = await requestDartEarningsAnalysis(REQUEST, fetchImpl);
    expect(result).toEqual({ ok: false, error: { kind: 'malformed' } });
  });

  it('basis를 생략한 요청은 응답의 CONSOLIDATED(서버 기본값)와 맞으면 통과한다', async () => {
    const fetchImpl = vi.fn(async () => jsonResponse(OK_BODY));
    const result = await requestDartEarningsAnalysis(
      { stockCode: '900001', bsnsYear: 2025, period: 'Q3' },
      fetchImpl,
    );
    expect(result.ok).toBe(true);
  });

  it('빈 면책 문구 응답은 malformed다', async () => {
    const fetchImpl = vi.fn(async () => jsonResponse({ ...OK_BODY, disclaimer: '  ' }));
    const result = await requestDartEarningsAnalysis(REQUEST, fetchImpl);
    expect(result).toEqual({ ok: false, error: { kind: 'malformed' } });
  });
});

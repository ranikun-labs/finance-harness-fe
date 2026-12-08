import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { DartEarningsResult } from '@/components/analysis/DartEarningsResult';
import type { DartEarningsAnalysis, DartPeriodFigures } from '@/features/analysis/types';
import { I18nProvider } from '@/i18n/I18nContext';

// 합성 값. 실제 기업·공시가 아니다.
const STOCK_CODE = '900001';
const GENERATED_TEXT = '영업이익률은 10.00%입니다.';
const UNAVAILABLE_HINT = '설명 문장을 만들지 못했습니다. 수치는 위 표를 확인하세요.';

const CURRENT: DartPeriodFigures = {
  status: 'OK',
  bsnsYear: 2025,
  period: 'Q3',
  valueScope: 'QUARTER_3M',
  fiscalQuarter: 'Q3',
  reportedPeriodLabel: '제 1 기 3분기',
  rceptNo: '20251114000001',
  rceptDate: '2025-11-14',
  originalUrl: 'https://dart.fss.or.kr/dsaf001/main.do?rcpNo=20251114000001',
  revenueKrw: 1100000,
  operatingProfitKrw: 110000,
  notes: [],
};

const OK_RESULT: DartEarningsAnalysis = {
  status: 'OK',
  disclaimer: '투자 권유가 아닙니다.',
  request: { stockCode: STOCK_CODE, bsnsYear: 2025, period: 'Q3', basis: 'CONSOLIDATED' },
  currency: 'KRW',
  disclosureStatus: 'CONFIRMED',
  current: CURRENT,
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
  interpretation: { status: 'GENERATED', text: GENERATED_TEXT },
};

// BE 계약 v2 §9: 최상위 status = current.status. DATA_SOURCE_NOT_CONFIGURED만 current가 null이다.
// NO_DATA 등 비정상 상태는 current 객체(원인 status, 수치 null)와 metrics 객체(값 null)를 준다.
const NO_DATA_RESULT: DartEarningsAnalysis = {
  ...OK_RESULT,
  status: 'NO_DATA',
  current: {
    ...CURRENT,
    status: 'NO_DATA',
    revenueKrw: null,
    operatingProfitKrw: null,
    reportedPeriodLabel: null,
    rceptNo: null,
    rceptDate: null,
    originalUrl: null,
    notes: ['조회 상태: NO_DATA'],
  },
  metrics: {
    operatingMarginPct: null,
    revenueQoqPct: null,
    operatingProfitQoqPct: null,
    revenueYoyPct: null,
    operatingProfitYoyPct: null,
  },
  notes: ['조회 상태: NO_DATA'],
  interpretation: { status: 'GENERATED', text: GENERATED_TEXT },
};

function renderResult(result: DartEarningsAnalysis) {
  return render(
    <I18nProvider locale="ko">
      <DartEarningsResult stockCode={STOCK_CODE} result={result} />
    </I18nProvider>,
  );
}

describe('DartEarningsResult 해석 문장 노출 (FE#92 MINOR m2)', () => {
  it('OK + GENERATED + 문장이 있으면 문장을 보여준다(기준선)', () => {
    renderResult(OK_RESULT);
    expect(screen.getByText(GENERATED_TEXT)).toBeTruthy();
    expect(screen.queryByText(UNAVAILABLE_HINT)).toBeNull();
  });

  it('반례 NO_DATA + GENERATED: 근거 없는 문장을 보여주지 않고 "위 표" 안내도 내지 않는다', () => {
    renderResult(NO_DATA_RESULT);
    expect(screen.queryByText(GENERATED_TEXT)).toBeNull();
    expect(screen.queryByText(/위 표/)).toBeNull();
  });

  it('반례 GENERATED + text null: UNAVAILABLE 안내 문구를 보여준다', () => {
    renderResult({ ...OK_RESULT, interpretation: { status: 'GENERATED', text: null } });
    expect(screen.getByText(UNAVAILABLE_HINT)).toBeTruthy();
  });

  it('GENERATED + 공백만 있는 text도 문장이 없는 것으로 보고 UNAVAILABLE 안내를 보여준다', () => {
    renderResult({ ...OK_RESULT, interpretation: { status: 'GENERATED', text: '   ' } });
    expect(screen.getByText(UNAVAILABLE_HINT)).toBeTruthy();
  });
});

describe('DartEarningsResult 조회 시각 (FE#92 MINOR m5)', () => {
  it('반례 retrievedAtKst null: 조회 시각을 "미확인"으로 보여주고 빈 time을 만들지 않는다', () => {
    const { container } = renderResult({ ...OK_RESULT, retrievedAtKst: null });
    const label = screen.getByText('조회 시각');
    expect(label.nextElementSibling?.textContent).toBe('미확인');
    expect(container.querySelector('time[datetime=""]')).toBeNull();
  });

  it('retrievedAtKst가 있으면 time 요소로 보여준다', () => {
    const { container } = renderResult(OK_RESULT);
    expect(container.querySelector('time[datetime="2026-12-07T09:00:00+09:00"]')).not.toBeNull();
  });
});

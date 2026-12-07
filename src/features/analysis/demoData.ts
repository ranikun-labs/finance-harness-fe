import type {
  AnalysisClaim,
  DartEarningsAnalysis,
  DartPeriodFigures,
  RetrievalStep,
} from '@/features/analysis/types';

/**
 * 예시 데이터. 실제 기업·공시·수치가 아니다. 화면 구조와 표기 규칙을 검증하기 위한 값이다.
 * 접수번호와 링크는 형식만 맞춘 가짜 값이며 실제 DART 공시를 가리키지 않는다.
 * 실데이터 연결은 RPL-300에서 한다.
 */
const dartLink = (receiptNo: string) => `https://dart.fss.or.kr/dsaf001/main.do?rcpNo=${receiptNo}`;

export const DEMO_CURRENT: DartPeriodFigures = {
  status: 'OK',
  bsnsYear: 2026,
  period: 'Q3',
  valueScope: 'QUARTER_3M',
  fiscalQuarter: 'Q3',
  reportedPeriodLabel: '분기보고서 (2026.09)',
  rceptNo: '20261114000002',
  rceptDate: '2026-11-14',
  originalUrl: dartLink('20261114000002'),
  revenueKrw: 118_020_000_000,
  operatingProfitKrw: -2_150_000_000,
  notes: [],
};

export const DEMO_PREVIOUS_QUARTER: DartPeriodFigures = {
  status: 'OK',
  bsnsYear: 2026,
  period: 'H1',
  valueScope: 'QUARTER_3M',
  fiscalQuarter: 'Q2',
  reportedPeriodLabel: '반기보고서 (2026.06)',
  rceptNo: '20260814000001',
  rceptDate: '2026-08-14',
  originalUrl: dartLink('20260814000001'),
  revenueKrw: 123_450_000_000,
  operatingProfitKrw: 21_040_000_000,
  notes: [],
};

/** 전년 동기 공시가 없는 상황을 보여준다. 전년 대비 수치도 함께 `null`이다. */
export const DEMO_PRIOR_YEAR: DartPeriodFigures = {
  status: 'NO_DATA',
  bsnsYear: 2025,
  period: 'Q3',
  valueScope: 'QUARTER_3M',
  fiscalQuarter: 'Q3',
  reportedPeriodLabel: null,
  rceptNo: null,
  rceptDate: null,
  originalUrl: null,
  revenueKrw: null,
  operatingProfitKrw: null,
  notes: ['전년 동기 공시 데이터가 없습니다.'],
};

/** 예시 결과. `status`는 `current.status`와 같다(계약 규칙). 해석 영역은 건너뛴 상태로 둔다. */
export const DEMO_ANALYSIS: DartEarningsAnalysis & { current: DartPeriodFigures } = {
  status: 'OK',
  disclaimer: '예시 데이터입니다. 실제 공시 수치가 아니며 투자 권유가 아닙니다.',
  request: { stockCode: '000000', bsnsYear: 2026, period: 'Q3', basis: 'CONSOLIDATED' },
  currency: 'KRW',
  disclosureStatus: 'CONFIRMED',
  current: DEMO_CURRENT,
  previousQuarter: DEMO_PREVIOUS_QUARTER,
  priorYear: DEMO_PRIOR_YEAR,
  metrics: {
    operatingMarginPct: -1.82,
    revenueQoqPct: -4.4,
    operatingProfitQoqPct: null,
    revenueYoyPct: null,
    operatingProfitYoyPct: null,
  },
  notes: ['예시 데이터입니다.'],
  retrievedAtKst: '2026-12-07T10:30:00+09:00',
  interpretation: { status: 'SKIPPED', text: null },
};

export const DEMO_CLAIMS: AnalysisClaim[] = [
  { kind: 'fact', text: '2026 3분기 매출액은 1,180.2억 원으로 공시되었습니다.' },
  { kind: 'calculation', text: '매출액의 전분기 대비 변화율은 -4.4%입니다(스키마 계산값).' },
  {
    kind: 'interpretation',
    text: '매출 감소가 일시적인지는 다음 분기 공시를 함께 보고 확인하세요.',
  },
];

export const DEMO_RETRIEVAL_STEPS: RetrievalStep[] = [
  { stage: 'fetch', status: 'done' },
  { stage: 'normalize', status: 'done' },
  { stage: 'calculate', status: 'failed' },
];
